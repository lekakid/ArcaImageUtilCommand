// 이미지 유틸 커맨드의 기능을 실제 페이지에서 테스트한다. 아카커맨드(tools/siblings.local.json에 적은 다른 저장소)와 함께 띄워 둔다.
//   node tools/browser/command-check.mjs [--firefox] [basic|scenarios|all]
//   basic: 명령어 팔레트(/settings, /cut은 없음)·설정 화면(명령어 목록·상세), 글쓰기 본문의 /cut(켜기·장수 바꾸기·끄기·범위 밖 장수, 배지),
//          설정에서 /cut 끄기(켜 둔 자르기도 꺼짐·입력 필드 목록에서 빠짐)·모두 기본값으로
//   scenarios: 아카커맨드 없음(설치 카드·닫기)·지연 로드, 이미지 유틸 커맨드가 지연 로드
// 테스트용 개발 서버(`pnpm dev:test`)의 스크립트를 설치(`browser:install`)해 두고 쓴다. 테스트 채널은 아카라이브 메인 페이지에서 처음 보이는 채널이다.
// scenarios는 디버그 빌드의 디버그 게이트(platform/debug-gate.js, localStorage `arca-command:debug-start:<id>`)로 뜨는 순서를 바꾼다.
// 사이트에 남는 동작은 하지 않는다 (글·댓글 등록 없음, 쓴 본문·댓글은 비운다. withBrowser가 쓰기 요청도 막는다).
// 브라우저는 닫지 않는다. 닫을지는 턴이 끝날 때 정한다.
import { articleLinkSelector, devPorts, findTestChannel, handleDialogs, ignoreBrokenPipe, openPage, pickBrowser, releasePage, scriptLogPrefix } from './profiles.mjs';

ignoreBrokenPipe();
const { mod, rest } = await pickBrowser();
const { withBrowser } = mod;
const what = rest[0] ?? 'all';

const ME = { id: 'image-util-command', name: '이미지 유틸 커맨드' };
const IDS = ['arca-command', ME.id];
/** /cut의 title (설정 목록에 보일 이름) */
const CUT = '이미지 자르기';

const served = Object.keys(devPorts());
const lacking = IDS.filter((id) => !served.includes(id));
if (lacking.length)
  throw new Error(
    `테스트 서버에 ${lacking.join(', ')}이(가) 없다. 아카커맨드는 tools/siblings.local.json에 적어야 함께 뜬다. \`pnpm dev:test\`를 다시 띄운 뒤 \`pnpm browser:install\``,
  );

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK ' : 'FAIL'} ${name}${extra ? ` — ${String(extra).slice(0, 300)}` : ''}`);
  if (!ok) fails++;
};
/** 테스트할 채널의 글 목록 주소 (withBrowser 안에서 정한다) */
let LIST = '';

/** 섀도 호스트의 shadow 글자 */
const hostText = (page, name) =>
  page.evaluate((n) => {
    const h = [...document.querySelectorAll(`[data-arca-command="${n}"]`)].find((x) => x.shadowRoot);
    if (!h?.shadowRoot) return null;
    return [...h.shadowRoot.childNodes].filter((c) => c.nodeName !== 'STYLE').map((c) => c.textContent).join(' ').replace(/\s+/g, ' ').trim();
  }, name);
/** 섀도 호스트의 보이는 목록 항목 */
const options = (page, name) =>
  page.evaluate((n) => {
    const h = [...document.querySelectorAll(`[data-arca-command="${n}"]`)].find((x) => x.shadowRoot);
    if (!h) return null;
    const panel = h.shadowRoot.querySelector('[role="dialog"], .palette, .picker');
    if (panel && panel.hidden) return [];
    return [...h.shadowRoot.querySelectorAll('[role="option"]')].map((o) => o.textContent.replace(/\s+/g, ' ').trim());
  }, name);
