/**
 * 로그인 수단별 처리(기존 웹 LoginModal 로직 이식). 모두 Supabase 세션을 만든다.
 * - 구글·애플: 네이티브 ID 토큰 → supabase.auth.signInWithIdToken (개발 빌드 필요, Expo Go 에서는 안내만)
 * - 카카오: Supabase OAuth → 앱 안 인증 세션 → com.bookok.kr://auth-callback 으로 돌아와 코드 교환
 * - 이메일: 아이디만 입력하면 `<아이디>@bookok.app` 으로 바꾼다(기존 규칙)
 * 사용자가 취소하면 null 을 돌려주고, 실패하면 Error 를 던진다(메시지는 화면에 그대로 보여도 되는 한국어).
 */
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as WebBrowser from "expo-web-browser";
import * as Crypto from "expo-crypto";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@shared/lib/supabase";

export const OAUTH_REDIRECT = "com.bookok.kr://auth-callback";
const GOOGLE_WEB_CLIENT_ID = "54141143854-1nahh5nueb5njrlvd748dkbm0a34sks9.apps.googleusercontent.com";
const GOOGLE_IOS_CLIENT_ID = "54141143854-7mclde4lk4u46g1sbqlqnin8jt5ibjv1.apps.googleusercontent.com";

/** Expo Go 에는 구글·애플 네이티브 로그인 모듈이 없다 */
export const isExpoGo = Constants.executionEnvironment === "storeClient";

/** OAuth 복귀 URL(?code= PKCE 또는 #access_token=)로 세션을 만든다 */
export async function completeOAuthFromUrl(url: string): Promise<Session | null> {
  const query = url.includes("?") ? url.split("?")[1].split("#")[0] : "";
  const code = new URLSearchParams(query).get("code");
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw new Error("로그인을 마치지 못했어요. 다시 시도해 주세요.");
    return data.session;
  }
  const hash = url.split("#")[1];
  if (hash) {
    const params = new URLSearchParams(hash);
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    if (access_token && refresh_token) {
      const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
      if (error) throw new Error("로그인을 마치지 못했어요. 다시 시도해 주세요.");
      return data.session;
    }
  }
  return null;
}

/** Supabase 웹 OAuth 를 앱 안 인증 세션으로 진행(카카오, 안드로이드의 Apple) */
async function signInWithWebOAuth(provider: "kakao" | "apple", queryParams: Record<string, string>, label: string): Promise<Session | null> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: OAUTH_REDIRECT, skipBrowserRedirect: true, queryParams },
  });
  if (error || !data?.url) throw new Error(`${label} 로그인을 시작하지 못했어요.`);
  const result = await WebBrowser.openAuthSessionAsync(data.url, OAUTH_REDIRECT);
  if (result.type !== "success") return null;
  return completeOAuthFromUrl(result.url);
}

export function signInWithKakao(): Promise<Session | null> {
  return signInWithWebOAuth("kakao", { prompt: "login" }, "카카오");
}

export async function signInWithApple(): Promise<Session | null> {
  // 안드로이드는 기존 앱처럼 웹 OAuth 로 진행한다
  if (Platform.OS !== "ios") return signInWithWebOAuth("apple", { prompt: "select_account" }, "Apple");
  if (isExpoGo) throw new Error("Apple 로그인은 개발 빌드에서만 테스트할 수 있어요.");
  const AppleAuthentication = await import("expo-apple-authentication");
  const rawNonce = Crypto.randomUUID().replace(/-/g, "") + Crypto.randomUUID().replace(/-/g, "");
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) throw new Error("Apple 로그인 응답에 토큰이 없어요.");
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credential.identityToken, nonce: rawNonce });
    if (error) throw new Error(`Apple 로그인에 실패했어요: ${error.message}`);
    return data.session;
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (code === "ERR_REQUEST_CANCELED" || code === "ERR_CANCELED") return null;
    throw e instanceof Error ? e : new Error("Apple 로그인에 실패했어요.");
  }
}

export async function signInWithGoogle(): Promise<Session | null> {
  if (isExpoGo) throw new Error("구글 로그인은 개발 빌드에서만 테스트할 수 있어요.");
  const { GoogleSignin, statusCodes, isErrorWithCode } = await import("@react-native-google-signin/google-signin");
  GoogleSignin.configure({ webClientId: GOOGLE_WEB_CLIENT_ID, iosClientId: GOOGLE_IOS_CLIENT_ID, scopes: ["email", "profile"] });
  try {
    await GoogleSignin.hasPlayServices();
    const res = await GoogleSignin.signIn();
    if (res.type !== "success") return null;
    const idToken = res.data.idToken;
    if (!idToken) throw new Error("Google 로그인 응답에 토큰이 없어요.");
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: "google", token: idToken });
    if (error) throw new Error(`Google 로그인에 실패했어요: ${error.message}`);
    return data.session;
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return null;
    throw e instanceof Error ? e : new Error("Google 로그인에 실패했어요.");
  }
}

/** 아이디(또는 이메일)·비밀번호 로그인 */
export async function signInWithEmail(idOrEmail: string, password: string): Promise<Session | null> {
  const id = idOrEmail.trim();
  const email = id.includes("@") ? id : `${id.toLowerCase()}@bookok.app`;
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message.includes("Invalid login credentials") ? "아이디 또는 비밀번호가 올바르지 않습니다." : error.message);
  return data.session;
}
