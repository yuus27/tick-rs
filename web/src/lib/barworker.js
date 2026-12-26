// Het zoeken naar de sterkste bar kost even rekenwerk. Hier doet het de rest van tick. geen kwaad.
import { barFor } from '../../../server/shared/actionbars.js';
self.onmessage = (e) => { const { id, style, me } = e.data; try { self.postMessage({ id, bar: barFor(style, me) }); } catch (err) { self.postMessage({ id, error: String(err?.message || err) }); } };
