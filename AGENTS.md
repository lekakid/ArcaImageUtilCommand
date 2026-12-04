# AGENTS.md

이 저장소(`lekakid/ArcaImageUtilCommand`)에는 아카라이브(`https://arca.live/b/*`)의 이미지 명령어 유저스크립트 **이미지 유틸 커맨드**가 있다.
명령어 엔진 **아카커맨드**는 별도로 설치되는 유저스크립트이고, 이 스크립트와는 npm 패키지 `arca-command-client`의 메시지로만 연결된다.
이 파일은 매 작업에 지킬 규칙만 둔다. 특정 영역의 상세는 `docs/`에 있다.

## 문서 구성

| 파일 | 역할 |
| --- | --- |
| `AGENTS.md` | 구현 규칙·작업 방식의 **원본**. 규칙을 고칠 때는 이 파일이나 `docs/`를 고친다. |
| `CLAUDE.md` | `AGENTS.md`를 가리키는 **심볼릭 링크**. 내용을 직접 쓰지 않는다. |
| `FEATURE.md` | 구현이 끝난 명령어의 목록과 동작 요약. |
| `README.md` | 사람을 위한 프로젝트 소개·설치·빌드 요약. |

**아래 작업을 할 때는 그 문서를 먼저 읽는다.**

| 작업 | 문서 |
| --- | --- |
| 명령어 추가·명령어 파일 구성·설정(켜기/끄기·세부·공통)·`client.js`·`main.js` 수정 | `docs/feature-spec.md` |
| 명령어 등록·수정 (`registerCommand`, 후보, 플래그) | `docs/command-spec.md` |
| 사이트 위에 띄우는 화면(피커·대화상자·배지 등) | `docs/ui-guidelines.md` |
| 테스트 스크립트 작성, 테스트 도구·서버·락 | `docs/browser-testing.md` |
| 빌드 설정·헤더·배포 워크플로 | `docs/build-release.md` |
| 사용자에게 브랜치 보여 주기, 머지 충돌 | `docs/worktree-review.md` |

- 링크가 깨졌거나 일반 파일로 바뀌었다면 Git Bash에서 다시 만든다. `MSYS=winsymlinks:nativestrict`가 없으면 링크 대신 복사본이 생긴다:

  ```bash
  rm -f CLAUDE.md && MSYS=winsymlinks:nativestrict ln -s AGENTS.md CLAUDE.md
  ```

- 이 저장소는 `core.symlinks true`·`core.longpaths true`를 켜 두었다. 새로 clone할 때는 `git clone -c core.symlinks=true -c core.longpaths=true`로 받는다.

## 작업 방식

- **기능 하나(추가·변경·수정)마다 `main`에서 브랜치를 만든다.** `main`에서 바로 작업하지 않는다.
- 끝난 브랜치는 **스쿼시 머지**(`git merge --squash`, PR이면 Squash and merge)로 `main`에 합치고 지운다.
- 반복해서 지켜야 할 결정이 생기면 이 파일(상세는 `docs/`)에 추가한다. 규칙 문서 변경은 기능 작업과 섞지 않고 따로 커밋한다.
  - 이유는 빼면 같은 실수를 되풀이하거나 새 경우를 판단할 수 없을 때만 쓴다.
  - 이 파일은 15KB 이하로 유지한다. 특정 영역에서만 필요한 상세는 `docs/`에 둔다.
- **버전**(`package.json`)은 기능 브랜치에서 올리지 않는다. 머지 뒤 `main`에서 따로 올린다. 버전이 올라간 `main`이 올라가면 바로 배포된다.
  - 사용자가 먼저 말하기 전까지 버전을 올리자고 권하거나 묻지 않는다(머지 뒤 마무리 질문에도 넣지 않는다).
- 사용자의 `pnpm dev` 서버 포트(`tools/scripts.mjs`의 `USER_PORTS`)는 끄거나 테스트에 쓰지 않는다.
- `git push`는 사용자가 하라고 할 때만 한다.

### 작업 마무리

1. 명령어를 추가·변경·제거했으면 **같은 작업 안에서 `FEATURE.md`를 갱신**한다.
2. 커밋 전에 `git branch --show-current`와 `git status --short`를 **따로 한 번** 돌려 본다. 그 작업의 브랜치가 아니거나 내가 만들지 않은 변경이 있으면 커밋하지 말고 사용자에게 알린다. 머지나 `git checkout <ref> -- <경로>`도 마찬가지다.
   - 다른 세션이 같은 작업 폴더의 브랜치를 바꿔 놓을 수 있다. 확인 명령을 커밋과 `&&`로 이으면 출력이 이상해도 멈추지 않는다.
