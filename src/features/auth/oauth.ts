/**
 * 로그인 수단별 처리 (Firebase Auth 기반).
 * - 구글: @react-native-google-signin/google-signin → GoogleAuthProvider.credential(idToken)
 * - 애플: iOS 는 expo-apple-authentication, Android 는 웹 인증(appleWeb.ts) (nonce SHA-256) → OAuthProvider("apple.com").credential
 * - 카카오: @react-native-kakao/user (idToken) → OAuthProvider("oidc.kakao").credential
 * - 이메일: signInWithEmailAndPassword (아이디만 입력하면 `<아이디>@bookok.app`)
 * - 탈퇴용 재인증: 최근 5분 내 auth_time 갱신 + Apple 회원은 1회용 authorizationCode 반환
 *
 * 네이티브 Firebase·Google·Apple·Kakao 모듈은 Expo Go에서 동작하지 않으므로 개발 빌드(EAS)가 필요하다.
 */
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  reauthenticateWithCredential,
  signInWithCredential,
  signInWithEmailAndPassword,
} from "@react-native-firebase/auth";
import { firebaseAuth, getFirebaseProviderIds, type FirebaseUser } from "@shared/lib/firebase";
import { APPLE_CALLBACK_URL, buildAppleAuthorizeUrl, parseAppleCallback } from "./appleWeb";

/** bookok-491905 (899136641561) Google OAuth 클라이언트 ID */
const GOOGLE_WEB_CLIENT_ID = "899136641561-711bpi1n7fa5db8gjml1k80eb2lcb1h3.apps.googleusercontent.com";
const GOOGLE_IOS_CLIENT_ID = "899136641561-mk3tk7de8u5aop9l02u4cl2riehhqicq.apps.googleusercontent.com";

/** 카카오 네이티브 앱 키 (기존 키즈 앱) */
const KAKAO_NATIVE_APP_KEY =
  process.env.EXPO_PUBLIC_KAKAO_NATIVE_APP_KEY ||
  (Constants.expoConfig?.extra?.kakaoNativeAppKey as string | undefined) ||
  "1495f88302a5fbf70f36c44ecf7519ed";

/** Expo Go 에는 네이티브 로그인 모듈이 없다 */
export const isExpoGo = Constants.executionEnvironment === "storeClient";

let kakaoInitialized = false;
async function ensureKakaoInitialized() {
  if (kakaoInitialized) return;
  const { initializeKakaoSDK } = await import("@react-native-kakao/core");
  await initializeKakaoSDK(KAKAO_NATIVE_APP_KEY);
  kakaoInitialized = true;
}

function mapFirebaseAuthError(err: unknown, fallback: string): Error {
  const code = (err as { code?: string })?.code ?? "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found" ||
    code === "auth/invalid-email"
  ) {
    return new Error("아이디 또는 비밀번호가 올바르지 않습니다.");
  }
  if (code === "auth/too-many-requests") {
    return new Error("시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.");
  }
  if (code === "auth/network-request-failed") {
    return new Error("네트워크 연결을 확인해 주세요.");
  }
  if (code === "auth/user-disabled") {
    return new Error("사용이 정지된 계정입니다. 고객센터로 문의해 주세요.");
  }
  if (code === "auth/account-exists-with-different-credential") {
    return new Error("같은 이메일로 가입된 다른 로그인 수단이 있습니다. 기존 수단으로 로그인해 주세요.");
  }
  return err instanceof Error ? err : new Error(fallback);
}

async function getGoogleIdToken(): Promise<string | null> {
  if (isExpoGo) throw new Error("구글 로그인은 개발 빌드에서만 테스트할 수 있어요.");
  const { GoogleSignin, statusCodes, isErrorWithCode } = await import("@react-native-google-signin/google-signin");
  GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    scopes: ["email", "profile"],
  });
  try {
    await GoogleSignin.hasPlayServices();
    const res = await GoogleSignin.signIn();
    if (res.type !== "success") return null;
    const idToken = res.data.idToken;
    if (!idToken) throw new Error("Google 로그인 응답에 토큰이 없어요.");
    return idToken;
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) {
      return null;
    }
    throw e instanceof Error ? e : new Error("Google 로그인에 실패했어요.");
  }
}

async function getAppleCredential(): Promise<{
  idToken: string;
  rawNonce: string;
  authorizationCode?: string;
} | null> {
  if (isExpoGo) throw new Error("Apple 로그인은 개발 빌드에서만 테스트할 수 있어요.");
  const rawNonce = Crypto.randomUUID().replace(/-/g, "") + Crypto.randomUUID().replace(/-/g, "");
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  if (Platform.OS === "android") {
    const state = Crypto.randomUUID();
    const result = await WebBrowser.openAuthSessionAsync(buildAppleAuthorizeUrl({ state, hashedNonce }), APPLE_CALLBACK_URL, {
      // 기본값(별도 작업)이면 앱으로 돌아와도 탭이 남아, 다음 로그인·탈퇴 때 지난 Apple 화면이 다시 열릴 수 있다
      createTask: false,
    });
    // 브라우저를 닫으면 취소로 본다
    const apple = result.type === "success" ? parseAppleCallback(result.url, state) : null;
    return apple && { ...apple, rawNonce };
  }
  const AppleAuthentication = await import("expo-apple-authentication");
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) throw new Error("Apple 로그인 응답에 토큰이 없어요.");
    return {
      idToken: credential.identityToken,
      rawNonce,
      authorizationCode: credential.authorizationCode ?? undefined,
    };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "ERR_REQUEST_CANCELED" || code === "ERR_CANCELED") return null;
    throw e instanceof Error ? e : new Error("Apple 로그인에 실패했어요.");
  }
}

