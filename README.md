# 이미지 유틸 커맨드 (ImageUtilCommand)

아카라이브(`https://arca.live/b/*`) 글쓰기에서 이미지를 다루는 `/` 명령어 유저스크립트다.

| 명령어 | 하는 일 |
| --- | --- |
| `/cut 장수` | 본문에 붙여넣는 이미지를 위에서 아래로 같은 높이의 띠로 잘라 올리기 (`/cut` + Enter로 끄기) |

기능 목록과 자세한 동작은 [FEATURE.md](FEATURE.md)에 있다.

## 설치

명령어 엔진 **아카커맨드**가 있어야 동작한다. 유저스크립트 관리자(Tampermonkey 등)에서 아래 두 주소를 차례로 연다. 업데이트는 관리자가 알아서 받는다.

1. 아카커맨드: <https://github.com/ArcaCommand/arca-command-core/releases/latest/download/ArcaCommand.user.js>
2. 이미지 유틸 커맨드: <https://github.com/lekakid/ArcaImageUtilCommand/releases/latest/download/ImageUtilCommand.user.js>

아카커맨드가 없으면 페이지 아래에 설치 안내가 뜬다. 기능마다 켜고 끄는 설정은 Tampermonkey 메뉴의 `설정`이나 `/settings`로 연다.

## 프로젝트 구성

저장소 루트가 유저스크립트 패키지 하나다. 구현 규칙은 [AGENTS.md](AGENTS.md)에 있다.

| 경로 | 역할 |
| --- | --- |
| `src/` | 유저스크립트: 진입점(`main.js`), 아카커맨드 클라이언트(`client.js`), 기능(`features/`), 설정 값(`settings/`). 헤더는 `userscript.meta.js`, 빌드 설정은 `vite.config.js` |
| `docs/` | 영역별 상세 규칙 (기능·명령어 스펙, 화면, 테스트, 빌드·배포). 매 작업 규칙은 `AGENTS.md` |
| `tools/browser/` | 실제 페이지에서 확인하는 테스트 브라우저 도구 (전용 Chrome·Firefox 프로필, puppeteer-core) |
| `tools/dev-test.mjs` | 자동화 테스트용 개발 서버(`pnpm dev:test`) 띄우기·내리기 |
| `tools/scripts.mjs` | 테스트하는 스크립트 목록 |
| `.github/workflows/release.yml` | `main`에서 버전이 올라가면 GitHub Release로 배포 |

아카커맨드와는 npm 패키지 [`arca-command-client`](https://www.npmjs.com/package/arca-command-client)의 메시지로만 연결된다. 디버그 빌드는 로드 시 콘솔에 `[ImageUtilCommand] <버전> 로드됨`처럼 이름과 버전을 출력한다.

## 빌드

```bash
pnpm install
pnpm dev          # 개발 서버 (3220, 디버그 빌드)
pnpm build        # 배포 빌드 → dist/ImageUtilCommand.user.js · ImageUtilCommand.meta.js
pnpm build:debug  # 디버그 빌드 → dist/ImageUtilCommand.debug.user.js
```

패키지 관리자는 pnpm이다(`npm install`은 쓰지 않는다).

### 개발 서버로 설치하기

개발 서버(`pnpm dev`)로 고친 코드를 바로 보려면, Tampermonkey에서 `http://localhost:3220/__vite-plugin-monkey.install.user.js`를 열어 설치한다. 이후에는 코드를 고치면 새로 고침 없이 반영된다. 아카커맨드는 배포본을 설치해 두면 된다.

개발 서버로 설치한 것과 배포본은 헤더 이름이 같아 서로 덮어쓴다. 배포본으로 돌아가려면 설치 주소를 다시 연다.

## 배포

`package.json`의 버전을 올려 `main`에 올리면 GitHub Actions가 Release `v<버전>`을 만든다. 자세한 내용은 [docs/build-release.md](docs/build-release.md)에 있다.

## 브라우저 테스트

Tampermonkey를 설치해 둔 전용 프로필의 Chrome·Firefox로 실제 아카라이브 페이지에서 확인한다(`pnpm dev:test`, `pnpm browser:*`). 테스트 중에는 사이트에 글·댓글·추천 등을 남기는 요청이 막힌다. 명령과 절차는 [docs/browser-testing.md](docs/browser-testing.md)에 있다.

## 라이선스

MIT
