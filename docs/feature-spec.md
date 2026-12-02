# 기능 스펙과 클라이언트 연결

기능을 새로 만들거나, 기능 정의·설정·`client.js`·`main.js`를 고칠 때 읽는다. 타입 정의의 원본은 `src/features/index.js`의 JSDoc이다.

## 기능 정의

각 기능의 `index.js`는 아래 객체 하나를 `export default`로 내보낸다.

```js
export default {
  id: 'example',        // 폴더 이름과 같게. 저장 키로도 쓴다
  name: '예시 기능',     // 설정 화면에 보일 이름
  description: '…',     // 설정 화면 오른쪽에 보일 한두 문장 설명
  pages: ['article'],   // 실행할 페이지 종류 (client.js의 PAGE 값)
  places: ['body', 'comment'], // 명령어 기능만: 쓸 수 있는 곳 (body 게시물 작성, comment 댓글 작성, palette 명령어 입력). 설정 화면에 적용 화면 대신 ✓/✕로 보인다
  defaultEnabled: true,
  requires: ['members'], // 가져다 쓰는 의존 모듈 (없으면 생략). 그 기능의 api.js만 import할 수 있다
  options: [            // 세부 설정 (없으면 생략). type은 'toggle'(boolean) 또는 'select'(choices 중 하나)
    { key: 'domain', label: '링크 주소', description: '…', type: 'select', default: 'x.com',
      choices: [{ value: 'x.com', label: 'x.com' }, { value: 'twitter.com', label: 'twitter.com' }] },
  ],
  actions: [           // 설정 화면의 동작 버튼 (없으면 생략). 값을 저장하지 않는다. run이 돌려준 문자열을 안내에 보인다
    { key: 'refresh', label: '…', description: '…', busyText: '…', async run() { return '끝난 뒤 안내'; } },
  ],
  run(ctx) {},          // ctx.page = client.page { type, channel, articleId } (아카커맨드가 판별), ctx.signal = 정리 신호, ctx.options = 세부 설정 값
};
```

- 페이지 종류(`client.js`의 `PAGE`, 판별은 아카커맨드가 한다): `list`(글 목록), `article`(글 보기), `write`(글쓰기), `edit`(글 수정), `other`(그 밖). 주소 형태로만 판별한다.

## 실행과 다시 실행

- `main.js`는 `settings/store.js`의 `isFeatureEnabled`로 켜진 기능 중 `requires`의 기능도 모두 켜진 것만 목록 순서대로 하나씩 실행한다. 한 기능에서 오류가 나도 다음 기능은 계속 실행한다.
- 설정이 바뀌면 새로 고침 없이 그 기능만 다시 다룬다(다른 탭에도 반영).
  - 끄면 그 기능의 `ctx.signal`만 abort한다.
  - 켜면 `run()`을 다시 호출한다.
  - 세부 설정을 바꾸면 abort 뒤 새 값으로 `run()`을 다시 호출한다.

## 의존 모듈

- **의존 모듈**(`library: true`, 예: `members`)은 여러 기능이 함께 쓰는 데이터·도구를 `api.js`로 준다.
- 스스로 켜고 끄지 않아 늘 켜진 것으로 본다(`isFeatureEnabled`가 참).
- 설정 화면에서는 왼쪽 목록의 `의존 모듈` 그룹에 `사용` 스위치 없이 보인다. 상세에는 설명·`actions`·세부 설정만 둔다(그 모듈을 쓰는 명령어 목록은 보이지 않는다). 명령어 상세에는 `requires`로 `쓰는 모듈` 칩을 보인다.
- 할 일이 없으면 `run`을 두지 않는다. `features/index.js` 목록에서는 쓰는 기능 뒤에 둔다.

## 설정 화면

- 설정 화면은 아카커맨드가 그리고, `options` 스펙만 보고 그린다. 지금 받는 입력은 `toggle`·`select`뿐이다. 새 종류의 입력(숫자 등)이 필요하면 아카커맨드 쪽이 먼저 받아야 하므로 사용자에게 알리고, 그 뒤 `settings/store.js`의 `isValid`를 맞춘다.
- 설정 화면은 값을 직접 저장하지 않는다. 엔진을 쓰는 스크립트마다 GM 저장소가 따로라서, 화면은 스크립트가 등록한 함수로만 값을 읽고 바꾼다(`client.registerSettings`의 함수를 아카커맨드가 메시지로 호출한다).
  - 그래서 기능 목록(`SettingsItem`)에는 함수를 넣지 않는다. 동작은 `runAction(기능 id, 동작 key)`로 호출한다.
  - 아카라이브에 대한 것(페이지 이름, 쓸 수 있는 곳 이름)은 `settings/index.js`가 문자열로 만들어 넘긴다.
  - 값이 화면 밖(다른 탭)에서 바뀌면 `registerSettings`가 돌려준 `changed()`를 호출한다.

## 클라이언트 프로토콜 (`arca-command-client`)

자세한 스펙은 `node_modules/arca-command-client/README.md`와 `src/index.js`의 JSDoc에 있다.

- `arca-command-client`는 npm 패키지로 받는다(`package.json`의 `dependencies`). 새 버전이 나오면 `pnpm up arca-command-client`로 올린다. 프로토콜 버전(`PROTOCOL`)이 바뀌는 버전(0.x 동안은 minor)이면 아카커맨드도 같은 프로토콜 버전이어야 연결된다.
- 메시지는 window의 CustomEvent에 **JSON 문자열만** 싣는다. 그래서 명령어의 후보·`value`·결과는 JSON으로 옮길 수 있는 값만 쓴다.
- 아카커맨드가 나중에 더한 호스트 서비스는 옛 아카커맨드에 없을 수 있다. 없는 기능은 클라이언트가 보내지 않으므로(`call`은 거절, `fire`는 버림), 꼭 필요하면 `client.supports(이름)`로 미리 보고 다르게 동작한다.
- Tampermonkey 메뉴는 직접 달지 않고 `setupClientMenu(client, { register: GM_registerMenuCommand, unregister: GM_unregisterMenuCommand, signal })`를 쓴다.
- 아카커맨드가 없거나 프로토콜 버전이 맞지 않을 때의 화면 안내는 `setupClientNotice(client, { never, signal })`로 띄운다(`never`: 다시 보지 않기 값을 이 스크립트의 GM 저장소에). [설치하기]는 기본 주소(`ARCA_COMMAND_INSTALL_URL`, 아카커맨드 최신 Release)를 연다.
- 다른 스크립트와 기능을 주고받을 때는 라이브러리(`arca-command-client` 0.2.0부터)를 쓴다. 이벤트를 직접 주고받지 않는다. 메시지는 늘 아카커맨드를 거치고, 뜨는 순서·사라짐·버전 비교·안내는 아카커맨드와 `arca-command-client`가 맡는다.
  - 제공은 `client.provide({ name: 'image-util-command/<서비스>', version, methods }, signal)`로 한다. 이름 앞부분은 이 스크립트의 id여야 한다. 받은 인자와 `this.from`은 믿지 말고 모양을 확인해 쓴다.
  - 쓰는 쪽은 `client.use(name)`로 받는다. 꼭 필요한 라이브러리는 `createClient`의 `info.requires`에 적는다. 그러면 없거나 버전이 맞지 않을 때 아카커맨드가 알린다.
  - 인자와 결과는 JSON으로 옮길 수 있는 값만 쓴다. 버전은 caret 규칙으로 맞춘다.
  - 라이브러리를 모르는 옛 아카커맨드에서는 `client.supports('provide')`가 거짓이다.
