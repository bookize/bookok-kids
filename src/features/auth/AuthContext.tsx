import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Linking } from "react-native";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@shared/lib/supabase";
import { storage } from "@shared/lib/storage";
import type { Child, Profile } from "@shared/types";
import { calculateExactAge } from "@shared/lib/age-utils";
import { completeOAuthFromUrl } from "./oauth";

/**
 * 로그인·회원·자녀 상태(기존 웹 AuthContext 이식). 공개 API(useAuth 반환값)는 웹과 같다.
 * 바뀐 점: localStorage → storage(AsyncStorage), Capacitor 딥링크 → RN Linking,
 * 2시간 미사용 자동 로그아웃 → 앱이 2시간 넘게 백그라운드에 있다 돌아오면 로그아웃.
 */
interface AuthContextType {
  user: User | null;
  session: Session | null;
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
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshChildren: () => Promise<void>;
  syncUser: (session: Session | null) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ACTIVE_CHILD_KEY = "active_child_id";
const INACTIVITY_TIMEOUT = 2 * 60 * 60 * 1000;

function getProfileFromMetadata(user: User): Profile {
  const metadata = user.user_metadata || {};
  const nickname = metadata.name || metadata.nickname || metadata.full_name || user.email?.split("@")[0] || "User";
  return { id: user.id, nickname, role: "user", is_admin: false, phone: metadata.phone || "", created_at: user.created_at || new Date().toISOString() };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackValue: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), timeoutMs))]);
}

export function AuthProvider({ children: providerChildren }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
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

  const fetchUserProfile = useCallback(async (userId: string, currentUser?: User) => {
    try {
      const fetchTask = async (): Promise<Profile | null> => {
        let data: Profile | null = null;
        for (let retries = 0; retries < 2; retries++) {
          const { data: profile } = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
          if (profile) {
            data = profile as Profile;
            break;
          }
          if (retries < 1) await new Promise((r) => setTimeout(r, 800));
        }
        if (data) {
          setUserProfile(data);
          return data;
        }
        if (currentUser) {
          const fallback = getProfileFromMetadata(currentUser);
          setUserProfile((p) => p || fallback);
          const { data: upserted } = await supabase.from("profiles").upsert([fallback], { onConflict: "id" }).select().maybeSingle();
          return (upserted as Profile) || fallback;
        }
        return null;
      };
      const profile = await withTimeout(fetchTask(), 4000, currentUser ? getProfileFromMetadata(currentUser) : null);
      if (profile) setUserProfile(profile);
      return profile;
    } catch {
      const fallback = currentUser ? getProfileFromMetadata(currentUser) : null;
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
    async (currentSession: Session | null, force = false) => {
      const userId = currentSession?.user?.id;
      if (!force && userId && fetchInProgress.current === userId) return;
      fetchInProgress.current = userId || null;
      try {
        setSession(currentSession);
        const currentUser = currentSession?.user ?? null;
        setUser(currentUser);
        if (userId && currentUser) {
          const [profile] = await Promise.all([fetchUserProfile(userId, currentUser), fetchChildrenData(userId)]);
          setUserProfile(profile || getProfileFromMetadata(currentUser));
        } else {
          setUserProfile(null);
          setChildren([]);
          setActiveChild(null);
        }
      } catch {
        if (currentSession?.user) {
          setUser(currentSession.user);
          setUserProfile(getProfileFromMetadata(currentSession.user));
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
    setSession(null);
    setUserProfile(null);
    setChildren([]);
    setActiveChild(null);
    setLoading(false);
    setIsInitialized(true);
    storage.removeItem(ACTIVE_CHILD_KEY);
    try {
      await Promise.race([supabase.auth.signOut(), new Promise((_, reject) => setTimeout(() => reject(new Error("SignOut timeout")), 3000))]);
    } catch {
      // 서버 로그아웃 실패는 무시(로컬 세션은 이미 지웠다)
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

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (isMounted) await syncUserData(data.session);
      } catch {
        if (isMounted) {
          setLoading(false);
          setIsInitialized(true);
          isInitRef.current = true;
        }
      }
    })();

    // Supabase Auth 락과 충돌하지 않도록 콜백 밖(setTimeout)에서 DB 를 조회한다(기존 규칙 유지)
    const { data: authListener } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (event === "INITIAL_SESSION") return;
      setTimeout(() => {
        if (!isMounted) return;
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "USER_UPDATED") void syncUserData(currentSession, true);
        else if (event === "SIGNED_OUT") void syncUserData(null, true);
      }, 0);
    });

    // 카카오 OAuth 등 딥링크(com.bookok.kr://auth-callback)로 돌아온 경우
    const handleUrl = (url: string | null | undefined) => {
      if (!url || !(url.includes("auth-callback") || url.includes("code="))) return;
      void completeOAuthFromUrl(url).catch(() => undefined);
    };
    Linking.getInitialURL().then(handleUrl).catch(() => undefined);
    const linkSub = Linking.addEventListener("url", ({ url }) => handleUrl(url));

    const appSub = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        backgroundedAt.current = Date.now();
        return;
      }
      const away = backgroundedAt.current ? Date.now() - backgroundedAt.current : 0;
      backgroundedAt.current = null;
      setTimeout(async () => {
        if (!isMounted) return;
        const {
          data: { session: s },
        } = await supabase.auth.getSession();
        if (s && away > INACTIVITY_TIMEOUT) await signOut();
        else if (s) await syncUserData(s, false);
      }, 150);
    });

    return () => {
      isMounted = false;
      clearTimeout(failsafe);
      authListener.subscription.unsubscribe();
      linkSub.remove();
      appSub.remove();
    };
  }, [syncUserData, signOut]);

  const refreshProfile = useCallback(async () => {
    if (user) await fetchUserProfile(user.id);
  }, [user, fetchUserProfile]);

  const refreshChildren = useCallback(async () => {
    if (user) await fetchChildrenData(user.id);
  }, [user, fetchChildrenData]);

  const syncUser = useCallback(
    async (s: Session | null) => {
      setLoading(true);
      await syncUserData(s, true);
    },
    [syncUserData],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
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
