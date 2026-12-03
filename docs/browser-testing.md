# 브라우저 테스트 (`tools/browser/`)

테스트 스크립트를 쓰거나 테스트 도구를 고칠 때 읽는다. 언제 무엇을 돌리는지, 사이트 보호, 브라우저 닫기 규칙은 `AGENTS.md`에 있다.

Tampermonkey를 설치해 둔 **이 프로젝트 전용 프로필**의 Chrome·Firefox를 puppeteer-core로 조작한다. 이 스크립트는 아카커맨드가 있어야 동작하므로, 테스트 프로필의 Tampermonkey에 아카커맨드가 설치되어 있어야 한다.

## 명령

| 명령 | 결과 |
| --- | --- |
| `pnpm dev:test` | **자동화 테스트용** 개발 서버. `tools/scripts.mjs`의 스크립트 서버를 3201부터 빈 포트(사용자 포트는 건너뜀)에 띄우고 포트를 `node_modules/.cache/aha-dev-test.json`에 적는다(`tools/dev-test.mjs`). 서버는 창 없이 백그라운드로 뜨고, 모두 응답하면 명령은 바로 끝난다. 하나가 끝나면 모두 내린다. `status`·`stop`(`pnpm dev:test:stop`) |
| `pnpm browser:chrome start [url...]` | 테스트 Chrome 띄우기 (`status`: 탭·락, `stop`) |
| `pnpm browser:firefox start [url...]` | 테스트 Firefox 띄우기 (`status`: 탭·락, `stop`, `restart`) |
| `pnpm browser:install [--firefox] [--only=<id>,…]` | 테스트용 개발 서버의 스크립트를 Tampermonkey에 설치·업데이트. 다른 작업 폴더가 락을 잡고 있으면 하지 않는다 |
| `pnpm browser:test [--firefox]` | 이미지 유틸 커맨드의 기능을 테스트(`tools/browser/command-check.mjs`, 묶음은 basic 하나). 설정 화면의 명령어 목록, 본문의 /cut(켜기·장수 바꾸기·끄기, 배지), 설정에서 /cut을 끄면 켜 둔 자르기도 꺼짐 |
| `pnpm browser:check [--firefox] [url] [초]` | 페이지를 열어 스크립트의 로그(`[ArcaCommand]`·`[ImageUtilCommand]`, 스크립트마다 몇 줄인지도)와 스크립트 오류를 출력 (`--keep`, `--all-errors`). 같은 주소의 탭이 열려 있으면 새 탭 대신 그 탭을 새로 고친다. 브라우저가 꺼져 있으면 띄운다(닫지 않는다). `--keep`이면 연 탭도 닫지 않는다 |
| `pnpm browser:stop [--chrome \| --firefox] [--force]` | 테스트 브라우저 닫기 (기본은 둘 다, 꺼져 있으면 건너뜀, 다른 작업 폴더가 락을 잡았으면 `--force` 없이는 건너뜀) |

## 브라우저와 연결

- 프로필(브라우저 데이터)은 이 저장소 전용으로, 저장소 밖 `~/.browser-test-profiles/image-util-command/{chrome,firefox,downloads,locks}`에 있다(`AHA_PROFILES` 환경 변수로 바꿀 수 있다). 도구 스크립트만 저장소에 둔다.
- 브라우저는 puppeteer.launch가 아니라 실행 파일을 직접 띄우고 디버그 포트로 붙는다(Chrome 9341, Firefox 9342).
- 프로필 폴더 이름과 디버그 포트는 `tools/scripts.mjs`의 `TEST_BROWSER` 한 곳에서 정한다.
- 테스트 프로필은 **로컬 네트워크 접근 검사를 꺼 둔다**. 설정은 `chrome.mjs`·`firefox.mjs`에 있어 프로필을 새로 만들어도 다시 적용된다.
- **테스트 스크립트는 반드시 `withBrowser(async (browser) => { … })`로 붙는다.** `connect()`를 직접 호출하지 않는다.
  - Firefox는 끊지 않은 죽은 연결이 세션을 잡아 다음 연결을 막는다. 막혔으면 `pnpm browser:firefox restart`.
  - 사이트 쓰기 막기(`guardSiteWrites`)와 락이 `withBrowser`에서 걸린다.
- 탭은 `browser.newPage()` 대신 `profiles.mjs`의 `openPage(browser)`로 얻고, 다 쓰면 `releasePage(browser, page)`로 치운다.
- 페이지를 여는 테스트 스크립트는 탭을 만든 직후 `profiles.mjs`의 `handleDialogs(page)`를 호출한다.
  - `confirm`·`prompt`는 **취소**로 닫는다. 닫은 창은 `[dialog:<종류>]`로 출력된다.
  - 확인을 눌러야 하는 테스트라면 그 스크립트에서 따로 처리한다.
- 나가기 확인(`beforeunload`: 글쓰기 화면에 본문이 있을 때 새로 고침·이동을 막는 창)은 스크립트에서 따로 다루지 않는다. `withBrowser`가 연결한 동안 모든 탭에서 수락하고(`acceptLeavePrompts`), Firefox는 프로필 설정(`dom.disable_beforeunload`)으로 창을 아예 띄우지 않는다.

