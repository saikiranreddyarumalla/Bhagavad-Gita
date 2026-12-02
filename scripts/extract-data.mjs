import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';

const WS = process.cwd();
const DATA_DIR = path.join(WS, 'data', 'chapters');
fs.mkdirSync(DATA_DIR, { recursive: true });

const CHAPTERS = [
  { num: 0, slug: 'dhyana', file: 'Dhyana Shlokas.html', audio: './audio/dhyana.mp3' },
  ...Array.from({ length: 18 }, (_, i) => {
    const n = i + 1;
    const pad = String(n).padStart(2, '0');
    return { num: n, slug: `ch${pad}`, file: `Bhagavad Gita Chapter ${n}.html`, audio: `./audio/ch${pad}.mp3` };
  }),
  { num: 19, slug: 'mahatmyam', file: 'Gita Mahatmyam.html', audio: './audio/mahatmyam.mp3' },
];

const book = [];

for (const ch of CHAPTERS) {
  const htmlPath = path.join(WS, ch.file);
  const html = fs.readFileSync(htmlPath, 'utf8');

  const waveM = html.match(/<script[^>]*id="wave-ink"[^>]*>([\s\S]*?)<\/script>/i);
  if (!waveM) throw new Error(`Missing #wave-ink in ${ch.file}`);
  const waveInk = waveM[1].trim();

  const sStart = html.indexOf('const sections = ');
  const sEnd = html.indexOf('\nconst player =', sStart);
  if (sStart < 0 || sEnd < 0) throw new Error(`Could not slice sections in ${ch.file}`);
  const sections = vm.runInNewContext('(' + html.slice(sStart + 'const sections = '.length, sEnd).trim().replace(/;$/, '') + ')');

  const cStart = html.indexOf('const CHAPTER_INFO = ');
  const cEnd = html.indexOf('\nconst I18N =', cStart);
  if (cStart < 0 || cEnd < 0) throw new Error(`Could not slice CHAPTER_INFO in ${ch.file}`);
  const info = vm.runInNewContext('(' + html.slice(cStart + 'const CHAPTER_INFO = '.length, cEnd).trim().replace(/;$/, '') + ')');

  const audioDisk = path.join(WS, ch.audio.replace('./', ''));
  if (!fs.existsSync(audioDisk)) throw new Error(`Missing external audio file: ${audioDisk}`);

  const chapterPayload = {
    slug: ch.slug,
    file: ch.file,
    audio: ch.audio,
    waveInk,
    info,
    sections,
  };
  fs.writeFileSync(path.join(DATA_DIR, `${ch.slug}.json`), JSON.stringify(chapterPayload), 'utf8');

  book.push({
    n: info.num,
    slug: ch.slug,
    file: ch.file,
    audio: ch.audio,
    cbNumEn: info.cbNumEn,
    cbNumTe: info.cbNumTe,
    cbNameEn: info.cbNameEn,
    cbNameTe: info.cbNameTe,
    descEn: info.heroDescEn,
    descTe: info.heroDescTe,
    versesEn: info.versesTextEn,
    versesTe: info.versesTextTe,
    sections: sections.map((sec, idx) => {
      const m = (info.meanings && info.meanings[idx]) || {};
      return {
        label: sec.label,
        time: sec.time,
        end: sec.end,
        phrases: (sec.phrases || []).map((p) => ({
          line: p.line,
          te: p.te,
          sa: p.sa,
          en: p.en,
        })),
        ref: m.ref || '',
        mTe: m.te || '',
        mEn: m.en || '',
      };
    }),
  });
  console.log(`Extracted ${ch.slug} (${sections.length} sections)`);
}

fs.writeFileSync(path.join(WS, 'data', 'book.json'), JSON.stringify(book), 'utf8');
console.log(`Done! Extracted ${book.length} chapters into data/`);
