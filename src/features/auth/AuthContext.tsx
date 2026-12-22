import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { onAuthStateChanged, signOut as fbSignOut } from "@react-native-firebase/auth";
import {
  firebaseAuth,
  getFirebaseIdToken,
  toAuthUser,
  type AuthUser,
  type FirebaseUser,
} from "@shared/lib/firebase";
import { supabase } from "@shared/lib/supabase";
import { storage } from "@shared/lib/storage";
import type { Child, Profile } from "@shared/types";
import { calculateExactAge } from "@shared/lib/age-utils";
import { signOutNativeProviders } from "./oauth";

/**
 * 로그인·회원·자녀 상태 (Firebase Auth 기반).
 * - 인증·토큰·로그아웃은 Firebase Auth로 동작한다.
 * - `getIdToken()`을 통해 서버 API 호출용 `Authorization: Bearer <Firebase ID 토큰>`을 제공한다.
 * - 전환기(#50 완료 전) 동안 `profiles`·`children` 조회는 기존 Supabase를 폴백으로 유지하되,
 *   Firebase 계정에 대응하는 행이 없어도 앱이 멈추지 않도록 메타데이터 기본값으로 처리한다.
 */
interface AuthContextType {
  user: AuthUser | null;
  firebaseUser: FirebaseUser | null;
  userProfile: Profile | null;
  children: Child[];
  activeChild: Child | null;
  setActiveChild: (child: Child | null) => void;
  selectChild: (target: string | Child | null) => void;
  loading: boolean;
  isInitialized: boolean;
  isOnboardingModalOpen: boolean;
  openOnboardingModal: () => void;
  closeOnboardingModal: () => void;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshChildren: () => Promise<void>;
  syncUser: (fbUser: FirebaseUser | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ACTIVE_CHILD_KEY = "active_child_id";
const INACTIVITY_TIMEOUT = 2 * 60 * 60 * 1000;

function getProfileFromUser(u: AuthUser): Profile {
  const m = u.user_metadata || {};
  const nickname = m.name || m.nickname || m.full_name || u.email?.split("@")[0] || "User";
  return {
    id: u.id,
    nickname,
    role: "user",
    is_admin: false,
    phone: m.phone || "",
    created_at: u.created_at || new Date().toISOString(),
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackValue: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), timeoutMs))]);
}

