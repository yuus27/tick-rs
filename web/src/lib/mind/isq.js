// Is dit een vraag of een zoekterm? Voor de zoekbalk bovenin.
const START = /^(wat|hoe|waar|waarom|welke|wie|wanneer|kan|kun|mag|moet|zal|heb|ben|is|hoeveel|hoelang|ik|geef|iets|en|what|how|where|why|which|who|when|can|should|do|does|am|i|give)\b/i;
export const isQuestion = (s) => { const t = String(s || '').trim(); return t.length > 3 && (t.endsWith('?') || (START.test(t) && t.includes(' ')) || /\b(of|or|vs)\b/i.test(t)); };
