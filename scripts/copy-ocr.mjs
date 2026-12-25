// Zet de bestanden voor het lezen van een screenshot (tesseract.js) naast de app, zodat het zonder internet werkt.
import fs from 'node:fs/promises';
import path from 'node:path';
const out = path.resolve('web/dist/ocr');
await fs.mkdir(out, { recursive: true });
for (const f of ['tesseract.js/dist/worker.min.js', 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js', '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz']) await fs.copyFile(path.resolve('node_modules', f), path.join(out, path.basename(f)));
console.log('✓ screenshots lezen: bestanden in web/dist/ocr');
