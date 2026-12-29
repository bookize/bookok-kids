/**
 * Android Apple 로그인(웹 인증)의 주소 생성과 결과 해석.
 * Apple 은 이메일을 요청하면 결과를 앱으로 직접 돌려주지 않아, bookok-api 콜백이 받아 앱으로 넘긴다.
 * 테스트에서 바로 불러오도록 외부 import 를 두지 않는다.
 */
const AUTHORIZE_URL = "https://appleid.apple.com/auth/authorize";
const SERVICES_ID = "kr.bookok.auth";
/** Apple 콘솔과 서버(APPLE_REDIRECT_URI)에 등록한 값과 같아야 해서 API 주소 환경변수로 만들지 않는다 */
const REDIRECT_URI = "https://api.bookok.kr/api/v1/auth/apple/callback";

export const APPLE_CALLBACK_URL = "com.bookok.kr://apple-callback";

export function buildAppleAuthorizeUrl({ state, hashedNonce }: { state: string; hashedNonce: string }): string {
  const params = {
    client_id: SERVICES_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code id_token",
    response_mode: "form_post",
    scope: "name email",
    state,
    nonce: hashedNonce,
  };
  const query = Object.entries(params).map(([name, value]) => `${name}=${encodeURIComponent(value)}`);
  return `${AUTHORIZE_URL}?${query.join("&")}`;
}

/** 앱으로 돌아온 주소에서 결과를 꺼낸다. 사용자가 취소했으면 null */
export function parseAppleCallback(
  url: string,
  state: string,
): { idToken: string; authorizationCode: string } | null {
  const params = new URLSearchParams(url.split("?")[1] ?? "");
  const idToken = params.get("id_token");
  const authorizationCode = params.get("code");
  if (params.get("state") === state) {
    if (params.get("error") === "user_cancelled_authorize") return null;
    if (!params.get("error") && idToken && authorizationCode) return { idToken, authorizationCode };
  }
  throw new Error("Apple 로그인에 실패했어요. 다시 시도해 주세요.");
}

/** 화면 경로가 아니라 Apple 로그인 결과로 열린 주소인지 */
export function isAppleCallback(path: string): boolean {
  return /^(com\.bookok\.kr:\/\/|\/)?apple-callback(\?|$)/.test(path);
}

/** 탈퇴 요청 본문. Android 는 웹 인증이라 코드를 받은 앱이 Services ID(web)다 */
export function appleWithdrawalBody(
  os: string,
  code: string | undefined,
): { app: "kids" | "web"; appleAuthorizationCode: string } {
  if (!code) throw new Error("Apple 인증을 확인하지 못했어요. 다시 시도해 주세요.");
  return { app: os === "android" ? "web" : "kids", appleAuthorizationCode: code };
}