export function AuthProvider({ children: providerChildren }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [activeChild, setActiveChild] = useState<Child | null>(null);
  const [loading, setLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);

  const fetchInProgress = useRef<string | null>(null);
  const isInitRef = useRef(false);
  const backgroundedAt = useRef<number | null>(null);

  const openOnboardingModal = useCallback(() => setIsOnboardingModalOpen(true), []);
  const closeOnboardingModal = useCallback(() => setIsOnboardingModalOpen(false), []);

  const selectChild = useCallback(
    (target: string | Child | null) => {
      if (!target) {
        setActiveChild(null);
        storage.removeItem(ACTIVE_CHILD_KEY);
        return;
      }
      const targetChild = typeof target === "string" ? children.find((c) => String(c.id) === String(target)) || null : target;
      setActiveChild(targetChild);
      if (targetChild) storage.setItem(ACTIVE_CHILD_KEY, String(targetChild.id));
    },
    [children],
  );

  useEffect(() => {
    if (children.length === 0) {
      setActiveChild(null);
      return;
    }
    const saved = storage.getItemSync(ACTIVE_CHILD_KEY);
    const current = (saved ? children.find((c) => String(c.id) === saved) : null) || children[0];
    setActiveChild(current);
    if (current) storage.setItem(ACTIVE_CHILD_KEY, String(current.id));
  }, [children]);

  const fetchUserProfile = useCallback(async (userId: string, currentUser?: AuthUser) => {
    try {
      const fetchTask = async (): Promise<Profile | null> => {
        const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
        if (profile) {
          setUserProfile(profile as Profile);
          return profile as Profile;
        }
        return currentUser ? getProfileFromUser(currentUser) : null;
      };
      const profile = await withTimeout(fetchTask(), 4000, currentUser ? getProfileFromUser(currentUser) : null);
      if (profile) setUserProfile(profile);
      return profile;
    } catch {
      const fallback = currentUser ? getProfileFromUser(currentUser) : null;
      if (fallback) setUserProfile(fallback);
      return fallback;
    }
  }, []);

  const fetchChildrenData = useCallback(async (userId: string) => {
    try {
      const fetchTask = async (): Promise<Child[]> => {
        const { data, error } = await supabase.from("children").select("*, birthdate, gender, preferred_topics").eq("parent_id", userId);
        if (error) throw error;
        if (data) {
          type ChildRow = Omit<Child, "age" | "gender" | "preferred_topics"> & { gender?: string | null; preferred_topics?: unknown };
          const list = (data as ChildRow[]).map((child) => ({
            ...child,
            age: calculateExactAge(child.birthdate),
            gender: child.gender || undefined,
            preferred_topics: Array.isArray(child.preferred_topics) ? (child.preferred_topics as string[]) : [],
          })) as Child[];
          setChildren(list);
          return list;
        }
        setChildren([]);
        setActiveChild(null);
        return [];
      };
      return await withTimeout(fetchTask(), 4000, [] as Child[]);
    } catch {
      setChildren([]);
      setActiveChild(null);
      return [];
    }
  }, []);

  const syncUserData = useCallback(
    async (fbUser: FirebaseUser | null, force = false) => {
      const userId = fbUser?.uid;
      if (!force && userId && fetchInProgress.current === userId) return;
      fetchInProgress.current = userId || null;
      try {
        setFirebaseUser(fbUser);
        const mapped = fbUser ? toAuthUser(fbUser) : null;
        setUser(mapped);
        if (userId && mapped) {
          const [profile] = await Promise.all([fetchUserProfile(userId, mapped), fetchChildrenData(userId)]);
          setUserProfile(profile || getProfileFromUser(mapped));
        } else {
          setUserProfile(null);
          setChildren([]);
          setActiveChild(null);
        }
      } catch {
        if (fbUser) {
          const mapped = toAuthUser(fbUser);
          setUser(mapped);
          setUserProfile(getProfileFromUser(mapped));
        }
      } finally {
        setLoading(false);
        setIsInitialized(true);
        isInitRef.current = true;
        fetchInProgress.current = null;
      }
    },
    [fetchUserProfile, fetchChildrenData],
  );

  const signOut = useCallback(async () => {
    setUser(null);
    setFirebaseUser(null);
    setUserProfile(null);
    setChildren([]);
    setActiveChild(null);
    setLoading(false);
    setIsInitialized(true);
    storage.removeItem(ACTIVE_CHILD_KEY);
    try {
      await Promise.race([
        Promise.allSettled([fbSignOut(firebaseAuth()), signOutNativeProviders()]),
        new Promise((_, reject) => setTimeout(() => reject(new Error("SignOut timeout")), 3000)),
      ]);
    } catch {
      // 서버/네이티브 로그아웃 실패는 무시(로컬 상태는 이미 비웠다)
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const failsafe = setTimeout(() => {
      if (isMounted && !isInitRef.current) {
        setLoading(false);
        setIsInitialized(true);
        isInitRef.current = true;
      }
    }, 4500);

    const unsubscribe = onAuthStateChanged(firebaseAuth(), (fbUser) => {
      if (!isMounted) return;
      void syncUserData(fbUser, true);
    });

    const appSub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        backgroundedAt.current = Date.now();
        return;
      }
      const away = backgroundedAt.current ? Date.now() - backgroundedAt.current : 0;
      backgroundedAt.current = null;
      const current = firebaseAuth().currentUser;
      if (current && away > INACTIVITY_TIMEOUT) {
        void signOut();
      } else if (current) {
        void syncUserData(current, false);
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(failsafe);
      unsubscribe();
      appSub.remove();
    };
  }, [syncUserData, signOut]);

  const refreshProfile = useCallback(async () => {
    if (user) await fetchUserProfile(user.id, user);
  }, [user, fetchUserProfile]);

  const refreshChildren = useCallback(async () => {
    if (user) await fetchChildrenData(user.id);
  }, [user, fetchChildrenData]);

  const syncUser = useCallback(
    async (fbUser: FirebaseUser | null) => {
      setLoading(true);
      await syncUserData(fbUser, true);
    },
    [syncUserData],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        userProfile,
        children,
        activeChild,
        setActiveChild,
        selectChild,
        loading,
        isInitialized,
        isOnboardingModalOpen,
        openOnboardingModal,
        closeOnboardingModal,
        getIdToken: getFirebaseIdToken,
        signOut,
        refreshProfile,
        refreshChildren,
        syncUser,
      }}
    >
      {providerChildren}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
};
