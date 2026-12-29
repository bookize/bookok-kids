# 키즈 앱 Android Apple 로그인 설계

## 목적
키즈 앱의 Android에서 Apple로 로그인하고 탈퇴할 수 있게 한다. 같은 Apple 계정은 iOS와 같은 Firebase 회원이 된다.
탈퇴(`DELETE /api/v1/me`)에는 Apple 인증 코드가 필요한데, `@react-native-firebase/auth` 26.4.2의 Android 내장 웹 로그인은 코드를 돌려주지 않는다.

## 하지 않는 것
- iOS 로그인·탈퇴 동작, 성인 앱, Firebase 제공업체 설정은 바꾸지 않는다.
- 서버는 Apple이 보낸 값을 검증하거나 저장하지 않는다. ID 토큰은 Firebase가, 인증 코드는 Apple이 검증한다.

## 방식 비교
- **서버 콜백(선택)**: 로그인과 탈퇴가 한 흐름이고 iOS 코드를 다시 쓴다. API 하나와 Apple 콘솔 설정이 필요하다.
- Firebase 내장 웹 로그인: 앱 코드가 가장 적지만 인증 코드를 받지 못해 탈퇴할 수 없다.
- 로그인은 내장, 탈퇴만 서버 콜백: 두 흐름을 모두 만들고 시험해야 한다.

## 흐름
1. 앱이 `state`와 `rawNonce`를 만들고 `https://appleid.apple.com/auth/authorize`를 브라우저 탭으로 연다.
   `client_id=kr.bookok.auth`, `redirect_uri=https://api.bookok.kr/api/v1/auth/apple/callback`,
   `response_type=code id_token`, `response_mode=form_post`, `scope=name email`, `nonce=SHA256(rawNonce)`
2. Apple이 `POST /api/v1/auth/apple/callback`으로 결과를 보낸다(이메일을 요청하면 `form_post`만 된다).
3. 서버가 `state`·`code`·`id_token`·`error`만 골라 303으로 앱에 넘긴다.
   `intent://apple-callback?…#Intent;scheme=com.bookok.kr;package=com.bookok.kr;end`
4. 앱이 `state`를 확인하고 `{idToken, rawNonce}`로 Firebase에 로그인한다.
5. 탈퇴는 같은 과정으로 받은 코드를 `{"app": "web", "appleAuthorizationCode": …}`로 보낸다.
   서버는 `kr.bookok.auth`로 코드를 교환하며, 웹에서 받은 코드에 필요한 `redirect_uri`를 함께 보낸다.

## 보안
- 이동 주소의 앱은 고정이고 패키지를 지정해 다른 앱이 받지 못한다.
- `rawNonce`는 앱 밖으로 나가지 않아 ID 토큰만으로는 로그인할 수 없다. 코드는 서버의 Apple 키 없이 쓸 수 없다.
- 토큰·코드를 로그에 남기지 않고 응답은 `no-store`, `Referrer-Policy: no-referrer`다.

## 오류
- 취소(`user_cancelled_authorize`)와 브라우저 닫기: 안내 없이 로그인 화면에 남는다.
- `state` 불일치, 다른 Apple 오류, 토큰 없음: 다시 시도하라고 안내한다.
- 도중에 앱이 종료돼 새로 열리면 홈으로 가고, 처음부터 다시 로그인한다.

## 설정과 순서
1. Apple 콘솔: `kr.bookok.auth`의 Return URL에 위 콜백 주소를 추가한다(기존 Firebase 주소는 유지). 기본 앱 ID가 `com.bookok.kr`과 같은 그룹인지, 서버의 Apple 키가 그 그룹에서 쓰이는지 확인한다.
2. API를 배포하고 `APPLE_CLIENT_IDS`에 `"web": "kr.bookok.auth"`를 추가한다(기존 `kids`·`adult` 유지).
3. 앱을 개발 빌드로 확인한 뒤 출시한다.

## 실기기 확인
- Android 로그인, 취소, 탈퇴
- 같은 Apple 계정이 iOS와 Android에서 같은 회원인지
- iOS에서 가입한 회원이 Android에서 탈퇴하면 Apple 계정의 앱 연결도 끊기는지