/** 입력 필드 피커(command-list)의 모양: 열렸는지·목록/그리드·항목·이미지(canvas) 수 */
const picker = (page) =>
  page.evaluate(() => {
    const h = document.querySelector('[data-arca-command="command-list"]');
    const p = h?.shadowRoot?.querySelector('.picker');
    if (!p || p.hidden) return { open: false, layout: null, items: [], canvases: 0 };
    return {
      open: true,
      layout: p.dataset.layout,
      items: [...p.querySelectorAll('[role="option"]')].map((o) => o.textContent.replace(/\s+/g, ' ').trim()),
      canvases: p.querySelectorAll('canvas').length,
    };
  });

/** 명령어 팔레트를 열어 명령어 이름 목록 */
async function paletteNames(page) {
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('/');
  await sleep(700);
  const names = (await options(page, 'command-palette')) ?? [];
  await page.keyboard.press('Escape');
  await sleep(300);
  return names.map((n) => (n.match(/^\/[a-z]+/) ?? [n])[0]);
}

/** 열린 설정 화면을 읽는다: 스크립트 탭, 명령어 목록의 이름·켜짐 상태, 상세 글자, `모두 기본값으로`를 누를 수 있는지 */
const readSettings = (page) =>
  page.evaluate(() => {
    const h = document.querySelector('[data-arca-command="settings-panel"]');
    if (!h?.shadowRoot || h.shadowRoot.querySelector('.dialog')?.closest('[hidden]')) return null;
    const root = h.shadowRoot;
    const resetAll = /** @type {HTMLButtonElement | null} */ (root.querySelector('.reset-all'));
    return {
      tabs: [...root.querySelectorAll('[data-script]')].map((t) => t.textContent.replace(/\s+/g, ' ').trim().replace(/v[\d.]+⚠?$/, '') + (t.getAttribute('aria-selected') === 'true' ? '*' : '')),
      names: [...root.querySelectorAll('.nav .tab .tab-name')].map((t) => t.textContent ?? ''),
      states: [...root.querySelectorAll('.nav .tab')].map((t) => t.querySelector('.state')?.textContent ?? ''),
      detail: root.querySelector('.detail')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      resetAll: !!resetAll && !resetAll.hidden && !resetAll.disabled,
    };
  });
/** 설정 화면을 열고(openSettings 메시지, 그 스크립트) 읽는다. 닫지 않는다 */
async function openSettings(page, id) {
  await page.evaluate((sid) => window.dispatchEvent(new CustomEvent('arca-command:host', { detail: JSON.stringify({ t: 'openSettings', id: sid, c: 'test#1' }) })), id);
  await sleep(700);
  return readSettings(page);
}
/** 열린 설정 화면에서 누르고 다시 읽는다 @param {string} selector */
async function clickSettings(page, selector) {
  await page.evaluate((sel) => /** @type {HTMLElement | null} */ (document.querySelector('[data-arca-command="settings-panel"]')?.shadowRoot?.querySelector(sel))?.click(), selector);
  await sleep(500);
  return readSettings(page);
}
/** 열린 설정 화면의 목록에서 이름이 name인 항목을 고르고 다시 읽는다 */
async function pickSettingsItem(page, name) {
  await page.evaluate((n) => {
    const root = document.querySelector('[data-arca-command="settings-panel"]')?.shadowRoot;
    const tab = [...(root?.querySelectorAll('.nav .tab') ?? [])].find((t) => t.querySelector('.tab-name')?.textContent === n);
    /** @type {HTMLElement | undefined} */ (tab)?.click();
  }, name);
  await sleep(500);
  return readSettings(page);
}
async function closeSettings(page) {
  await page.keyboard.press('Escape');
  await sleep(300);
}
/** 설정 화면을 열어 읽고 닫는다 */
async function settingsTabs(page, id) {
  const r = await openSettings(page, id);
  await closeSettings(page);
  return r;
}
/** 설정 화면에서 이 스크립트의 명령어(목록 이름)를 켜거나 끄고 닫는다. 바뀐 뒤 목록의 상태(켜짐·꺼짐)를 돌려준다 */
async function setCommandEnabled(page, name, on) {
  await openSettings(page, ME.id);
  await pickSettingsItem(page, name);
  await page.evaluate((want) => {
    const box = /** @type {HTMLInputElement | null} */ (document.querySelector('[data-arca-command="settings-panel"]')?.shadowRoot?.querySelector('input[data-role="enabled"]'));
    if (box && box.checked !== want) box.click();
  }, on);
  await sleep(500);
  const r = await readSettings(page);
  await closeSettings(page);
  return r?.states[r.names.indexOf(name)] ?? '';
}

