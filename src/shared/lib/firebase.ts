import { getAuth } from "@react-native-firebase/auth";

export const firebaseAuth = () => getAuth();

export type FirebaseUser = NonNullable<ReturnType<typeof getAuth>["currentUser"]>;

/**
 * 현재 로그인된 사용자의 Firebase ID 토큰을 돌려준다.
 * 서버 API 호출 시 `Authorization: Bearer <token>` 헤더에 사용한다.
 */
export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  const user = firebaseAuth().currentUser;
  if (!user) return null;
  return user.getIdToken(forceRefresh);
}

/** 현재 로그인 사용자의 연결된 provider ID 목록 (예: "google.com", "apple.com", "oidc.kakao", "password") */
export function getFirebaseProviderIds(user: FirebaseUser | null = firebaseAuth().currentUser): string[] {
  if (!user) return [];
  return (user.providerData ?? []).map((p: { providerId: string }) => p.providerId).filter(Boolean);
}

export function hasAppleProvider(user: FirebaseUser | null = firebaseAuth().currentUser): boolean {
  return getFirebaseProviderIds(user).includes("apple.com");
}

/** 최근 maxAgeSec(기본 5분=300초) 안에 인증되었는지 확인한다 (탈퇴 등 민감 작업용). */
export async function isRecentFirebaseAuth(maxAgeSec = 300): Promise<boolean> {
  const user = firebaseAuth().currentUser;
  if (!user) return false;
  const result = await user.getIdTokenResult();
  const authTimeMs = Date.parse(result.authTime);
  if (Number.isNaN(authTimeMs)) return false;
  return Date.now() - authTimeMs <= maxAgeSec * 1000;
}

/** 기존 화면 호환용 사용자 형태 (AuthContext.user). */
export interface AuthUser {
  id: string;
  email?: string;
  created_at: string;
  providerIds: string[];
  user_metadata: {
    name?: string;
    nickname?: string;
    full_name?: string;
    avatar_url?: string;
    phone?: string;
    [key: string]: unknown;
  };
}

export function toAuthUser(fbUser: FirebaseUser): AuthUser {
  const displayName = fbUser.displayName ?? undefined;
  return {
    id: fbUser.uid,
    email: fbUser.email ?? undefined,
    created_at: fbUser.metadata?.creationTime ?? new Date().toISOString(),
    providerIds: getFirebaseProviderIds(fbUser),
    user_metadata: {
      name: displayName,
      nickname: displayName,
      full_name: displayName,
      avatar_url: fbUser.photoURL ?? undefined,
      phone: fbUser.phoneNumber ?? undefined,
    },
  };
}
