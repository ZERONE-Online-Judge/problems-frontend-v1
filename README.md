# ZOJ Problems 웹

알고리즘 문제 풀이와 문제집, 제출 내역, 커뮤니티, 공개 심사를 제공하는 독립 웹앱입니다. Problems API가 문제, 문제집, 커뮤니티를 관리하고 ZOJ SSO에 공통 계정과 세션을 확인합니다.

## 로컬 개발

Node 버전 요구 사항은 `package.json`에서 확인할 수 있습니다.

```sh
npm ci
cp .env.example .env.local
npm run dev -- --port 8074
```

`VITE_ZOJ_SSO_ORIGIN`은 독립 로그인 화면의 공개 주소입니다. 설정하면 Vite는 `ZOJ_PROBLEMS_DEV_PROXY`로 인증과 Problems 리소스 요청을 전달합니다. 기존 연동을 사용하는 개발 환경에서는 `VITE_ZOJ_ORIGIN`의 Contest 로그인 화면과 `ZOJ_DEV_API_TARGET`의 인증 프록시를 사용합니다.

## 독립 호스팅

`npm run build`로 생성한 `dist/`를 Problems 도메인에 올리고, 정적 파일과 API 프록시 경로를 제외한 경로에 `index.html`을 제공하도록 웹 서버를 설정합니다. 서비스 개요는 `/`, 문제 목록은 `/problems`, 문제집 목록은 `/problems/workbooks`, 문제 공개 안내는 `/problems/publish`에서 열립니다.

운영 빌드는 기본으로 `https://sso.zoj.kr`의 공통 로그인 화면을 사용합니다. 공개 전에 Core에 Problems 오리진과 서비스 전용 인증 키를 등록하고, Problems API의 SSO 연결과 로그인 후 복귀를 확인합니다.

| 웹 경로                             | 대상                         |
| ----------------------------------- | ---------------------------- |
| `/api/auth/general/problems-sso`    | 독립 Problems API의 같은 경로 |
| `/api/auth/general/problems-logout` | 독립 Problems API의 같은 경로 |
| `/api/auth/general/problems-id`     | 독립 Problems API의 같은 경로 |
| `/problems-api/*`                   | 독립 Problems API의 `/api/*` |

인증 경로에만 브라우저 `Origin`과 공유 SSO 쿠키를 전달합니다. `/problems-api/*` 리소스 프록시는 쿠키를 제거하고 Bearer 권한 헤더를 전달합니다. 지문 이미지에 사용하는 공개 API 주소는 Problems 백엔드의 `PROBLEMS_PUBLIC_API`로 지정합니다.
