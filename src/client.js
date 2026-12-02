/* global __BUILD_VERSION__ */
import { GM_getValue, GM_setValue } from '$';
import { createClient } from 'arca-command-client';
import { debugGate } from './platform/debug-gate.js';

/** 쓸 수 있는 곳의 이름과 풀이 (엔진 기본 이름 대신 아카라이브 화면 이름으로) */
const PLACE_LABELS = {
  body: { label: '게시물 작성', title: '글쓰기·글 수정 화면의 본문' },
  comment: { label: '댓글 작성', title: '글 보기 화면의 댓글창' },
  palette: { label: '명령어 입력', title: '입력 필드가 아닌 곳에서 / 를 누르면 뜨는 명령어 팔레트 (모든 화면)' },
};

/**
 * 이 스크립트(이미지 유틸 커맨드)의 아카커맨드 클라이언트. 명령어는 등록과 아카커맨드가 아는 것(페이지 종류·테마·이미지 업로드·토스트)을
 * 모두 이것으로 쓴다. 아카커맨드(명령어 엔진·아카라이브 지식)는 다른 스크립트라 메시지로만 이야기한다.
 * 설정 값(명령어 켜기/끄기·세부 설정·공통 설정)은 클라이언트가 이 스크립트의 GM 저장소에 저장한다.
 */
export const client = createClient(
  { id: 'image-util-command', name: '이미지 유틸 커맨드', version: __BUILD_VERSION__ },
  {
    // 디버그 빌드 테스트용: 이 스크립트가 늦게 뜨거나 없는 것을 모킹한다 (platform/debug-gate.js)
    gate: debugGate('image-util-command'),
    storage: { get: GM_getValue, set: GM_setValue },
    placeLabels: PLACE_LABELS,
    // 공통 설정 섹션 (common/<id>/index.js가 내보낸다). 지금은 없다
    common: [],
  },
);

if (import.meta.hot) import.meta.hot.dispose(() => client.close());
export { PAGE } from 'arca-command-client';
