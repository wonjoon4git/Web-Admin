# 수선집 모바일 앱 빌드 & 배포 가이드

## 구성 정보

| 항목 | 이용자 앱 (customer-app) | 전문가 앱 (expert-app) |
|------|------------------------|----------------------|
| 앱 이름 | 수선집 이용자 | 수선집 전문가 |
| Expo slug | `customer-app` | `expert-app` |
| iOS Bundle ID | `zip.suseonzip.customer` | `zip.suseonzip.expert` |
| Android Package | `zip.suseonzip.customer` | `zip.suseonzip.expert` |
| URL Scheme | `customer-app://` | `expert-app://` |
| 소셜 로그인 | 카카오, 네이버 (딥링크 구현 완료) | 없음 (이메일 전용) |

---

## 1. 사전 준비

### 1-1. Expo 계정 & EAS CLI 설치

```bash
npm install -g eas-cli
eas login
```

### 1-2. Expo 조직(owner) 설정

`app.json`의 `"owner": "YOUR_EXPO_ORG"` 를 실제 Expo 계정/조직 이름으로 교체합니다.

```json
{
  "expo": {
    "owner": "suseonzip"
  }
}
```

### 1-3. EAS 프로젝트 초기화

각 앱 폴더에서 아래 명령 실행:

```bash
# 이용자 앱
cd artifacts/customer-app
eas init
# → app.json에 extra.eas.projectId가 자동 추가됩니다

# 전문가 앱
cd artifacts/expert-app
eas init
```

---

## 2. 환경 변수 설정

### 2-1. API 서버 도메인

`eas.json`과 `.env.production`의 `YOUR_API_SERVER_DOMAIN`을 실제 API 서버 hostname으로 교체합니다.

```
예) api.suseonzip.zip
```

- native 앱에서 `https://${EXPO_PUBLIC_DOMAIN}/api/app/...` 형태로 사용됩니다.
- `lib/api.ts`의 `getBaseUrl()` 함수가 web에서는 `window.location.origin`, native에서는 `EXPO_PUBLIC_DOMAIN` 환경변수를 사용합니다.

### 2-2. EAS Secret 등록 (민감 정보)

실제 키 값은 `eas.json`에 평문으로 넣지 않고 EAS Secret으로 관리합니다.

```bash
cd artifacts/customer-app

# API 서버 도메인
eas secret:create --scope project --name EXPO_PUBLIC_DOMAIN --value api.suseonzip.zip

# 카카오 지도 JS 키
eas secret:create --scope project --name EXPO_PUBLIC_KAKAO_MAP_JS_KEY --value <값>

# 카카오 REST API 키
eas secret:create --scope project --name EXPO_PUBLIC_KAKAO_REST_API_KEY --value <값>

# 토스페이먼츠 클라이언트 키
eas secret:create --scope project --name EXPO_PUBLIC_TOSS_CLIENT_KEY --value <값>
```

---

## 3. OAuth 네이티브 딥링크 설정 (이용자 앱)

### 3-1. 코드 구현 현황 (이미 완료)

native 앱에서 소셜 로그인 후 앱으로 돌아오는 딥링크는 **코드에 이미 구현**되어 있습니다.

- **카카오 로그인**: `login.tsx` → `getKakaoRedirectUri()` 함수
  - Web: `https://도메인/customer-app/auth/kakao/callback`
  - Native: `Linking.createURL("auth/kakao/callback")` → `customer-app://auth/kakao/callback`
- **네이버 로그인**: `login.tsx` → `handleNaverLogin()` 함수
  - Web: `https://도메인/customer-app/auth/naver/callback`
  - Native: `Linking.createURL("auth/naver/callback")` → `customer-app://auth/naver/callback`

이는 `app.json`의 `"scheme": "customer-app"` 설정을 통해 동작합니다.

### 3-2. 카카오 개발자 콘솔 등록

