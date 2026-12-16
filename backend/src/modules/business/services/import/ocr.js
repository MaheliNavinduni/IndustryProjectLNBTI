// Reads text from a photo or scan with Tesseract, a free OCR engine that runs
// on this computer. Nothing is sent to another company.
// Printed text reads well. Handwriting often does not, which is why every row
// must be reviewed before it is saved.
import path from 'node:path';
import { createRequire } from 'node:module';
import { createWorker, PSM } from 'tesseract.js';

const languageFolder = path.join(
  path.dirname(createRequire(import.meta.url).resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int',
);

export async function readImage(buffer) {
  const worker = await createWorker('eng', 1, { langPath: languageFolder, cacheMethod: 'none', gzip: true });
  try {
    // A sales book page is one block of rows.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    const { data } = await worker.recognize(buffer);
    return { text: data.text, confidence: data.confidence };
  } finally {
    await worker.terminate();
  }
}
