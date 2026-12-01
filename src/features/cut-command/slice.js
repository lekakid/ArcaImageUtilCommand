/** 한 번에 자를 수 있는 가장 많은 장수 */
export const MAX_PIECES = 50;

/**
 * 이미지를 위에서 아래로 같은 높이의 띠 n장으로 자른다 (1000×1000을 10장 → 1000×100 열 장).
 * 높이가 n으로 나누어떨어지지 않으면 띠마다 1px씩 차이가 난다. 결과는 PNG(손실 없음)다.
 * @param {Blob} blob @param {number} n
 * @returns {Promise<{ files: File[], width: number, height: number }>}
 */
export async function sliceImage(blob, n) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch (e) {
    throw new Error('이미지를 읽지 못했습니다', { cause: e });
  }
  const { width, height } = bitmap;
  try {
    if (height < n) throw new Error(`이미지 높이(${height}px)보다 많이 자를 수 없습니다`);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    const ctx = canvas.getContext('2d');
    const stamp = Date.now();
    const digits = String(n).length;
    const files = [];
    for (let i = 0; i < n; i++) {
      const top = Math.round((i * height) / n);
      const h = Math.round(((i + 1) * height) / n) - top;
      canvas.height = h; // 크기를 바꾸면 캔버스가 비워진다
      ctx.drawImage(bitmap, 0, top, width, h, 0, 0, width, h);
      const piece = await new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지를 만들지 못했습니다'))), 'image/png'),
      );
      const name = `cut-${stamp}-${String(i + 1).padStart(digits, '0')}.png`;
      files.push(new File([piece], name, { type: 'image/png' }));
    }
    return { files, width, height };
  } finally {
    bitmap.close();
  }
}
