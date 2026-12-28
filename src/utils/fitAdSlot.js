// レスポンシブ広告は通常はそのまま表示する。配信済みの広告が元の
// 寸法で残ったときだけ、サイト側の領域を縦横同率で枠内に収める。
export function fitAdSlot(slot) {
  const surface = slot.parentElement;
  const frame = surface.parentElement;
  let pending = 0;

  const fit = () => {
    pending = 0;
    const available = frame.clientWidth;
    if (available < 2) return;

    // 前の縮小率を持ち越さず、配信元が新しい幅に対応したら等倍に戻す。
    surface.style.zoom = '';
    const required = Math.max(slot.scrollWidth, surface.scrollWidth);
    if (required > available) {
      // ピクセルの丸めで端がはみ出さないようにする。
      surface.style.zoom = String((available - 1) / required);
    }
  };

  // 高さの変化で ResizeObserver が再帰しないよう、次の描画にまとめる。
  const schedule = () => {
    if (!pending) pending = requestAnimationFrame(fit);
  };
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
  const observeSizes = () => {
    contents?.disconnect();
    contents?.observe(slot, { childList: true });
    resize?.disconnect();
    resize?.observe(frame);
    for (const child of slot.children) {
      // 配信元が幅を明示的に変更したときは、レイアウト後のサイズ通知より先に反映する。
      contents?.observe(child, { attributes: true, attributeFilter: ['style', 'width', 'class'] });
      resize?.observe(child);
    }
    cancelAnimationFrame(pending);
    fit();
  };
  const contents = typeof MutationObserver === 'undefined' ? null : new MutationObserver(observeSizes);
  window.addEventListener('resize', schedule);
  observeSizes();

  return () => {
    window.removeEventListener('resize', schedule);
    contents?.disconnect();
    resize?.disconnect();
    cancelAnimationFrame(pending);
  };
}
