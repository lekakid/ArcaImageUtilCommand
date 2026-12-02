# 명령어 구성과 클라이언트 연결

명령어를 새로 만들거나, 명령어 파일·공통 설정·`client.js`·`main.js`를 고칠 때 읽는다. 명령어 정의(`CommandDef`) 하나하나의 필드는 `docs/command-spec.md`, 타입 정의의 원본은 `node_modules/arca-command-client/src/index.js`의 JSDoc이다.

## 구성

이 스크립트는 **명령어 하나 = `src/commands/<이름>.js` 파일 하나**로 이루어진다. 설정 화면은 아카커맨드가 그리고, 값(켜기/끄기·세부 설정·공통 설정)은 `arca-command-client`가 이 스크립트의 GM 저장소에 저장한다. 스크립트에는 설정 탭·설정 값 코드를 두지 않는다.

- 명령어 파일은 등록 함수 하나를 `export default`한다. 이름은 `<이름>Command`, 파일 이름에는 `-command`를 붙이지 않는다.

  ```js
  /** @param {AbortSignal} signal */
  export default function cutCommand(signal) {
    client.registerCommand(
      {
        name: 'cut',                 // 명령어 이름. 설정 값의 저장 키이기도 하다(바꾸면 사용자가 바꾼 값을 잃는다)
        title: '이미지 자르기',       // 설정 화면에 보일 이름
        description: '…',            // 입력 필드 명령어 목록과 설정 화면에 함께 보이는 한 줄 설명
        places: ['body'],
        defaultEnabled: true,        // 기본 true
        options: [                   // 세부 설정 (없으면 생략). type은 'toggle'(boolean) 또는 'select'(choices 중 하나)
          { key: 'domain', label: '링크 주소', description: '…', type: 'select', default: 'x.com',
            choices: [{ value: 'x.com', label: 'x.com' }, { value: 'twitter.com', label: 'twitter.com' }] },
        ],
        actions: [                   // 설정 화면의 동작 버튼 (없으면 생략). run이 돌려준 글자를 안내에 보이고, 던지면 실패로 보인다
          { key: 'refresh', label: '…', description: '…', busyText: '…', async run() { return '끝난 뒤 안내'; } },
        ],
        suggest({ args, options }) {}, // 세부 설정 값은 콜백이 불릴 때마다 options(enter·pick은 ctx.options)로 받는다
        // …
      },
      signal,
    );
  }
  ```

- 명령어 파일이 커지면 나눈 파일을 `src/commands/<이름>/`에 둔다.
- `main.js`는 메뉴(`setupClientMenu`)·안내 배너(`setupClientNotice`)를 건 뒤 `COMMANDS` 배열의 등록 함수를 차례로 부르기만 한다. 한 명령어의 등록 오류가 다른 명령어 등록을 막지 않는다. **설정 화면 목록은 등록한 순서**다.
- 한 클라이언트가 같은 `name`을 두 번 등록하면 던진다. 명령어 파일 하나가 명령어를 둘 이상 등록하지 않는다.

## 이름과 설명

- `title`은 설정 화면 목록·상세의 이름이다. 화면에 보일 우리말 이름으로 쓰고, **명령어(`/cut`)와 괄호는 넣지 않는다.** 상세 제목 옆에 `/<name>`이 따로 보이고, 목록은 끝의 괄호를 떼고 보이기 때문이다. 입력 필드 목록·팔레트에는 쓰이지 않는다.
- `description`은 입력 필드 명령어 목록에도 보이므로 한 줄로 짧게 쓴다. 자세한 쓰는 법은 `usage`·`FEATURE.md`가 맡는다.
- `name`은 바꾸지 않는다. 저장 키라서 바꾸면 사용자가 바꾼 값을 잃는다(없어진 명령어의 값은 지우지 않는다).

## 켜기/끄기와 세부 설정

- 꺼진 명령어도 등록한 채로 둔다. 아카커맨드가 목록·팔레트에서 뺀다. 스크립트가 켜짐을 보고 등록을 거두지 않는다.
- 세부 설정 값이 바뀌어도 명령어를 다시 등록하거나 다시 시작하지 않는다. 콜백이 불릴 때 받은 `options`를 그때그때 쓴다.
- **명령어로 켜 두는 기능**(`/cut 3`처럼 명령어가 끝난 뒤에도 계속 도는 것)은 명령어를 끄면 함께 끈다. 꺼진 명령어는 목록에서 빠져 사용자가 기능을 끌 길이 없어지기 때문이다.
  - `registerCommand`가 돌려준 핸들의 `onEnabled(fn, signal)`로 설정 화면에서 바뀐 것(명령어별·모두 기본값으로 포함)을 받아, 꺼지면 기능을 멈춘다.
  - 기능 상태를 저장해 다음 페이지에서 되살린다면, 되살리기 전에 핸들의 `enabled`를 본다.
  - 다시 켤 때 기능을 되살리지는 않는다.
- 다른 탭에서 바꾼 값은 따라가지 않는다(클라이언트가 알리지 않는다).

## 페이지와 정리

