// Plaatjes van /api/art bestaan in drie breedtes. De browser kiest zelf de kleinste die scherp genoeg is.
// Alleen voor <img loading="lazy"> met een vaste breedte én hoogte in de css (sizes="auto" kijkt naar de echte maat op het scherm).
export const ART_WIDTHS = [480, 960, 1600];
const isArt = (url) => typeof url === 'string' && url.startsWith('/api/art/') && !url.includes('?');

export const pic = (url, sizes = 'auto, (max-width: 700px) 60vw, 30vw') => (isArt(url) ? { src: url, srcSet: ART_WIDTHS.map((w) => `${url}?w=${w} ${w}w`).join(', '), sizes } : { src: url });

// Voor een beeld dat het hele scherm vult: één adres, passend bij het venster
export const wide = (url) => {
  if (!isArt(url) || typeof window === 'undefined') return url;
  const need = window.innerWidth * Math.min(2, window.devicePixelRatio || 1);
  return `${url}?w=${ART_WIDTHS.find((w) => w >= need) || ART_WIDTHS.at(-1)}`;
};

// Een vervangend beeld zetten: zonder de srcset weg te halen blijft de browser het kapotte plaatje kiezen
export const swapImg = (im, url) => { im.removeAttribute('srcset'); im.src = url; };
