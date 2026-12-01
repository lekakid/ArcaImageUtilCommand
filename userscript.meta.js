const REPO = 'https://github.com/lekakid/ArcaImageUtilCommand';
/** 가장 최근 Release의 파일 주소 (.github/workflows/release.yml이 올린다) */
const RELEASE = `${REPO}/releases/latest/download`;

/**
 * 유저스크립트 메타데이터 (==UserScript== 머리글). vite.config.js가 vite-plugin-monkey에 넘긴다.
 * @param {{ version: string, debug: boolean }} build
 */
export default function userscriptMeta({ version, debug }) {
  return {
    name: 'ArcaImageUtilCommand',
    namespace: 'LeKAKiD',
    author: 'LeKAKiD',
    license: 'MIT',
    version,
    description: `아카라이브 커맨드에서 이미지 관련 명령어 구현 스크립트${debug ? ' (디버그 빌드)' : ''}`,
    match: ['https://arca.live/b/*'],
    'run-at': 'document-idle',
    grant: [],
    homepageURL: REPO,
    supportURL: `${REPO}/issues`,
    // 배포 빌드만 GitHub Releases에서 업데이트한다.
    // 디버그 빌드·개발 서버로 설치한 것이 배포본으로 바뀌지 않게 넣지 않는다
    ...(debug ? {} : { updateURL: `${RELEASE}/ImageUtilCommand.meta.js`, downloadURL: `${RELEASE}/ImageUtilCommand.user.js` }),
  };
}
