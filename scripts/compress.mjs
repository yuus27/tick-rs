// Legt naast elk groot tekstbestand in web/dist/assets een .br en .gz, zodat de server ze kant-en-klaar kan geven.
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
const br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip), dir = path.resolve('web/dist/assets'), K = zlib.constants;
let was = 0, now = 0;
await Promise.all((await fs.readdir(dir)).filter((f) => /\.(js|css|svg|json|wasm)$/.test(f)).map(async (f) => {
  const b = await fs.readFile(path.join(dir, f));
  if (b.length < 1024) return;
  const [x, y] = await Promise.all([br(b, { params: { [K.BROTLI_PARAM_QUALITY]: 11, [K.BROTLI_PARAM_SIZE_HINT]: b.length } }), gz(b, { level: 9 })]);
  await fs.writeFile(path.join(dir, `${f}.br`), x); await fs.writeFile(path.join(dir, `${f}.gz`), y);
  was += b.length; now += x.length;
}));
console.log(`✓ verkleind: ${Math.round(was / 1024)} KB wordt ${Math.round(now / 1024)} KB met brotli`);
