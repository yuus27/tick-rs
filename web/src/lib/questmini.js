// Het kleine venster van de quest helper. In de desktop-app een echt venster dat boven je game blijft.
// In Chrome of Edge kan dat ook (Picture-in-Picture voor documenten); in andere browsers wordt het een gewone pop-up.
import { useEffect, useRef } from 'react';

const url = (title) => `${window.location.pathname}#/questmini/${encodeURIComponent(title)}`;
export function bigWindow(place, name) {
  const h = `#/${place}/${encodeURIComponent(name)}`;
  if (window.tick?.questMini) { window.tick.questBig(h); return; }
  const o = window.opener || (window.parent !== window ? window.parent.opener || window.parent : null);
  try { if (o && !o.closed) { o.location.hash = h; o.focus(); return; } } catch { /* geen toegang */ }
  window.open(`${window.location.pathname}${h}`, '_blank');
}
// Het venster groeit en krimpt mee met wat erin staat
export function useMiniSize() {
  const box = useRef(null);
  useEffect(() => {
    if (!box.current || !window.tick?.questMini) return undefined;
    const o = new ResizeObserver(() => window.tick.questSize?.(Math.ceil(box.current.getBoundingClientRect().height)));
    o.observe(box.current); return () => o.disconnect();
  }, []);
  return box;
}
let pip = null;
export async function openMini(title) {
  if (window.tick?.questMini) return window.tick.questMini(title);
  try {
    if (window.documentPictureInPicture) {
      pip?.close();
      pip = await window.documentPictureInPicture.requestWindow({ width: 420, height: 440 });
      const d = pip.document, f = d.createElement('iframe');
      d.title = `tick. ${title.replace(/^(train|bars):/, '')}`; d.body.style.cssText = 'margin:0;background:#0c1409;overflow:hidden';
      f.src = new URL(url(title), window.location.href).href; f.title = title; f.style.cssText = 'border:0;display:block;width:100vw;height:100vh';
      d.body.append(f);
      return true;
    }
  } catch { /* dan een pop-up */ }
  return !!window.open(url(title), 'tick-quest', 'popup,width=420,height=440');
}
