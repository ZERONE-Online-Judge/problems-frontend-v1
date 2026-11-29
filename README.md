# ZOJ Problems 웹

알고리즘 문제 풀이와 문제집, 제출 내역, 커뮤니티, 공개 심사를 제공하는 독립 웹앱입니다. 문제와 문제집, 커뮤니티 데이터는 Problems API에서, 계정 확인과 아이디 등록은 ZOJ 인증 API에서 가져옵니다.

## 로컬 개발

Node 버전 요구 사항은 `package.json`에서 확인할 수 있습니다.

```sh
npm ci
cp .env.example .env.local
npm run dev -- --port 8074
```

`VITE_ZOJ_ORIGIN`은 로그인 화면을 제공하는 ZOJ 웹 주소입니다. 로컬 개발 중에는 Contest 웹이 열린 주소와 포트를 사용합니다. Vite는 `ZOJ_DEV_API_TARGET`으로 인증 요청을 전달하고, `ZOJ_PROBLEMS_DEV_PROXY`로 Problems 요청을 전달합니다.

## 독립 호스팅

`npm run build`로 생성한 `dist/`를 Problems 도메인에 올리고, 정적 파일과 API 프록시 경로를 제외한 경로에 `index.html`을 제공하도록 웹 서버를 설정합니다. 서비스 개요는 `/`, 문제 목록은 `/problems`, 문제집 목록은 `/problems/workbooks`, 문제 공개 안내는 `/problems/publish`에서 열립니다.

| 웹 경로                             | 대상                         |
| ----------------------------------- | ---------------------------- |
| `/api/auth/general/problems-sso`    | ZOJ 인증 API                 |
| `/api/auth/general/problems-logout` | ZOJ 인증 API                 |
| `/api/auth/general/problems-id`     | ZOJ 인증 API                 |
| `/problems-api/*`                   | 독립 Problems API의 `/api/*` |

인증 경로에만 공유 SSO 쿠키를 전달합니다. Problems API 프록시는 쿠키를 제거하고 Bearer 권한 헤더를 전달합니다. 지문 이미지에 사용하는 공개 API 주소는 Problems 백엔드의 `PROBLEMS_PUBLIC_API`로 지정합니다.