/** 스크립트 로그를 모은다 */
function collectLogs(page) {
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (scriptLogPrefix(t)) logs.push(t);
  });
  return logs;
}

/** 디버그 게이트 (platform/debug-gate.js) */
async function setGates(page, gates) {
  await page.evaluate(
    (g, ids) => {
      for (const id of ids) {
        const v = g[id];
        if (v == null) localStorage.removeItem(`arca-command:debug-start:${id}`);
        else localStorage.setItem(`arca-command:debug-start:${id}`, String(v));
      }
    },
    gates,
    IDS,
  );
}

/** 본문을 비우고 첫 줄에 커서를 둔다 (임시 저장에서 되살아난 본문이 있을 수 있다) */
async function clearBody(page) {
  await page.evaluate(() => {
    const el = /** @type {HTMLElement} */ (document.querySelector('.fr-element'));
    el.innerHTML = '<p><br></p>';
    el.focus();
    const r = document.createRange();
    r.setStart(/** @type {Element} */ (el.firstElementChild), 0);
    r.collapse(true);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(r);
  });
}
const bodyHtml = (page) => page.$eval('.fr-element', (e) => e.innerHTML);

async function basic(browser) {
  const page = await openPage(browser);
  handleDialogs(page);
  const logs = collectLogs(page);
  try {
    // --- 글 목록: 명령어 팔레트·설정 화면
    await page.goto(LIST, { waitUntil: 'domcontentloaded' });
    await setGates(page, {});
    // 두 스크립트가 이어질 때까지 (개발 서버라 처음에는 늦을 수 있다)
    await sleep(5000);
    const names = await paletteNames(page);
    check('명령어 팔레트: /settings가 있음 (아카커맨드와 이어짐)', names.includes('/settings'), names.join(' '));
    check('명령어 팔레트: 팔레트에서 못 쓰는 /cut은 없음', !names.includes('/cut'), names.join(' '));

    const s = await openSettings(page, ME.id);
    check('설정 화면: 이미지 유틸 커맨드 탭이 열림', !!s && s.tabs.includes(`${ME.name}*`), JSON.stringify(s?.tabs));
    // 명령어는 페이지와 상관없이 등록하므로 글 목록에서도 보인다. 이름은 title, 공통 설정은 없다
    check('설정 목록: 명령어 title(이미지 자르기)만, 공통 설정 없음', s?.names.join(',') === CUT, JSON.stringify(s?.names));
    const sd = await pickSettingsItem(page, CUT);
    check('설정 상세: 제목 옆에 /cut, 설명은 명령어 description', !!sd && sd.detail.includes('/cut') && sd.detail.includes('붙여넣는 이미지 자르기'), sd?.detail.slice(0, 200));
    await closeSettings(page);

    // --- 글쓰기 본문
    await page.goto(`${LIST}/write`, { waitUntil: 'domcontentloaded' });
    await sleep(4500);
    const hasEditor = await page.$('.fr-element');
    check('글쓰기 화면 본문 에디터', !!hasEditor, page.url());
    if (hasEditor) {
      // 사용자처럼 본문을 눌러 커서를 둔다 (page.focus만 하면 갓 연 에디터의 커서가 <p> 밖에 있다)
      await page.click('.fr-element');
      await sleep(300);
      await clearBody(page);

      await page.keyboard.type('/cut 3');
      await sleep(1000);
      const c1 = await picker(page);
      check('본문 /cut 3 → 할 일 한 줄', c1.items.some((o) => o.includes('3장')), c1.items.join(' | '));
      await page.keyboard.press('Enter');
      await sleep(800);
      const badge1 = await hostText(page, 'cut-badge');
      check('켜면 배지에 장수', !!badge1 && badge1.includes('3장'), badge1);
      const body1 = await bodyHtml(page);
      check('명령어 글자는 지워짐', !body1.includes('/cut'), body1.slice(0, 120));

      await page.keyboard.type('/cut 5');
      await sleep(1000);
      const c2 = await picker(page);
      check('켜진 동안 /cut 5 → 장수 바꾸기', c2.items.some((o) => o.includes('3장') && o.includes('5장')), c2.items.join(' | '));
      await page.keyboard.press('Enter');
      await sleep(800);
      const badge2 = await hostText(page, 'cut-badge');
      check('배지의 장수가 바뀜', !!badge2 && badge2.includes('5장'), badge2);

      await page.keyboard.type('/cut');
      await sleep(800);
      await page.keyboard.press('Enter');
      await sleep(800);
      const c3 = await picker(page);
      check('/cut + Enter → 끄기 목록', c3.items.some((o) => o.includes('끄기')), c3.items.join(' | '));
      await page.keyboard.press('Enter');
      await sleep(800);
      const badge3 = await hostText(page, 'cut-badge');
      check('끄면 배지가 사라짐', !badge3, badge3);

      await page.keyboard.type('/cut 99');
      await sleep(1000);
      const c4 = await picker(page);
      check('범위 밖 장수 → 할 일 없음', !c4.items.some((o) => o.includes('켜기')), c4.items.join(' | '));
      await page.keyboard.press('Escape');
      await sleep(300);

      // 설정 화면에서 /cut 끄기: 켜 둔 이미지 자르기도 꺼지고(배지), 입력 필드 목록에서 빠진다
      await clearBody(page);
      await page.keyboard.type('/cut 4');
      await sleep(1000);
      await page.keyboard.press('Enter');
      await sleep(800);
      const badge4 = await hostText(page, 'cut-badge');
      check('/cut 4로 다시 켬', !!badge4 && badge4.includes('4장'), badge4);
      const offState = await setCommandEnabled(page, CUT, false);
      check('설정에서 끄면 목록에 꺼짐', offState === '꺼짐', offState);
      const badge5 = await hostText(page, 'cut-badge');
      check('설정에서 /cut을 끄면 켜 둔 이미지 자르기도 꺼짐 (배지 사라짐)', !badge5, badge5);
      await page.click('.fr-element');
      await clearBody(page);
      await page.keyboard.type('/cu');
      await sleep(1000);
      const c5 = await picker(page);
      check('꺼진 /cut은 입력 필드 목록에서 빠짐', !c5.items.some((o) => o.includes('/cut')), c5.items.join(' | '));
      await page.keyboard.press('Escape');
      await sleep(300);

      // 모두 기본값으로: 꺼 둔 /cut이 다시 켜진다
      const s5 = await openSettings(page, ME.id);
      check('바꾼 값이 있으면 모두 기본값으로를 누를 수 있음', !!s5?.resetAll, JSON.stringify(s5));
      const s6 = await clickSettings(page, '.reset-all');
      check('모두 기본값으로 → /cut 켜짐', s6?.states[s6.names.indexOf(CUT)] === '켜짐' && !s6.resetAll, JSON.stringify(s6 && { names: s6.names, states: s6.states, resetAll: s6.resetAll }));
      await closeSettings(page);
      await page.click('.fr-element');
      await clearBody(page);
      await page.keyboard.type('/cut 3');
      await sleep(1000);
      const c6 = await picker(page);
      check('다시 켜진 /cut이 입력 필드 목록에 돌아옴', c6.items.some((o) => o.includes('3장')), c6.items.join(' | '));
      check('다시 켜도 이미지 자르기는 되살리지 않음 (배지 없음)', !(await hostText(page, 'cut-badge')));
      await page.keyboard.press('Escape');
      await sleep(300);
      // 쓴 본문을 비운다 (임시 저장에 남지 않게)
      await page.$eval('.fr-element', (e) => (e.innerHTML = '<p><br></p>'));
    }
    const errs = logs.filter((l) => /오류|error/i.test(l));
    check('스크립트 오류 로그 없음', errs.length === 0, errs.join(' / '));
  } finally {
    await releasePage(browser, page);
  }
}

