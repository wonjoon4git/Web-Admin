# 수선집 모바일 앱 빌드 & 배포 가이드

## 구성 정보

| 항목 | 이용자 앱 (customer-app) | 전문가 앱 (expert-app) |
|------|------------------------|----------------------|
| 앱 이름 | 수선집 이용자 | 수선집 전문가 |
| Expo slug | `customer-app` | `expert-app` |
| iOS Bundle ID | `zip.suseonzip.customer` | `zip.suseonzip.expert` |
| Android Package | `zip.suseonzip.customer` | `zip.suseonzip.expert` |
| URL Scheme | `customer-app://` | `expert-app://` |
| 소셜 로그인 | 카카오, 네이버 | 없음 (이메일 전용) |

---

## 1. 사전 준비

### 1-1. Expo 계정 & EAS CLI 설치

```bash
npm install -g eas-cli
eas login
```

### 1-2. Expo 계정 연결

각 앱 폴더에서 아래 명령 실행:

```bash
# 이용자 앱
cd artifacts/customer-app
eas init --id <EXPO_PROJECT_ID>   # Expo 대시보드에서 프로젝트 생성 후 ID 복사

# 전문가 앱
cd artifacts/expert-app
eas init --id <EXPO_PROJECT_ID>
```

> `eas init` 실행 시 `app.json`에 `extra.eas.projectId`가 자동 추가됩니다.

---

## 2. 환경 변수 설정

### 2-1. API 서버 도메인

`eas.json`의 `YOUR_API_DOMAIN` 을 실제 API 서버 도메인으로 교체합니다.

```json
"env": {
  "EXPO_PUBLIC_DOMAIN": "api.suseonzip.zip"
}
```

- `EXPO_PUBLIC_DOMAIN`: API 서버 hostname (scheme 없이, 예: `api.suseonzip.zip`)
- native 앱에서 `https://${EXPO_PUBLIC_DOMAIN}/api/app/...` 형태로 사용됩니다.

### 2-2. EAS Secret 등록 (민감 정보)

EAS 빌드 서버에 노출되어서는 안 되는 시크릿은 EAS Secret으로 관리합니다.
(아래는 customer-app 기준; expert-app은 소셜 로그인이 없으므로 카카오/네이버 키 불필요)

```bash
cd artifacts/customer-app

# 카카오 REST API 키 (소셜 로그인용, 서버에서 사용 — 앱에서 직접 사용 안 함)
eas secret:create --scope project --name KAKAO_REST_API_KEY --value <값>

# 카카오 JS 키 (지도 렌더링용)
eas secret:create --scope project --name EXPO_PUBLIC_KAKAO_MAP_JS_KEY --value <값>

# 네이버 OAuth Client ID (서버에서 사용)
eas secret:create --scope project --name NAVER_CLIENT_ID --value <값>
```

---

## 3. OAuth 딥링크 설정 (이용자 앱)

네이티브 앱에서 소셜 로그인 후 앱으로 돌아오기 위해 아래 URI를 각 소셜 플랫폼 콘솔에 등록해야 합니다.

### 3-1. 카카오 개발자 콘솔 설정

1. [https://developers.kakao.com](https://developers.kakao.com) → 내 애플리케이션 선택
2. **앱 설정 → 플랫폼**:
   - iOS: Bundle ID `zip.suseonzip.customer` 추가
   - Android: 패키지명 `zip.suseonzip.customer` 추가, 키 해시 등록 (아래 명령 참조)
3. **카카오 로그인 → Redirect URI** 추가:
   ```
   customer-app://auth/kakao/callback
   ```

Android 키 해시 추출 (개발용):
```bash
keytool -exportcert -alias androiddebugkey -keystore ~/.android/debug.keystore | openssl sha1 -binary | openssl base64
```

### 3-2. 네이버 개발자 센터 설정

1. [https://developers.naver.com](https://developers.naver.com) → 애플리케이션 관리
2. **API 설정 → 네아로(네이버 아이디로 로그인)**
3. iOS/Android 플랫폼 등록:
   - iOS: Bundle ID `zip.suseonzip.customer`
   - Android: 앱 패키지명 `zip.suseonzip.customer`
4. Callback URL 추가:
   ```
   customer-app://auth/naver/callback
   ```

---

## 4. 빌드

### 4-1. Preview 빌드 (내부 테스트)

```bash
# 이용자 앱 Android APK (QR 코드로 바로 설치 가능)
cd artifacts/customer-app
eas build --platform android --profile preview

# 이용자 앱 iOS (TestFlight 또는 Ad Hoc)
eas build --platform ios --profile preview

# 전문가 앱
cd artifacts/expert-app
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

### 4-2. Production 빌드

```bash
eas build --platform all --profile production
```

### 4-3. 개발 클라이언트 빌드 (로컬 개발용)

```bash
eas build --platform android --profile development
```

---

## 5. 스토어 제출

### 5-1. Apple App Store

`eas.json` → `submit.production.ios` 항목에 아래 정보를 채웁니다:

```json
{
  "appleId": "your@apple.id",
  "ascAppId": "1234567890",
  "appleTeamId": "XXXXXXXXXX"
}
```

그 후 실행:

```bash
eas submit --platform ios --profile production
```

### 5-2. Google Play Store

1. Google Play Console에서 서비스 계정 생성 후 JSON 키 파일 다운로드
2. `google-service-account.json`으로 저장 (앱 폴더 내)
3. `.gitignore`에 반드시 추가:
   ```
   google-service-account.json
   ```
4. 실행:
   ```bash
   eas submit --platform android --profile production
   ```

---

## 6. 버전 관리

`eas.json`에 `"appVersionSource": "remote"` 설정이 되어 있으므로 `versionCode` / `buildNumber`는 EAS가 자동으로 증가시킵니다.

앱 버전(`version`) 변경 시 `app.json`의 `version` 필드를 수정합니다.

---

## 7. API 서버 배포 (Replit)

모바일 앱이 연결할 API 서버는 Replit에서 배포 후 도메인을 확인합니다.

1. Replit 대시보드 → **Deploy** → 도메인 확인 (예: `suseonzip-api.repl.co`)
2. 해당 도메인을 `eas.json`의 `EXPO_PUBLIC_DOMAIN` 에 설정
3. 카카오/네이버 콘솔에서 서버 Redirect URI도 해당 도메인으로 업데이트

---

## 8. 체크리스트

### 출시 전 확인

- [ ] `eas init` 으로 `app.json`에 `projectId` 추가됨
- [ ] `eas.json`의 `YOUR_API_DOMAIN` 실제 도메인으로 교체
- [ ] iOS `bundleIdentifier` / Android `package` App Store & Play Store에 등록됨
- [ ] 카카오 콘솔: iOS Bundle ID, Android 패키지명, Redirect URI 등록
- [ ] 네이버 콘솔: iOS Bundle ID, Android 패키지명, Callback URL 등록
- [ ] `eas submit` 정보 (`appleId`, `ascAppId`, `appleTeamId`) 입력됨
- [ ] 민감 정보가 `eas.json`에 평문으로 없음 (EAS Secret 사용)
- [ ] `google-service-account.json` `.gitignore`에 등록됨