async function getKakaoIdToken(): Promise<string | null> {
  if (isExpoGo) throw new Error("카카오 로그인은 개발 빌드에서만 테스트할 수 있어요.");
  await ensureKakaoInitialized();
  const { login } = await import("@react-native-kakao/user");
  try {
    const token = await login();
    if (!token.idToken) {
      throw new Error("카카오 로그인 응답에 OpenID Connect 토큰(idToken)이 없어요. 콘솔 OIDC 설정을 확인해 주세요.");
    }
    return token.idToken;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/cancel/i.test(msg)) return null;
    throw e instanceof Error ? e : new Error("카카오 로그인에 실패했어요.");
  }
}

export async function signInWithGoogle(): Promise<FirebaseUser | null> {
  const idToken = await getGoogleIdToken();
  if (!idToken) return null;
  try {
    const cred = GoogleAuthProvider.credential(idToken);
    const res = await signInWithCredential(firebaseAuth(), cred);
    return res.user;
  } catch (e) {
    throw mapFirebaseAuthError(e, "Google 로그인에 실패했어요.");
  }
}

export async function signInWithApple(): Promise<FirebaseUser | null> {
  const apple = await getAppleCredential();
  if (!apple) return null;
  try {
    const provider = new OAuthProvider("apple.com");
    const cred = provider.credential({ idToken: apple.idToken, rawNonce: apple.rawNonce });
    const res = await signInWithCredential(firebaseAuth(), cred);
    return res.user;
  } catch (e) {
    throw mapFirebaseAuthError(e, "Apple 로그인에 실패했어요.");
  }
}

export async function signInWithKakao(): Promise<FirebaseUser | null> {
  const idToken = await getKakaoIdToken();
  if (!idToken) return null;
  try {
    const provider = new OAuthProvider("oidc.kakao");
    const cred = provider.credential({ idToken });
    const res = await signInWithCredential(firebaseAuth(), cred);
    return res.user;
  } catch (e) {
    throw mapFirebaseAuthError(e, "카카오 로그인에 실패했어요.");
  }
}

/** 아이디(또는 이메일)·비밀번호 로그인 */
export async function signInWithEmail(idOrEmail: string, password: string): Promise<FirebaseUser | null> {
  const id = idOrEmail.trim();
  const email = id.includes("@") ? id : `${id.toLowerCase()}@bookok.app`;
  try {
    const res = await signInWithEmailAndPassword(firebaseAuth(), email, password);
    return res.user;
  } catch (e) {
    throw mapFirebaseAuthError(e, "이메일 로그인에 실패했어요.");
  }
}

/**
 * 탈퇴(DELETE /api/v1/me) 직전 재인증.
 * - 서버는 최근 5분 내 auth_time을 요구한다.
 * - Apple 회원은 5분 내 1회용 `appleAuthorizationCode`를 받아 함께 보내야 한다.
 * 사용자가 취소하면 null을 돌려준다.
 */
export async function reauthenticateForWithdrawal(emailPassword?: string): Promise<{ appleAuthorizationCode?: string } | null> {
  const user = firebaseAuth().currentUser;
  if (!user) throw new Error("로그인이 필요합니다.");
  const providers = getFirebaseProviderIds(user);

  if (providers.includes("apple.com")) {
    const apple = await getAppleCredential();
    if (!apple) return null;
    const cred = new OAuthProvider("apple.com").credential({ idToken: apple.idToken, rawNonce: apple.rawNonce });
    await reauthenticateWithCredential(user, cred);
    return { appleAuthorizationCode: apple.authorizationCode };
  }

  if (providers.includes("google.com")) {
    const idToken = await getGoogleIdToken();
    if (!idToken) return null;
    await reauthenticateWithCredential(user, GoogleAuthProvider.credential(idToken));
    return {};
  }

  if (providers.includes("oidc.kakao")) {
    const idToken = await getKakaoIdToken();
    if (!idToken) return null;
    await reauthenticateWithCredential(user, new OAuthProvider("oidc.kakao").credential({ idToken }));
    return {};
  }

  if (providers.includes("password") && user.email) {
    if (!emailPassword) throw new Error("보안을 위해 다시 로그인한 뒤 탈퇴를 진행해 주세요.");
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, emailPassword));
    return {};
  }

  throw new Error("보안을 위해 로그아웃 후 다시 로그인한 뒤 탈퇴를 진행해 주세요.");
}

/** 네이티브 SDK 로그아웃 정리 (실패해도 무시) */
export async function signOutNativeProviders(): Promise<void> {
  if (isExpoGo) return;
  try {
    const { GoogleSignin } = await import("@react-native-google-signin/google-signin");
    await GoogleSignin.signOut().catch(() => undefined);
  } catch {
    // ignore
  }
  try {
    if (kakaoInitialized) {
      const { logout } = await import("@react-native-kakao/user");
      await logout().catch(() => undefined);
    }
  } catch {
    // ignore
  }
}
