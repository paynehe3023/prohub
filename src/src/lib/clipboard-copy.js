// 公共复制：成功返回 true，失败返回 false，调用方必须据此提示，禁止假成功。
export async function copyText(text) {
  const value = String(text ?? '');
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
    throw new Error('clipboard unavailable');
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.readOnly = true;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      try {
        ta.select();
        // iOS Safari 只 select() 选不中内容，补 setSelectionRange 才能复制上
        ta.setSelectionRange(0, value.length);
        return Boolean(document.execCommand('copy'));
      } finally {
        document.body.removeChild(ta);
      }
    } catch {
      return false;
    }
  }
}
export const COPY_FAIL_HINT = '复制失败，请手动选中复制';
