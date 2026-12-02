# 빌드와 배포

빌드 설정(`vite.config.js`·`userscript.meta.js`)이나 배포 워크플로를 고칠 때 읽는다. 매 작업에 지킬 빌드 규칙은 `AGENTS.md`에 있다.

## 빌드

- 번들러: Vite + `vite-plugin-monkey`. 저장소 루트에 `vite.config.js`·`userscript.meta.js`·`jsconfig.json`이 있고 진입점은 `src/main.js`다. 명령어 파일의 CSS는 JS에서 import하면 빌드 시 스크립트에 함께 묶인다.
- 유저스크립트 헤더(`==UserScript==`)는 `userscript.meta.js`에서 정의하고 `vite.config.js`가 플러그인에 넘긴다.
  - `@updateURL`·`@downloadURL`은 배포 빌드에만 넣는다(최신 Release의 `ImageUtilCommand.meta.js`·`ImageUtilCommand.user.js`). 디버그 빌드·개발 서버로 설치한 것이 배포본으로 바뀌지 않게 하기 위해서다.
  - 배포 빌드는 `metaFileName`으로 `ImageUtilCommand.meta.js`도 만든다.
- `@grant`는 `autoGrant`가 코드에서 쓴 `GM_*` API를 찾아 자동으로 채운다. 직접 나열하지 않는다.
- 빌드 상수는 `define`으로 주입된다: `__BUILD_VERSION__`, `__DEBUG_BUILD__`.
- 두 빌드 파일이 서로 지우지 않도록 `emptyOutDir: false`를 유지한다.

| 명령 | 결과 |
| --- | --- |
| `pnpm dev` | 개발 서버(3220). **사용자가 직접 띄우는 서버**. 디버그 빌드로 동작. 브라우저를 띄우지 않는다(`server.open: false`) |
| `pnpm dev:test` | 자동화 테스트용 개발 서버 (`docs/browser-testing.md`) |
| `pnpm build` | 배포 빌드 → `dist/ImageUtilCommand.user.js`·`ImageUtilCommand.meta.js` |
| `pnpm build:debug` | 디버그 빌드 → `dist/ImageUtilCommand.debug.user.js` |

## 배포

- GitHub Actions(`.github/workflows/release.yml`)가 `main`에 올라올 때마다 `package.json`의 버전을 본다. 그 버전의 Release(태그 `v<버전>`)가 없으면 빌드해 Release를 만든다.
  - 올리는 파일은 `ImageUtilCommand.user.js`·`ImageUtilCommand.meta.js`·`LICENSE`다.
  - 이미 있으면 아무것도 하지 않는다.
- 사용자는 `https://github.com/lekakid/ArcaImageUtilCommand/releases/latest/download/<파일>`로 설치·업데이트한다. 그래서 새 Release가 곧 최신 버전이 된다. Release를 손으로 만들거나 지우지 않는다.
- 배포 시점은 사용자가 정한다(`AGENTS.md`의 버전 규칙).