/**
 * 아카커맨드가 없을 때의 안내 배너 (arca-command-client의 setupClientNotice): 배너 개수, 아카커맨드 없음 카드(solo)인지,
 * 배너에 줄을 더한 스크립트 이름(data-entries), 글자, 설치하기 버튼
 */
const notice = (page) =>
  page.evaluate(() => {
    const hosts = document.querySelectorAll('[data-arca-command-notice]');
    const root = hosts[0]?.shadowRoot;
    let entries = [];
    try {
      entries = Object.keys(JSON.parse(hosts[0]?.getAttribute('data-entries') || '{}'));
    } catch {}
    return {
      count: hosts.length,
      solo: !!root?.querySelector('.solo'),
      entries,
      text: root?.querySelector('.box')?.textContent?.replace(/\s+/g, ' ') ?? '',
      install: !!root?.querySelector('.install'),
    };
  });

async function scenarios(browser) {
  const page = await openPage(browser);
  handleDialogs(page);
  const logs = collectLogs(page);
  const run = async (title, gates, wait) => {
    await page.goto(LIST, { waitUntil: 'domcontentloaded' });
    await setGates(page, gates);
    logs.length = 0;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await sleep(wait);
    console.log(`--- ${title}`);
  };
  try {
    // 1. 아카커맨드 없음 (다시 보지 않기는 GM 저장소에 남으므로 누르지 않는다)
    await run('아카커맨드 없음', { 'arca-command': 'off' }, 3500);
    check('이어지지 않음 (로드됨 로그 없음)', !logs.some((l) => l.includes('로드됨')), logs.join(' / '));
    const n1 = await notice(page);
    check('안내 배너 하나: 스크립트 이름 없는 아카커맨드 설치 카드', n1.count === 1 && n1.solo && n1.entries.includes(ME.name) && !n1.text.includes(ME.name), JSON.stringify(n1));
    check('안내 배너에 설치하기 버튼', n1.install);
    await page.evaluate(() => /** @type {HTMLElement | null} */ (document.querySelector('[data-arca-command-notice]')?.shadowRoot?.querySelector('.close'))?.click());
    await sleep(300);
    check('닫기 → 배너가 사라짐', (await notice(page)).count === 0);

    // 2. 아카커맨드가 지연 로드
    await run('아카커맨드 3초 늦게', { 'arca-command': 3000 }, 1500);
    check('아카커맨드가 뜨기 전에는 이어지지 않음', !logs.some((l) => l.includes('로드됨')));
    await sleep(4000);
    check('이어진 뒤 안내 배너 없음', (await notice(page)).count === 0);
    const s2 = await settingsTabs(page, ME.id);
    check('늦게 뜬 아카커맨드에 이어짐 (설정 탭)', !!s2 && s2.tabs.includes(`${ME.name}*`), JSON.stringify(s2?.tabs));

    // 3. 이미지 유틸 커맨드가 지연 로드
    await run('이미지 유틸 커맨드 3초 늦게', { [ME.id]: 3000 }, 1000);
    const s3a = await settingsTabs(page, ME.id);
    // 등록되지 않은 탭을 열라고 하면 설정 화면이 열리지 않거나(null) 다른 탭만 보인다
    check('뜨기 전에는 설정 탭 없음', !s3a || !s3a.tabs.some((t) => t.startsWith(ME.name)), JSON.stringify(s3a?.tabs));
    await sleep(4500);
    const s3 = await settingsTabs(page, ME.id);
    check('늦게 뜬 설정 탭이 보임', !!s3 && s3.tabs.includes(`${ME.name}*`), JSON.stringify(s3?.tabs));
  } finally {
    await setGates(page, {}).catch(() => {});
    await releasePage(browser, page);
  }
}

await withBrowser(async (browser) => {
  const finder = await openPage(browser);
  LIST = await findTestChannel(finder);
  console.log(`테스트 채널: ${LIST}`);
  await releasePage(browser, finder);
  if (what === 'basic' || what === 'all') await basic(browser);
  if (what === 'scenarios' || what === 'all') await scenarios(browser);
});
console.log(fails ? `실패 ${fails}` : '모두 통과');
process.exitCode = fails ? 1 : 0;
