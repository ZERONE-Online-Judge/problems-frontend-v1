# ZOJ Problems 웹

알고리즘 문제 풀이와 문제셋, 제출 내역, 커뮤니티, 공개 심사를 제공하는 ZOJ 문제집 웹앱입니다. Problems API는 문제, 문제셋, 커뮤니티를 관리하고 ZOJ SSO에서 공통 계정과 세션을 확인합니다.

## 로컬 개발

Node 버전 요구 사항은 `package.json`에서 확인할 수 있습니다.

```sh
npm ci
cp .env.example .env.local
npm run dev -- --port 8074
```

`VITE_ZOJ_SSO_ORIGIN`은 독립 로그인 화면의 공개 주소입니다. 설정하면 Vite는 `ZOJ_PROBLEMS_DEV_PROXY`로 인증과 Problems 리소스 요청을 전달합니다. 기존 연동을 사용하는 개발 환경에서는 `VITE_ZOJ_ORIGIN`의 Contest 로그인 화면과 `ZOJ_DEV_API_TARGET`의 인증 프록시를 사용합니다.

## 독립 호스팅

`npm run build`로 생성한 `dist/`를 Problems 도메인에 올리고, 정적 파일과 API 프록시 경로를 제외한 경로에 `index.html`을 제공하도록 웹 서버를 설정합니다. 서비스 개요는 `/`, 문제집은 `/problems`, 문제셋 목록은 `/problems/workbooks`, 문제 공개 안내는 `/problems/publish`에서 열립니다.

운영 빌드는 기본으로 `https://sso.zoj.kr`의 공통 로그인 화면을 사용합니다. 공개 전에 Core에 Problems 오리진과 서비스 전용 인증 키를 등록하고, Problems API의 SSO 연결과 로그인 후 복귀를 확인합니다.

| 웹 경로                             | 대상                         |
| ----------------------------------- | ---------------------------- |
| `/api/auth/general/problems-sso`    | 독립 Problems API의 같은 경로 |
| `/api/auth/general/problems-logout` | 독립 Problems API의 같은 경로 |
| `/api/auth/general/problems-id`     | 독립 Problems API의 같은 경로 |
| `/api/public/service-notices`       | `https://zoj.kr/api/public/service-notices`의 GET |
| `/problems-api/*`                   | 독립 Problems API의 `/api/*` |

인증 경로에만 브라우저 `Origin`과 공유 SSO 쿠키를 전달합니다. `/problems-api/*` 리소스 프록시는 쿠키를 제거하고 Bearer 권한 헤더를 전달합니다. 지문 이미지에 사용하는 공개 API 주소는 Problems 백엔드의 `PROBLEMS_PUBLIC_API`로 지정합니다.

문제집 홈의 공통 공지사항은 같은 오리진의 `/api/public/service-notices`에서 읽습니다. 이 경로에서는 GET 요청만 Main의 공용 API에 전달하고 `Cookie`, `Authorization`, `Origin` 헤더를 제거합니다. 배포할 때 `public/assets/zoj-shared/v4/`의 모듈과 스타일을 포함합니다.

헤더의 내 정보는 다른 플랫폼과 같은 `v11/zoj-header-account.js`와 파란 서비스 관리자 배지, `v6/zoj-site-header.css`를 사용합니다. 이 파일은 Editor의 같은 공통 버전과 동일하게 유지하며 Problems에서 계정 메뉴를 별도로 구현하지 않습니다. SSO의 `/api/header-session`이 내려주는 `can_access_admin`으로 표시를 정하고, 로그인·수정하기에는 현재 페이지의 복귀 경로를 전달합니다. 메뉴의 로그아웃은 기존 Problems 로그아웃 경로에 연결합니다.


## 운영 빌드와 컨테이너

운영 빌드는 저장소의 `.env.production`을 사용합니다. SSO는 `https://sso.zoj.kr`, 브라우저의 Problems API는 같은 오리진의 `/problems-api`로 고정합니다. SSO 주소가 비어 있거나 HTTPS 오리진이 아니면 운영 빌드를 중단합니다. `.env.local`이나 셸 환경으로 운영 값을 덮어쓰지 않도록 배포 체크아웃에 개발 환경 파일을 복사하지 않습니다.

```sh
npm ci
npm run lint
npm run build
docker build --build-arg PROBLEMS_FRONTEND_REVISION="$(git rev-parse HEAD)" -t zoj-problems-web .
```

웹 컨테이너는 80번 포트에서 동작합니다. `deploy/runtime.env.example`을 참고해 다음 값을 지정합니다.

- `PROBLEMS_API_UPSTREAM`: 같은 Compose 네트워크의 Problems API 주소. 기본값 `api:8073`.
- `PROBLEMS_INGRESS_CIDR`: 웹에 접근할 역방향 프록시의 실제 TCP 주소/CIDR. 운영 NPM은 `10.10.10.10/32`이며, 전달받은 `X-Forwarded-For`로 이 접근 제한을 우회할 수 없습니다.

