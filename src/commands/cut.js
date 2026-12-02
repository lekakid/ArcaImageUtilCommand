import { client, PAGE } from '../client.js';
import { log, error } from '../platform/log.js';
import { MAX_PIECES, sliceImage } from './cut/slice.js';
import { insertImages } from './cut/upload.js';
import { Badge } from './cut/badge.js';

/**
 * `/cut 장수`: 글쓰기 본문에서 이미지 자르기를 켠다. 켜져 있는 동안 본문에 이미지를 붙여넣으면
 * 그 이미지를 위에서 아래로 같은 높이로 잘라 올린다 (1000×1000을 `/cut 10` → 1000×100 열 장).
 * 켜진 상태는 그 화면을 떠날 때(글 작성을 마칠 때)까지 이어지고, `/cut`을 다시 치면 꺼진다.
 * 설정 화면에서 `/cut`을 끄면(기본값으로 포함) 켜 둔 이미지 자르기도 끈다 (꺼진 명령어는 목록에서 빠져 끌 길이 없어지므로).
 * 장수를 치는 동안 커서 아래에 할 일이 한 줄로 뜨고, Enter(또는 클릭)로 실행한다. 명령어 글자는 지워진다.
 * 장수 없이 `/cut`만 친 동안은 다른 명령어(`/tw` 등)처럼 명령어 목록이 사용법을 보이고, 거기서 Enter를 치면
 * 할 일(켜져 있으면 끄기, 꺼져 있으면 장수를 넣으라는 안내)을 연다.
 * 업로드는 아카커맨드(client.upload)가 에디터 설정대로 모든 장을 동시에 보내고, 다 올라가면 장 사이에 `<br>`을 넣어 한 번에 넣는다 (cut/upload.js).
 *
 * 명령어는 어느 페이지에서나 등록한다(설정 화면 목록에 늘 보이게). 본문에서만 쓰이므로(places) 붙여넣기 가로채기와 배지는
 * 아카커맨드와 이어진 뒤 글쓰기·글 수정 페이지에서만 붙인다.
 * @param {AbortSignal} signal
 */
export default function cutCommand(signal) {
  /** @type {CutState} */
  const state = { pieces: 0 };
  /** 이어진 뒤 글쓰기·글 수정 페이지에서만 만든다 (호스트 속성은 이어진 뒤에 정해진다) @type {Badge | null} */
  let badge = null;

  const command = client.registerCommand(
    {
      name: 'cut',
      title: '이미지 자르기',
      places: ['body'],
      description: '붙여넣는 이미지 자르기 켜기·끄기',
      glyph: '✂️',
      usage: 'Enter 지금 상태·끄기',
      args: { label: '장수', type: '숫자' },
      optionalArgs: true,
      list: { title: '이미지 자르기', verb: '실행' },
      defaultEnabled: true,
      suggest({ args }) {
        const r = taskFor(args, state.pieces);
        if (r.hint) return { hint: r.hint };
        return [{ glyph: '✂️', label: r.task.label, detail: r.task.detail, value: r.task }];
      },
      enter: 'list',
      pick(choice) {
        apply(/** @type {Task} */ (choice.value));
        return { remove: true };
      },
    },
    signal,
  );

  // 설정 화면에서 /cut을 끄면 켜 둔 이미지 자르기도 끈다. 다시 켜도 되살리지 않는다
  command.onEnabled((enabled) => {
    if (!enabled && state.pieces) apply({ action: 'off', pieces: 0, label: '', detail: '' });
  }, signal);

  signal.addEventListener(
    'abort',
    () => {
      badge?.hide();
      client.removeToast();
    },
    { once: true },
  );

  client.ready.then(() => {
    if (signal.aborted) return;
    const { type } = client.page;
    if (type !== PAGE.WRITE && type !== PAGE.EDIT) return;
    badge = new Badge();
    setupPaste(state, signal);
  });

  /** 켜거나 끈다 @param {Task} task */
  function apply(task) {
    if (task.action === 'off') {
      state.pieces = 0;
      badge?.hide();
      client.toast('이미지 자르기를 껐습니다');
      log('이미지 자르기 끔');
      return;
    }
    state.pieces = task.pieces;
    badge?.show(`✂️ 붙여넣는 이미지를 ${task.pieces}장으로 자름 · /cut 으로 끄기`);
    client.toast(`이미지 자르기를 켰습니다. 이미지를 붙여넣으면 ${task.pieces}장으로 잘라 올립니다`, 3000);
    log(`이미지 자르기 켬: ${task.pieces}장`);
  }
}

/** 한 번에 하나만 처리한다 (올리는 동안 또 붙여넣으면 알리고 무시) */
let busy = false;

/**
 * @typedef {{ pieces: number }} CutState  pieces: 켜져 있으면 자를 장수, 꺼져 있으면 0
 * @typedef {{ action: 'on' | 'off', pieces: number, label: string, detail: string }} Task
 */

