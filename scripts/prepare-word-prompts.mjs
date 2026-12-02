import fs from 'node:fs';
import path from 'node:path';

const WS = process.cwd();
const OUT_DIR = String.raw`C:\Users\SRINIVAS REDDY\.gemini\antigravity\brain\70f72dfc-5581-48a6-bff3-502ed22c0dee\scratch\wbw_input`;
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.join(WS, 'data', 'words'), { recursive: true });

const book = JSON.parse(fs.readFileSync(path.join(WS, 'data', 'book.json'), 'utf8'));
for (const ch of book) {
  const lines = ch.sections.map((sec, i) => {
    const wordsEn = (sec.phrases || []).map(p => (p.en || '').trim()).filter(Boolean).join(' / ');
    const wordsTe = (sec.phrases || []).map(p => (p.te || '').trim()).filter(Boolean).join(' / ');
    const wordsSa = (sec.phrases || []).map(p => (p.sa || '').trim()).filter(Boolean).join(' / ');
    return `${i}\t${sec.ref || sec.label}\t${wordsEn}\t${wordsTe}\t${wordsSa}\t${sec.mEn}\t${sec.mTe}`;
  });
  const out = path.join(OUT_DIR, `${ch.slug}.tsv`);
  fs.writeFileSync(out, lines.join('\n'), 'utf8');
}
console.log(`Wrote ${book.length} TSV files to ${OUT_DIR}`);
