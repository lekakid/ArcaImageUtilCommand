# 이미지 유틸 커맨드 (ImageUtilCommand)

아카라이브(`https://arca.live/b/*`) 글쓰기에서 이미지를 다루는 `/` 명령어 유저스크립트다(옛 아카에센셜).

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

저장소 루트가 유저스크립트 패키지 하나다. 구현 규칙은 [AGENT.md](AGENT.md)에 있다.

| 경로 | 역할 |
| --- | --- |
| `src/` | 유저스크립트: 진입점(`main.js`), 아카커맨드 클라이언트(`client.js`), 기능(`features/`), 설정 값(`settings/`). 헤더는 `userscript.meta.js`, 빌드 설정은 `vite.config.js` |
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

개발 서버(`pnpm dev`)로 고친 코드를 바로 보려면, Tampermonkey에서 `http://localhost:3220/__vite-plugin-monkey.install.user.js`를 열어 설치한다. 이후에는 코드를 고치면 새로 고침 없이 반영된다. 아카커맨드도 개발 서버로 쓰려면 아카커맨드 저장소에서 `pnpm dev`를 띄우고 `http://localhost:3200/__vite-plugin-monkey.install.user.js`를 연다(배포본 아카커맨드를 써도 된다).

개발 서버로 설치한 것과 배포본은 헤더 이름이 같아 서로 덮어쓴다. 배포본으로 돌아가려면 설치 주소를 다시 연다.

## 배포

`package.json`의 버전을 올려 `main`에 올리면 GitHub Actions가 빌드해 Release `v<버전>`을 만든다(`ImageUtilCommand.user.js`·`ImageUtilCommand.meta.js`·`LICENSE`). 그 버전의 Release가 이미 있으면 아무것도 하지 않는다.

## 브라우저 테스트

Tampermonkey를 설치해 둔 전용 프로필의 Chrome·Firefox로 실제 아카라이브 페이지에서 확인한다. 프로필은 저장소 밖 `~/.browser-test-profiles/arcaholoassistant/`에 있고, 아카커맨드 저장소와 함께 쓴다. 테스트하는 채널은 도구가 아카라이브 메인 페이지에서 가장 처음 보이는 채널로 정한다.

이 스크립트는 아카커맨드가 있어야 하므로 아카커맨드 저장소(ArcaCommandCore)를 옆 폴더에 받아 `pnpm install`해 두고, 커밋하지 않는 `tools/siblings.local.json`에 적는다. 적은 것을 `dev:test`가 함께 띄운다.

```json
{ "arca-command": { "dir": "../ArcaCommandCore/packages/arca-command-core", "name": "아카커맨드", "log": "[ArcaCommand]" } }
```

```bash
pnpm dev:test                    # 테스트용 개발 서버 (3201부터 빈 포트, 백그라운드로 띄워 둔다)
pnpm browser:chrome start        # 테스트 Chrome 띄우기 (Firefox는 browser:firefox)
pnpm browser:install             # 테스트 서버의 스크립트를 Tampermonkey에 설치 (--firefox, --only=<id>)
pnpm browser:check               # 채널을 열어 스크립트 로그·오류 출력
pnpm browser:test                # 이미지 유틸 커맨드의 기능을 테스트 (basic | scenarios)
pnpm browser:stop                # 테스트 브라우저 닫기
```

테스트 중에는 사이트에 글·댓글·추천 등을 남기는 요청이 막힌다. 테스트 규칙은 [AGENT.md](AGENT.md)의 "브라우저 테스트"를 본다.

## 라이선스

MIT