3. 커밋한다.
4. 에이전트가 띄운 테스트 서버를 `pnpm dev:test:stop`으로 내린다.
5. 테스트 브라우저는 사용자가 거들어야 하는 경우가 아니면 `pnpm browser:stop`으로 닫는다.

## 프로젝트 구조

저장소 루트가 유저스크립트 패키지 하나다. 테스트·배포 도구는 `tools/`에 있다.

```
src/
├─ main.js        # 진입점: 메뉴·안내 배너 → 명령어를 차례로 등록(COMMANDS)
├─ client.js      # 아카커맨드 클라이언트(createClient: storage·common)와 PAGE
├─ commands/
│  ├─ <이름>.js   # 명령어 하나: 등록 함수(<이름>Command(signal))를 export default
│  └─ <이름>/     # 그 명령어에서 나눈 파일(style.css 등)
├─ common/<id>/   # 공통 모듈: api.js(데이터·함수), 설정이 있으면 index.js(공통 설정 섹션)
└─ platform/      # log·storage·debug-gate (유저스크립트·브라우저 기반)
```

- **명령어 하나 = `src/commands/<이름>.js` 하나.** 파일 이름은 명령어 이름이고 `-command`를 붙이지 않는다. 여러 명령어가 함께 쓰는 코드는 무엇에 대한 코드인지에 따라 둔다.
  - 유저스크립트·브라우저 기반이면 `platform/`.
  - 특정 정보를 다루는 데이터·화면·도구는 그것을 맡는 **공통 모듈**(`common/<id>/`)에 둔다. 명령어는 그 모듈의 `api.js`로만 쓴다.
- 설정 값(켜기/끄기·세부 설정·공통 설정)은 `arca-command-client`가 저장한다(명령어는 `name`, 공통 설정은 `common:<id>` 키). 스크립트에 설정 탭·설정 값 코드를 두지 않는다.
- 아카커맨드와는 **`arca-command-client`의 메시지로만** 이야기한다. bare import는 `$`(GM API)와 `arca-command-client`뿐이다.
- 아카라이브 지식(선택자·에디터 등)은 이 저장소에 두지 않는다. `client`가 주는 것만 쓰고, 필요한 것이 없으면 기능에 넣지 말고 사용자에게 알린다. 옛 아카커맨드에 없을 수 있는 기능은 `client.supports(이름)`로 가린다.
- 공용 패키지(`shared`)는 두지 않는다.
- 이름: 화면 `이미지 유틸 커맨드`, 클라이언트 id `image-util-command`, 로그 접두어 `[ImageUtilCommand]`, 빌드 파일 `ImageUtilCommand.user.js`, 패키지 `arca-image-util-command`, 헤더 `@name ArcaImageUtilCommand`·`@namespace LeKAKiD`. 옛 이름은 문서·코드에 남기지 않는다.
- 설명은 `package.json`의 `description`과 `userscript.meta.js`의 `@description`에 같은 글(`아카라이브 커맨드에서 이미지 관련 명령어 구현 스크립트`)로 두고 함께 고친다(디버그 빌드 헤더에만 ` (디버그 빌드)`).

### 폴더 사이 import 방향

```
arca-command-client ← common/<id>/index.js(설정 섹션) ← client ← common/<id>/api.js ← commands
platform ← (common·commands)
main은 client·commands를 쓴다
```

- 오른쪽은 왼쪽을 쓸 수 있고, 반대로는 쓰지 않는다. 공통 설정 섹션(`index.js`)은 `client.js`가 import하므로 `client`를 쓰지 않는다. 값은 `api.js`나 명령어에서 `client.common(id).get()`으로 읽는다.
- 페이지 종류(`client.page`, `PAGE`)·테마(`client.isDark()`)·호스트 속성(`client.hostAttribute`)·토스트·업로드·본문 넣기·실행 취소·명령어 등록은 모두 `client.js`의 `client`로 쓴다.
- 명령어 파일끼리는 import하지 않는다. 함께 쓰는 것은 `common/<id>/api.js`로 옮긴다.
- 새 파일은 **가져다 쓰는 것 중 가장 오른쪽 폴더와 같거나 더 오른쪽**에 둔다. 한 파일에 왼쪽·오른쪽에 둘 부분이 섞이면 나눈다.

