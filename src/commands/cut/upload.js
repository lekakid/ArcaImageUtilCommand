import { client } from '../../client.js';

/**
 * 올린 이미지를 range 자리에 한 번에 넣는다. 장 사이에 `<br>`을 넣어 폭이 좁은 이미지도 옆으로 늘어서지 않고
 * 원본처럼 위에서 아래로 쌓이게 한다. 같은 줄 앞에 텍스트가 있으면 그 사이에도 `<br>`을 넣는다.
 * 넣은 뒤에는 마지막 이미지 뒤에서 문단을 나눠 새 `<p>`를 열고 커서를 그리로 옮긴다. 이어서 치는 글자가 이미지 옆에 붙지 않게
 * 하기 위해서다. 같은 줄에서 이미지 뒤에 있던 텍스트는 새 문단으로 옮겨 간다.
 * 넣기는 아카커맨드(client.insertHtml)가 에디터로 하고, 문단 나누기는 여기서 본문 DOM을 직접 고친다.
 * 이미지 태그는 에디터가 업로드 응답으로 만드는 것과 같다: `src`는 link, 응답의 다른 값은 같은 이름의 속성.
 * 글보기 화면의 이미지는 inline·`vertical-align: middle`이고 줄 높이가 30px이라, 30px보다 높은 띠는 줄 사이 틈 없이 이어진다.
 * @param {Record<string, string>[]} uploads @param {Element} editorEl 본문 에디터 @param {Range | null} range
 */
export async function insertImages(uploads, editorEl, range) {
  let html = uploads.map(imgHtml).join('<br>');
  if (range) {
    if (textAround(range).before) html = `<br>${html}`;
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  const before = new Set(editorEl.querySelectorAll('img'));
  await client.insertHtml(html);
  const added = [...editorEl.querySelectorAll('img')].filter((img) => !before.has(img));
  if (added.length) openParagraphAfter(added[added.length - 1], editorEl);
  client.saveUndo();
}

/**
 * img가 든 문단을 img 바로 뒤에서 나눠 새 `<p>`를 만들고 커서를 그 처음에 둔다.
 * img 뒤에 남은 줄바꿈(`<br>`)은 버리고, 텍스트 등 내용이 있으면 새 문단으로 옮긴다. 없으면 빈 줄(`<p><br></p>`)이다.
 * @param {HTMLImageElement} img @param {Element} editorEl
 */
function openParagraphAfter(img, editorEl) {
  const block = img.closest('p, div, li, h1, h2, h3, h4, h5, h6, blockquote');
  const p = document.createElement('p');
  if (block && block !== editorEl && editorEl.contains(block)) {
    const rest = document.createRange();
    rest.setStartAfter(img);
    rest.setEnd(block, block.childNodes.length);
    const frag = rest.extractContents();
    // 나눈 자리의 줄바꿈·빈 텍스트는 버린다 (새 문단이 줄을 바꾸므로)
    while (frag.firstChild && (frag.firstChild.nodeName === 'BR' || (frag.firstChild.nodeType === Node.TEXT_NODE && !frag.firstChild.textContent.trim()))) {
      frag.firstChild.remove();
    }
    p.append(frag);
    if (!p.textContent.trim() && !p.querySelector('img, iframe, video')) p.replaceChildren(document.createElement('br'));
    block.after(p);
  } else {
    // 문단 밖에 들어갔으면 이미지 바로 뒤에 빈 문단을 둔다
    p.append(document.createElement('br'));
    img.after(p);
  }
  const r = document.createRange();
  r.setStart(p, 0);
  r.collapse(true);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

/** 에디터가 업로드 응답으로 만드는 이미지 태그 @param {Record<string, string>} data */
function imgHtml(data) {
  let attrs = ` src="${escapeAttr(data.link)}" class="fr-fic fr-dii"`;
  for (const [k, v] of Object.entries(data)) {
    if (k === 'link' || k === 'src' || k === 'class' || /^on/i.test(k) || !/^[a-z][\w-]*$/i.test(k)) continue;
    attrs += ` ${k}="${escapeAttr(v)}"`;
  }
  return `<img${attrs}>`;
}

/** range가 있는 줄(블록)에서 range 앞뒤에 텍스트·이미지가 있는지 @param {Range} range */
function textAround(range) {
  let node = range.startContainer;
  if (node.nodeType !== Node.ELEMENT_NODE) node = /** @type {Node} */ (node.parentNode);
  const el = /** @type {Element} */ (node).closest('p, div, li, h1, h2, h3, h4, h5, h6, blockquote, td') ?? /** @type {Element} */ (node);
  const has = (r) => {
    const frag = r.cloneContents();
    return !!frag.textContent?.trim() || !!frag.querySelector('img, iframe, video');
  };
  const before = document.createRange();
  before.setStart(el, 0);
  before.setEnd(range.startContainer, range.startOffset);
  const after = document.createRange();
  after.setStart(range.startContainer, range.startOffset);
  after.setEnd(el, el.childNodes.length);
  return { before: has(before), after: has(after) };
}

function escapeAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
