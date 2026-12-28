import { isAppleCallback } from "@features/auth/appleWeb";

/**
 * Apple 로그인 결과 주소는 oauth.ts 가 직접 받으므로 화면을 옮기지 않는다.
 * 로그인 도중 앱이 종료돼 이 주소로 새로 열렸으면 홈에서 다시 시작한다.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  if (!isAppleCallback(path)) return path;
  return initial ? "/" : null;
}