/**
 * 명령어 인자로 할 일을 정한다. `/cut`만 치면 켜져 있을 때 끄기, `/cut 장수`는 켜기(켜져 있으면 장수 바꾸기)
 * @param {string} args @param {number} current 지금 장수 (꺼져 있으면 0)
 * @returns {{ task: Task, hint?: undefined } | { hint: string, task?: undefined }}
 */
export function taskFor(args, current) {
  if (!args) {
    if (current) return { task: { action: 'off', pieces: 0, label: '이미지 자르기 끄기', detail: `지금 ${current}장으로 자르는 중` } };
    return { hint: '몇 장으로 자를지 숫자를 입력하세요 (예: /cut 10)' };
  }
  if (!/^\d+$/.test(args)) return { hint: `'${args}'은(는) 숫자가 아닙니다 (예: /cut 10)` };
  const n = Number(args);
  if (n < 2 || n > MAX_PIECES) return { hint: `2부터 ${MAX_PIECES}까지 입력할 수 있습니다` };
  const detail = '붙여넣는 이미지를 위에서 아래로 잘라 올림';
  if (!current) return { task: { action: 'on', pieces: n, label: `이미지 자르기 켜기 (${n}장)`, detail } };
  if (current === n) return { task: { action: 'on', pieces: n, label: `이미 ${n}장으로 켜져 있음`, detail: '끄려면 /cut' } };
  return { task: { action: 'on', pieces: n, label: `${current}장 → ${n}장으로 바꾸기`, detail } };
}

/**
 * 이미지 자르기가 켜져 있으면 본문에 붙여넣는 이미지를 가로챈다. 에디터가 원본을 올리지 않게 막고,
 * 잘라서 모두 동시에 올린 뒤 붙여넣은 자리에 한 번에 넣는다. 이미지가 아닌 붙여넣기(텍스트)는 그대로 둔다.
 * @param {CutState} state @param {AbortSignal} signal
 */
function setupPaste(state, signal) {
  /** @param {ClipboardEvent} e */
  function onPaste(e) {
    // 글쓰기 화면의 contenteditable은 본문 에디터뿐이다 (제목은 input)
    const editorEl = e.target instanceof Element ? e.target.closest('[contenteditable="true"]') : null;
    if (!state.pieces || !editorEl) return;
    const images = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    // 에디터(사이트)의 붙여넣기 처리보다 먼저 받아 원본이 올라가지 않게 한다
    e.preventDefault();
    e.stopImmediatePropagation();
    if (busy) {
      client.toast('이미 이미지를 올리는 중입니다. 끝난 뒤 다시 붙여넣으세요', 3000);
      return;
    }
    cutAndUpload(images, state.pieces, editorEl, takeRange(editorEl), signal);
  }
  window.addEventListener('paste', onPaste, { capture: true, signal });
}

/**
 * 붙여넣은 자리. 선택한 텍스트가 있으면 붙여넣기처럼 지운다
 * @param {Element | null} editorEl @returns {Range | null}
 */
function takeRange(editorEl) {
  const sel = getSelection();
  if (!editorEl || !sel?.rangeCount) return null;
  if (!sel.isCollapsed) document.execCommand('delete');
  const r = sel.getRangeAt(0).cloneRange();
  return editorEl.contains(r.startContainer) ? r : null;
}

/**
 * 이미지를 잘라 모두 동시에 올리고, 다 올라가면 range 자리에 한 번에 넣는다.
 * 한 장이라도 올리지 못하면 아무것도 넣지 않는다.
 * range는 살아 있는 Range라 올리는 동안 글을 더 써도 붙여넣은 자리를 따라간다.
 * @param {File[]} images 붙여넣은 이미지 (보통 한 장) @param {number} pieces
 * @param {Element} editorEl @param {Range | null} range @param {AbortSignal} signal
 */
async function cutAndUpload(images, pieces, editorEl, range, signal) {
  busy = true;
  try {
    client.toast('이미지를 자르는 중…', 0);
    const files = [];
    const sizes = [];
    for (const image of images) {
      const r = await sliceImage(image, pieces);
      files.push(...r.files);
      sizes.push(`${r.width}×${r.height}`);
    }
    if (signal.aborted) return;
    log(`이미지 자르기: ${sizes.join(', ')} → ${files.length}장`);
    client.toast(`이미지 올리는 중… 0/${files.length}`, 0);
    const uploads = await client.upload(files, {
      signal,
      onProgress: (n) => !signal.aborted && client.toast(`이미지 올리는 중… ${n}/${files.length}`, 0),
    });
    if (signal.aborted) return;
    await insertImages(uploads, editorEl, range);
    log(`이미지 ${uploads.length}장 넣음`);
    client.toast(`${sizes.join(', ')} 이미지를 ${uploads.length}장으로 잘라 올렸습니다`, 3000);
  } catch (e) {
    error('이미지 자르기 실패', e);
    if (!signal.aborted) client.toast(e instanceof Error ? e.message : String(e), 4000);
  } finally {
    busy = false;
  }
}