### 명령어 필수 규칙

- 명령어 파일은 `export default function <이름>Command(signal)`에서 `client.registerCommand({ …명령어, title, defaultEnabled, options, actions }, signal)`로 **한 번** 등록한다(스펙은 `docs/feature-spec.md`·`docs/command-spec.md`).
- 명령어는 페이지와 상관없이 등록한다(설정 화면 목록에 늘 보이게). 페이지에 붙이는 것만 `client.ready` 뒤 `client.page.type`으로 가린다.
- `title`은 우리말 이름으로 쓰고 명령어·괄호를 넣지 않는다. `name`은 설정 값의 저장 키라서 바꾸지 않는다.
- 세부 설정은 저장소를 직접 읽지 않고 콜백의 `options`(`enter`·`pick`은 `ctx.options`)로만 받는다. 값이 바뀌어도 다시 등록하지 않는다.
- 명령어로 켜 두는 기능은 핸들의 `onEnabled`로 명령어가 꺼지면 함께 끈다(꺼진 명령어는 목록에서 빠져 끌 길이 없어진다).
- **명령어는 등록 함수가 받은 `signal`(AbortSignal)이 abort되면 흔적 없이 정리돼야 한다.**
  - 명령어 밖 요소(`window`·`document` 등)의 핸들러는 `addEventListener(type, fn, { signal })`로 붙인다(capture면 `{ capture: true, signal }`).
  - 페이지에 붙인 요소, `setInterval`, `MutationObserver`는 `signal.addEventListener('abort', …, { once: true })`에서 지우거나 멈춘다.
  - 비동기 콜백은 처음에 `if (signal.aborted) return;`으로 막는다.
  - 명령어가 만든 요소 안에만 붙인 핸들러는 signal이 없어도 된다.
- 후보·`value`·결과는 **JSON으로 옮길 수 있는 값**만 쓰고, 명령어가 입력 필드의 키를 직접 받지 않는다.
- 새 명령어 추가 순서: ① `src/commands/<이름>.js`(필요하면 `src/commands/<이름>/`) ② `src/main.js`의 `COMMANDS`에 import와 배열 항목 ③ `FEATURE.md` 항목 ④ `tools/browser/command-check.mjs`에 테스트.
- 공용 코드는 필요할 때 만든다. 빈 파일을 미리 두지 않고, 두 명령어 이상에서 같은 코드가 필요해지면 옮긴다.

## 빌드·코드 필수 규칙

- 패키지 관리자는 **pnpm**이다. `npm install`은 쓰지 않는다. 스크립트는 `pnpm <스크립트> [인자]`(`--` 없이), 실행 파일은 `npx` 대신 `pnpm exec`로 실행한다.
- 헤더 메타데이터는 `userscript.meta.js`만 고친다. `@grant`는 직접 나열하지 않는다(`autoGrant`).
- `GM_*`는 전역으로 쓰지 않고 `import { GM_getValue } from '$';`로 가져온다. 명령어가 따로 값을 저장할 때는 `platform/storage.js`의 `createStore('<명령어 이름>')`를 쓴다(키는 `<명령어 이름>:<키>`. 설정 값은 클라이언트가 `<명령어 이름>`·`common:<id>` 키로 저장하므로 겹치지 않는다).
- 사이트 위에 띄우는 UI는 Shadow DOM 안에 만든다. 스타일은 `import css from './style.css?inline'`으로 받아 `<style>${THEME_CSS}${css}</style>`로 넣고, 색은 `--acc-*` 변수로만 쓴다. 호스트에 `client.hostAttribute`를 단다.
- 키를 받는 화면은 키 이벤트가 사이트로 새지 않게 window capture에서 `keydown`·`keyup`·`keypress`를 끊는다. 직접 만들지 않고 `arca-command-client`의 `stopKeyLeaks(host, onKeyDown)`을 쓴다(돌려준 함수로 닫을 때 푼다). 그러면 이벤트가 안쪽 요소까지 내려가지 않는다. 그래서 Shadow DOM 안 요소에 keydown 핸들러를 붙이지 않고, `onKeyDown`에서 `e.composedPath()[0]`로 대상을 가린다.
- 버전은 `package.json` 버전을 그대로 쓴다(빌드 시각 등을 붙이지 않는다).
- 빌드 대상은 `chrome117`·`firefox130`이다. 이보다 새로운 문법·API는 쓰지 않는다.
- 빌드 상수(`__BUILD_VERSION__`, `__DEBUG_BUILD__`)는 쓰는 파일 맨 위에 `/* global … */`로 쓰는 것만 선언한다.
- 콘솔 출력은 `console.*` 대신 `platform/log.js`를 쓴다. `log()`는 디버그 빌드에서만, `error()`는 배포 빌드에서도 출력된다.
- 로그 외의 디버그 전용 코드는 `if (__DEBUG_BUILD__) { ... }` 안에 둔다.
- 주석·사용자에게 보이는 문구는 한국어로 쓴다.