- 명령어는 **페이지와 상관없이 등록한다.** 설정 화면 목록에는 등록된 명령어만 보이므로, 페이지에 따라 등록을 막으면 다른 페이지에서 연 설정 화면에서 사라진다. 보일 곳은 `places`로 정한다.
- 명령어가 페이지에 붙이는 것(이벤트 가로채기·배지 등)만 `await client.ready`(또는 `client.ready.then`) 뒤 `client.page.type`으로 가린다. `client.page`·`client.hostAttribute`는 이어진 뒤에 정해진다.
  - 페이지 종류(`client.js`의 `PAGE`, 판별은 아카커맨드가 한다): `list`(글 목록), `article`(글 보기), `write`(글쓰기), `edit`(글 수정), `other`(그 밖). 주소 형태로만 판별한다.
- 등록 함수가 받은 `signal`이 abort되면(HMR) 명령어가 붙인 것을 흔적 없이 정리한다(`AGENTS.md`의 정리 규칙).

## 공통 설정

- 여러 명령어가 함께 쓰는 데이터·도구는 **공통 모듈** `src/common/<id>/`에 둔다. 명령어는 그 모듈의 `api.js`를 가져다 쓴다.
- 모듈에 설정이 필요하면 `index.js`가 공통 설정 섹션(`CommonSection`: `{ id, title?, description?, options?, actions? }`)을 `export default`하고, `client.js`가 `createClient`의 `common` 배열로 넘긴다. 설정 화면 명령어 목록 맨 위 `공통 설정`에 모여 보이고 켜기/끄기는 없다.
- 값은 `client.common(id).get()`(지금 값, 바꾸지 않았으면 기본값)으로 읽고, 설정 화면에서 바뀐 것은 `client.common(id).onChange(fn, signal)`로 받는다. 저장 키는 `common:<id>`다.
- 설정 화면은 `options` 스펙만 보고 그린다. 지금 받는 입력은 `toggle`·`select`뿐이다. 새 종류의 입력(숫자 등)이 필요하면 아카커맨드 쪽이 먼저 받아야 하므로 사용자에게 알린다.

## 클라이언트 프로토콜 (`arca-command-client`)

자세한 스펙은 `node_modules/arca-command-client/README.md`와 `src/index.js`의 JSDoc에 있다.

- `arca-command-client`는 npm 패키지로 받는다(`package.json`의 `dependencies`). 새 버전이 나오면 `pnpm add arca-command-client@^<버전>`으로 올린다.
  - 갓 나온 버전은 pnpm의 최소 배포 기간에 막히므로 `pnpm-workspace.yaml`의 `minimumReleaseAgeExclude`를 그 버전으로 바꾼다.
  - 프로토콜 버전(`PROTOCOL`)이 바뀌는 버전이면 아카커맨드도 같은 프로토콜 버전이어야 연결된다. 메시지 모양이 바뀌어도 하위 호환을 챙기지 않을 때가 있으니 릴리스 내용을 읽는다.
- `client.js`가 `createClient(info, { gate, storage, common, placeLabels })`로 클라이언트를 만든다.
  - `storage: { get: GM_getValue, set: GM_setValue }`: 설정 값을 이 스크립트의 GM 저장소에 둔다. 기본값과 다른 것만 저장한다.
  - `placeLabels`: 쓸 수 있는 곳(`body`·`comment`·`palette`)의 아카라이브 화면 이름과 풀이.
- 메시지는 window의 CustomEvent에 **JSON 문자열만** 싣는다. 그래서 명령어의 후보·`value`·결과는 JSON으로 옮길 수 있는 값만 쓴다.
- 아카커맨드가 나중에 더한 호스트 서비스는 옛 아카커맨드에 없을 수 있다. 없는 기능은 클라이언트가 보내지 않으므로(`call`은 거절, `fire`는 버림), 꼭 필요하면 `client.supports(이름)`로 미리 보고 다르게 동작한다.
- Tampermonkey 메뉴는 직접 달지 않고 `setupClientMenu(client, { register: GM_registerMenuCommand, unregister: GM_unregisterMenuCommand, signal })`를 쓴다. 이어지면 `설정`이 이 스크립트(`client.openSettings()`)를 연다.
- 아카커맨드가 없거나 프로토콜 버전이 맞지 않을 때의 화면 안내는 `setupClientNotice(client, { never, signal })`로 띄운다(`never`: 다시 보지 않기 값을 이 스크립트의 GM 저장소에). 배너는 페이지에 하나다. 아카커맨드가 없으면 스크립트 이름 없는 설치 카드, 버전이 맞지 않으면 스크립트별 목록 카드로 보인다.
- 다른 스크립트와 기능을 주고받을 때는 라이브러리를 쓴다. 이벤트를 직접 주고받지 않는다. 메시지는 늘 아카커맨드를 거치고, 뜨는 순서·사라짐·버전 비교·안내는 아카커맨드와 `arca-command-client`가 맡는다.
  - 제공은 `client.provide({ name: 'image-util-command/<서비스>', version, methods }, signal)`로 한다. 설정 항목 없이 provide만 하면 설정 화면의 라이브러리 보기에 보인다. 이름 앞부분은 이 스크립트의 id여야 한다. 받은 인자와 `this.from`은 믿지 말고 모양을 확인해 쓴다.
  - 쓰는 쪽은 `client.use(name)`로 받는다. 꼭 필요한 라이브러리는 `createClient`의 `info.requires`에 적는다. 그러면 없거나 버전이 맞지 않을 때 아카커맨드가 알린다.
  - 인자와 결과는 JSON으로 옮길 수 있는 값만 쓴다. 버전은 caret 규칙으로 맞춘다.