## 무엇을 테스트하나

- 이 스크립트가 정하는 것(명령어의 후보·할 일·결과, `onEnabled` 등 명령어 코드의 동작, 등록한 title 등)만 본다.
- 아카커맨드·`arca-command-client`가 이미 테스트하는 동작은 넣지 않는다. 팔레트·입력 필드 목록의 `places`·켜기/끄기 반영, 명령어 글자 지우기(`remove`), 설정 화면 그리기·모두 기본값으로, 아카커맨드 없음 안내 배너, 지연 로드가 그렇다. 아카커맨드 저장소가 테스트 클라이언트로 확인한다.
- 그런 동작이 테스트의 한 단계로 필요하면(설정에서 끄기 등) 쓰기만 하고 결과를 검사하지 않는다.

## 테스트 서버와 스크립트 설치

- 테스트할 때는 `pnpm dev:test`를 실행한다. 셸을 붙잡지 않으므로 백그라운드 실행 없이 그대로 부른다. 서버(`dev-test.mjs serve`) 출력은 `node_modules/.cache/aha-dev-test.log`에 쌓이고, 뜨지 못하면 그 끝부분을 보이며 코드 1로 끝난다. 스크립트마다 서버가 빈 포트를 고르고, 테스트 도구(`profiles.mjs`의 `devPorts`)가 이 작업 폴더에서 띄운 포트를 읽어 쓴다. 테스트하는 스크립트 목록은 `tools/scripts.mjs` 한 곳에 있다.
- 테스트용 서버가 없으면 `browser:install`은 오류를 내고 멈춘다.
- 아카커맨드는 커밋하지 않는 `tools/siblings.local.json`에 적어야 함께 뜬다. 새 워크트리에는 이 파일이 없고, 상대 경로는 그 작업 폴더 기준이라 그대로 복사하면 틀린다. 워크트리에는 `dir`을 절대 경로로 적어 둔다.
- 다른 작업 폴더의 `dev:test`나 사용자 `pnpm dev`가 아카커맨드를 이미 띄워 두었어도 이 작업 폴더의 서버는 다른 포트로 따로 뜬다. Vite는 한 프로젝트의 개발 서버를 하나만 띄우게 막으므로 `dev-test.mjs`가 `--bypass-lock`을 넘기고, 의존성 캐시는 포트마다 나눈다(`node_modules/.vite-test-<포트>`).
- 스크립트는 개발 서버 방식으로 설치한다.
  - `pnpm dev:test`를 켠 채 `browser:install`을 한 번 실행하면 테스트 서버의 스크립트가 설치된다(`--only=<id>`로 일부만).
  - 이후에는 코드를 고치기만 하면 된다. Tampermonkey의 스크립트가 `http://127.0.0.1:<테스트 서버 포트>`의 모듈을 페이지에 주입한다.
  - 페이지에 HMR이 연결돼 있어 `src/` 아래 JS·CSS를 고치면 **새로 고침 없이** 이 스크립트만 정리 후 다시 실행된다(`main.js`가 자기 자신을 수락). 글쓰기 화면의 본문도 그대로 남는다. 아카커맨드가 다시 뜨면 이 스크립트는 새 ready를 받고 등록을 다시 보낸다.
- 다음 경우에는 **`browser:install`로 다시 설치한다.**
  - 테스트 서버를 다른 포트로 다시 띄웠을 때.
  - `userscript.meta.js`(헤더)나 `package.json` 버전이 바뀌었을 때(안 하면 `GM_*`가 `undefined`가 된다).

## 테스트 브라우저 락

테스트 브라우저는 한 번에 한 작업 폴더만 쓴다. `tools/browser/lock.mjs`가 브라우저(Chrome·Firefox)마다 락을 둔다.

- `withBrowser`가 붙을 때 락을 잡는다. 다른 작업 폴더가 잡고 있으면 오류를 내고 멈춘다.
  - 그때는 다른 브라우저(Chrome ↔ `--firefox`)를 쓰거나 그 세션이 끝나기를 기다린다.
  - 끝난 것을 확인했을 때만 `AHA_LOCK_STEAL=1`로 가져온다.
- 잡은 작업 폴더의 테스트 서버가 떠 있거나 30분 안에 썼으면 살아 있는 락으로 본다. 둘 다 아니면 버려진 락으로 보고 가져간다.
- 락은 `pnpm dev:test:stop`(이 작업 폴더의 락 모두)이나 `pnpm browser:stop`(닫은 브라우저)으로 풀린다.
- 설치 기록은 스크립트마다 남는다(`browser:install`). 락을 잡았을 때, 이 작업 폴더의 테스트 서버가 띄우는 스크립트 중 다른 작업 폴더(워크트리)가 설치한 것이 있으면 알린다. 그러면 `browser:install`로 다시 설치한다.

## 스크립트 지연·없음 모킹

- 테스트에서 스크립트가 늦게 뜨거나 없는 것을 모킹할 때는 디버그 빌드의 `platform/debug-gate.js`를 쓴다.
  - `debugGate(id)`가 사이트 localStorage의 `arca-command:debug-start:<id>`를 읽는다. 값은 `'off'` 또는 ms다.
  - 테스트가 끝나면 그 값을 지운다.