## 테스트

### 무엇을 돌리나

- 실제 페이지에 보이는 동작을 바꿨으면 브라우저에서 확인한다(절차는 `docs/browser-testing.md`).
  1. `pnpm dev:test`를 실행한다(서버를 창 없이 백그라운드로 띄우고 준비되면 바로 끝난다).
  2. 처음이거나 포트·헤더·버전이 바뀌었으면 `pnpm browser:install`.
  3. `pnpm browser:test`(또는 `browser:check`)를 돌린다.
- 명령어·연결 순서를 고쳤으면 `browser:test`를 Chrome과 `--firefox` 두 브라우저로 돌린다.
- 아카커맨드·`arca-command-client`가 이미 테스트하는 동작은 테스트에 넣지 않는다(`docs/browser-testing.md`).
- 문서·테스트 도구만 바꿨거나 페이지에서 확인할 수 없는 변경은 브라우저 테스트를 하지 않는다.
- 테스트 스크립트는 `withBrowser`로 붙고(`connect()` 직접 호출 금지), 탭은 `openPage`/`releasePage`로 다룬다. 일회성 확인 스크립트는 작업용 임시 폴더에 둔다.

### 사이트 보호

- 테스트 브라우저로 아카라이브에 글·댓글을 쓰거나 추천하는 등 **사이트에 남는 동작은 하지 않는다.** 읽기·화면 확인만 한다(`guardSiteWrites`가 GET·HEAD·OPTIONS가 아닌 요청을 막고 `[blocked:<방식>]`으로 출력한다).
- 글보기 테스트에서 **공지 글에 들어가지 않는다.** 글은 `articleLinkSelector(채널)`로 고른다.
- 테스트할 채널은 고정하지 않고 `findTestChannel(page)`로 찾는다.
- 댓글창에서 Enter를 누르는 테스트는 조심한다. 명령어 팔레트를 열 때는 `page.click('body')` 대신 `document.activeElement.blur()` 뒤에 키를 보낸다.

### 브라우저 닫기

- 테스트 스크립트는 브라우저를 닫지 않는다. 닫을지는 에이전트가 턴 끝에 정한다(Stop 훅 `tools/browser/turn-end.mjs`가 알린다).
- 사용자가 거들어야 하면(로그인·인증, 화면 보기·조작, 띄워 두라고 함) 그대로 두고 이유를 응답에 적는다. 그 밖에는 `pnpm browser:stop`으로 닫는다.
- 다른 작업 폴더가 락을 잡은 브라우저는 다루지 않는다.

## 여러 세션이 동시에 작업할 때

- **세션마다 git 워크트리 하나·기능 브랜치 하나**를 쓴다. 한 작업 폴더에서 두 세션이 브랜치를 바꾸거나 같은 파일을 고치지 않는다.
- 메인 작업 폴더는 `main`에 두고 브랜치를 바꾸지 않는다. 메인 작업 폴더가 detached HEAD이면 사용자가 검토 중이니 그대로 둔다.
- 새 워크트리에는 `node_modules`가 없으므로 먼저 `pnpm install`을 한다.
- 테스트 브라우저 락을 다른 작업 폴더가 잡고 있으면 다른 브라우저를 쓰거나 기다린다. 끝난 것을 확인했을 때만 `ACC_LOCK_STEAL=1`로 가져온다.
- 공용 코드(`platform/`·`common/`·`client.js` 등) 변경은 먼저 작은 브랜치로 `main`에 넣고, 다른 세션은 rebase해 받는다. 상세는 `docs/worktree-review.md`.
