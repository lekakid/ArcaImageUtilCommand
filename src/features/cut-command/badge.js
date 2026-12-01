import { THEME_CSS } from 'arca-command-client';
import { client } from '../../client.js';

/* 색 변수·all: initial·color-scheme은 arca-command-client의 THEME_CSS가 앞에 붙는다.
   켜져 있음을 알리는 표시라 테두리를 강조색(--aha-active)으로 둔다 */
const CSS = `
.badge {
  position: fixed;
  z-index: 2147482999;
  left: 16px;
  bottom: 16px;
  box-sizing: border-box;
  max-width: calc(100vw - 32px);
  padding: 5px 12px;
  border: 1px solid var(--aha-active);
  border-radius: 999px;
  background: var(--aha-bg);
  color: var(--aha-fg);
  box-shadow: var(--aha-shadow);
  font: 13px/1.4 system-ui, sans-serif;
  pointer-events: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
`;

/**
 * 이미지 자르기가 켜져 있는 동안 화면 왼쪽 아래에 띄우는 표시. 입력 요소가 없어 키 이벤트를 막지 않는다.
 */
export class Badge {
  constructor() {
    this.host = document.createElement('div');
    this.host.setAttribute(client.hostAttribute, 'cut-badge');
    const root = this.host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${THEME_CSS}${CSS}</style><div class="badge" role="status"></div>`;
    this.box = /** @type {HTMLElement} */ (root.querySelector('.badge'));
  }

  /** @param {string} text */
  show(text) {
    this.host.dataset.theme = client.isDark() ? 'dark' : 'light';
    this.box.textContent = text;
    if (!this.host.isConnected) document.body.append(this.host);
  }

  hide() {
    this.host.remove();
  }
}