1. [https://developers.kakao.com](https://developers.kakao.com) → 내 애플리케이션 선택
2. **앱 설정 → 플랫폼**:
   - iOS: Bundle ID `zip.suseonzip.customer` 추가
   - Android: 패키지명 `zip.suseonzip.customer` 추가, 키 해시 등록 (아래 명령 참조)
3. **카카오 로그인 → Redirect URI** 추가:
   ```
   customer-app://auth/kakao/callback
   https://suseonzip.zip/customer-app/auth/kakao/callback
   ```

Android 키 해시 추출 (개발용):
```bash
keytool -exportcert -alias androiddebugkey -keystore ~/.android/debug.keystore | openssl sha1 -binary | openssl base64
```

### 3-3. 네이버 개발자 센터 등록

1. [https://developers.naver.com](https://developers.naver.com) → 애플리케이션 관리
2. **API 설정 → 네아로(네이버 아이디로 로그인)**
3. iOS/Android 플랫폼 등록:
   - iOS: Bundle ID `zip.suseonzip.customer`
   - Android: 앱 패키지명 `zip.suseonzip.customer`
4. Callback URL 추가:
   ```
   customer-app://auth/naver/callback
   https://suseonzip.zip/customer-app/auth/naver/callback
   ```

---

## 4. expo-router origin 설정

`app.json`의 `expo-router` plugin `origin` 필드는 현재 `https://suseonzip.zip/`으로 설정되어 있습니다.

- **네이티브 앱**: 이 값은 native 빌드에 영향을 주지 않습니다. OAuth 딥링크는 `scheme://` 방식을 사용합니다.
- **iOS Universal Links / Android App Links**: HTTPS 기반 딥링크가 필요한 경우 실제 도메인으로 교체하고 Well-Known 파일을 서버에 배포해야 합니다.

```json
["expo-router", { "origin": "https://suseonzip.zip/" }]
```

실제 프로덕션 도메인이 확정되면 이 값을 업데이트하세요.

---

## 5. 빌드

### 5-1. Preview 빌드 (내부 테스트)

```bash
# 이용자 앱 Android APK
cd artifacts/customer-app
eas build --platform android --profile preview

# 이용자 앱 iOS
eas build --platform ios --profile preview

# 전문가 앱
cd artifacts/expert-app
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

### 5-2. Production 빌드

```bash
eas build --platform all --profile production
```

### 5-3. 개발 클라이언트 빌드 (로컬 개발용)

```bash
eas build --platform android --profile development
```

---

## 6. 스토어 제출

### 6-1. Apple App Store

`eas.json` → `submit.production.ios` 항목에 아래 정보를 채웁니다:

```json
{
  "appleId": "your@apple.id",
  "ascAppId": "1234567890",
  "appleTeamId": "XXXXXXXXXX"
}
```

```bash
eas submit --platform ios --profile production
```

### 6-2. Google Play Store

1. Google Play Console에서 서비스 계정 생성 후 JSON 키 파일 다운로드
2. `google-service-account.json`으로 저장 (앱 폴더 내 — `.gitignore`에 이미 등록됨)
3. 실행:
   ```bash
   eas submit --platform android --profile production
   ```

---

## 7. 버전 관리

`eas.json`에 `"appVersionSource": "remote"` 설정이 되어 있으므로 `versionCode` / `buildNumber`는 EAS가 자동으로 증가시킵니다.

앱 버전 변경 시 `app.json`의 `"version"` 필드를 수정합니다.

---

## 8. API 서버 배포 (Replit)

모바일 앱이 연결할 API 서버는 Replit에서 배포 후 도메인을 확인합니다.

1. Replit 대시보드 → **Deploy** → 도메인 확인 (예: `suseonzip-api.replit.app`)
2. 해당 도메인을 `eas.json`의 `EXPO_PUBLIC_DOMAIN`에 설정
3. 카카오/네이버 콘솔에서 웹 Redirect URI도 해당 도메인으로 업데이트

---

## 9. 출시 전 체크리스트

- [ ] `app.json`의 `"owner"` 실제 Expo 계정/조직으로 교체
- [ ] `eas init` 실행 → `app.json`에 `projectId` 추가됨
- [ ] `eas.json`의 `YOUR_API_SERVER_DOMAIN` 실제 도메인으로 교체
- [ ] iOS `bundleIdentifier` / Android `package` App Store & Play Store에 등록됨
- [ ] 카카오 콘솔: iOS Bundle ID, Android 패키지명, Redirect URI 등록
- [ ] 네이버 콘솔: iOS Bundle ID, Android 패키지명, Callback URL 등록
- [ ] EAS Secret으로 민감 정보(API 키 등) 등록
- [ ] `eas submit` 정보 (`appleId`, `ascAppId`, `appleTeamId`) 입력됨
- [ ] `google-service-account.json` `.gitignore`에 등록됨 (이미 완료)
- [ ] `expo-router` origin 실제 프로덕션 도메인으로 업데이트
