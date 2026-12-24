// Het kleine venster van de quest helper. In de desktop-app een echt venster dat boven je game blijft.
// In Chrome of Edge kan dat ook (Picture-in-Picture voor documenten); in andere browsers wordt het een gewone pop-up.
const url = (title) => `${window.location.pathname}#/questmini/${encodeURIComponent(title)}`;
let pip = null;
export async function openMini(title) {
  if (window.tick?.questMini) return window.tick.questMini(title);
  try {
    if (window.documentPictureInPicture) {
      pip?.close();
      pip = await window.documentPictureInPicture.requestWindow({ width: 420, height: 440 });
      const d = pip.document, f = d.createElement('iframe');
      d.title = `tick. ${title}`; d.body.style.cssText = 'margin:0;background:#0c1409;overflow:hidden';
      f.src = new URL(url(title), window.location.href).href; f.title = title; f.style.cssText = 'border:0;display:block;width:100vw;height:100vh';
      d.body.append(f);
      return true;
    }
  } catch { /* dan een pop-up */ }
  return !!window.open(url(title), 'tick-quest', 'popup,width=420,height=440');
}