컨테이너 내부의 `GET http://127.0.0.1/healthz`는 빌드 리비전을 반환합니다. 일반 클라이언트는 이 상태 경로를 사용할 수 없습니다. `release.txt`에서도 배포 리비전을 확인할 수 있습니다. Problems API의 상태 확인 경로는 `/api/health`입니다.

`/api/auth/general/problems-sso`, `problems-id`, `problems-logout` 세 인증 경로에만 공유 SSO 쿠키를 전달합니다. `/problems-api/*`에서는 쿠키와 응답의 `Set-Cookie`를 제거하고 Bearer 인증을 유지합니다. 공통 공지사항은 내부 Core Main(`10.10.10.101:8080/api/public/service-notices`)의 별도 GET 전용 프록시를 통해 조회하며 Main 장애가 웹 서버 시작을 막지 않습니다. SPA 하위 경로 새로고침은 `index.html`을 반환하고, 없는 정적 자산/API 경로는 404를 유지합니다.

Editor의 서명된 공개 요청 경로에는 검증된 ZOJ ZIP의 공통 한도인 2 GiB를 적용합니다.
요청 본문을 버퍼링하지 않고 API로 전달하며, 나머지 브라우저 API 경로는 기존 한도를 유지합니다.
개별 저장 파일과 생성 출력은 Editor와 같은 128 MiB 기준이며, 제출용 코드는 1 MiB입니다.

폰트와 코드 편집기·워커는 Problems 자체 정적 자산으로 제공합니다. 실행 중 외부 폰트/Monaco CDN 연결이 필요하지 않습니다. 코드 편집기는 실제 필요한 화면에서만 불러옵니다.

컨테이너 프록시·쿠키 격리·접근 제한 검증은 아래 명령으로 실행합니다. 실제 계정이나 서비스 데이터는 사용하지 않으며 임시 API 컨테이너와 네트워크는 종료 시 제거합니다.

```sh
bash deploy/test-container.sh zoj-problems-web "$(git rev-parse HEAD)"
```

이 저장소의 CI는 빌드·린트·컨테이너 검증만 수행합니다. 운영 배포는 Problems VM의 백엔드와 웹을 함께 관리하는 배포 절차에서 수행합니다. 새 도메인을 배포해도 Home 카탈로그나 다른 플랫폼의 서비스 바로가기 설정은 변경하지 않습니다.


## Optional language service

`VITE_LSP_ENABLED` defaults to `false`. The existing editor, source drafts,
submission checks and judging work without a language-service connection.
Provision the separate, qualified LSP gateway and configure this application's
scoped ticket issuer before setting the frontend flag to `true` at build time.
The API returns the approved full WebSocket URL ending in `/lsp/ws`; production
uses WSS. Browser messages carry a short-lived ticket, not an account token.
The dedicated gateway ingress must remove ambient Cookie/Authorization headers.

The first prepared engines are C/C++ and Python. The gateway decides which
exact catalog profiles are qualified. Other profiles show an unavailable notice
and remain editable/submittable. Monaco's bundled TypeScript 5.9 service is not
enabled for the judged TypeScript 4.2 environment.

Local development can set `ZOJ_LSP_DEV_PROXY=http://127.0.0.1:8766` to forward
only `/lsp/ws` directly to the gateway, with WebSocket support. Add the actual
local/VPN application origin to the development issuer/gateway allowlists and
run the development server with `--host 0.0.0.0`. This does not relay analysis
through application API workers. The common client is vendored from
`core-services-v1/packages/code-editor`; both clients must use the same tarball.

Docker builds accept `--build-arg VITE_LSP_ENABLED=true`; the default is false.
The blue/green controller forwards this reviewed build setting with
`--frontend-lsp-enabled true` when the gateway is provisioned.
The release records the flag and retains the matching version for rollback. Setting backend options alone does not
activate a previously built frontend. This source change performs no deployment.

### 문제집 개인 기록

문제 목록의 북마크 필터는 `/problems?state=marked`에 있다. 기존 `/problems/bookmarks` 링크도 같은 필터로 연결된다.
커뮤니티에서 `?scope=mine`과 `?scope=commented`는 로그인한 계정의 글과 댓글 단 글을 각각 조회한다.

로그인한 계정의 미제출 코드와 언어는 문제별로, 공개 옵션과 지문 언어·글꼴 크기·화면 분할·템플릿은 계정별로 서버에 저장한다.
편집 후 750ms, 계속 입력 중에는 최대 4초 간격으로 저장을 시작한다.
서버가 변경 충돌을 알리면 자동 저장을 멈추며 현재 코드를 파일로 내려받을 수 있다.
기존 브라우저의 계정 식별자가 일치하는 항목은 로그인 시 최초 버전으로만 이관한다.
다른 서버 버전이 있거나 저장에 실패하면 기기 원본을 유지한다. 계정을 알 수 없는 공용 표시 설정은 이관하지 않는다.
