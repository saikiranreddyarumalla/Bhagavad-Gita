import type { DisplayScript, Section } from './types';

export interface TimedWord {
  text: string;
  line: number;
  phraseIdx: number;
  isPunct: boolean;
  tStart: number;
  tEnd: number;
}

export function foldSearchText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[ḍṭ]/g, (c) => (c === 'ḍ' ? 'd' : 't'))
    .replace(/[ṅñṇ]/g, 'n')
    .replace(/[śṣ]/g, 's')
    .replace(/[ṁṃ]/g, 'm')
    .replace(/ḥ/g, 'h');
}

export function getPhraseText(ph: { te: string; sa: string; en: string }, scriptKey: 'te' | 'en' | 'sa'): string {
  if (scriptKey === 'sa') return ph.sa || ph.te || '';
  if (scriptKey === 'en') return ph.en || ph.te || '';
  return ph.te || ph.sa || '';
}

export function moraWeight(word: string): number {
  let w = 0;
  for (const ch of word) {
    const cp = ch.codePointAt(0) || 0;
    if ((cp >= 0x0c05 && cp <= 0x0c39) || (cp >= 0x0905 && cp <= 0x0939)) {
      w += 1.0;
    } else if (
      (cp >= 0x0c3e && cp <= 0x0c4c) ||
      cp === 0x0c02 ||
      cp === 0x0c03 ||
      (cp >= 0x093e && cp <= 0x094c) ||
      cp === 0x0902 ||
      cp === 0x0903
    ) {
      w +=
        cp === 0x0c3f ||
        cp === 0x0c41 ||
        cp === 0x0c43 ||
        cp === 0x093f ||
        cp === 0x0941 ||
        cp === 0x0943
          ? 0.2
          : 0.9;
    } else if (cp === 0x0c4d || cp === 0x094d) {
      w += 0.35;
    } else if (cp >= 0x41 && cp <= 0x1eff) {
      if ('āīūṝḹĀĪŪṜḸ'.includes(ch)) w += 1.85;
      else if ('aeiouṛḷēōAEIOUṚḶĒŌṁṃḥṀṂḤ'.includes(ch)) w += 1.0;
      else w += 0.5;
    }
  }
  return Math.max(1.0, w);
}

export function decodeWaveInk(base64: string): Uint8Array {
  if (!base64 || !base64.trim()) return new Uint8Array(0);
  try {
    return Uint8Array.from(atob(base64.trim()), (c) => c.charCodeAt(0));
  } catch {
    return new Uint8Array(0);
  }
}

export function computeWordTimings(
  sec: Section,
  levels: Uint8Array,
  scriptKey: 'te' | 'en' | 'sa',
): TimedWord[] {
  const phrases = sec.phrases || [];
  const dur = Math.max(0.2, sec.end - sec.time);
  const i0 = Math.floor(sec.time * 100);
  const i1 = Math.min(levels.length - 1, Math.ceil(sec.end * 100));

  let sStart = 0;
  let sEnd = dur;
  const valleys: Array<{ mid: number; start: number; end: number; score: number }> = [];

  if (i1 > i0 + 60) {
    let f = i0;
    while (f < i1 && levels[f] < 14) f++;
    if (f < i1) sStart = Math.max(0, (f - i0) / 100);
    let l = i1;
    while (l > f && levels[l] < 14) l--;
    if (l > f) sEnd = Math.min(dur, (l - i0 + 5) / 100);

    let runStart = -1;
    for (let k = i0 + 30; k <= i1 - 30; k++) {
      if (levels[k] < 16) {
        if (runStart < 0) runStart = k;
      } else {
        if (runStart >= 0 && k - runStart >= 10) {
          valleys.push({
            mid: ((runStart + k) / 2 - i0) / 100,
            start: (runStart - i0) / 100,
            end: (k - i0) / 100,
            score: k - runStart,
          });
        }
        runStart = -1;
      }
    }
  }

  const needSplits = Math.max(0, phrases.length - 1);
  let chosenValleys: typeof valleys = [];
  if (valleys.length === needSplits) {
    chosenValleys = valleys;
  } else if (valleys.length > needSplits && needSplits > 0) {
    chosenValleys = [...valleys]
      .sort((a, b) => b.score - a.score)
      .slice(0, needSplits)
      .sort((a, b) => a.mid - b.mid);
  }

  const spans: Array<[number, number]> = [];
  if (chosenValleys.length === needSplits && needSplits > 0) {
    let curStart = sStart;
    for (let p = 0; p < needSplits; p++) {
      const v = chosenValleys[p];
      spans.push([curStart, Math.max(curStart + 0.25, v.start)]);
      curStart = Math.min(sEnd - 0.25, v.end);
    }
    spans.push([curStart, Math.max(curStart + 0.25, sEnd)]);
  } else {
    const pWeights = phrases.map((ph) => moraWeight(getPhraseText(ph, scriptKey)));
    const tot = pWeights.reduce((a, b) => a + b, 0) || 1;
    let cur = sStart;
    const activeDur = Math.max(0.4, sEnd - sStart);
    for (let p = 0; p < phrases.length; p++) {
      const len = activeDur * (pWeights[p] / tot);
      spans.push([cur, cur + len]);
      cur += len;
    }
  }

  const words: TimedWord[] = [];
  for (let p = 0; p < phrases.length; p++) {
    const ph = phrases[p];
    const txt = getPhraseText(ph, scriptKey).trim();
    const rawTokens = txt.split(/\s+/).filter(Boolean);
    const [pStart, pEnd] = spans[p] || [0, dur];
    const pDur = Math.max(0.15, pEnd - pStart);

    const weights = rawTokens.map((tok) => (/^[।॥|,.;:!—–-]+$/.test(tok) ? 0 : moraWeight(tok)));
    const totW = weights.reduce((a, b) => a + b, 0) || 1;

    const f0 = Math.max(i0, Math.floor((sec.time + pStart) * 100));
    const f1 = Math.min(i1, Math.ceil((sec.time + pEnd) * 100));
    const cumE = [0];
    if (f1 > f0 + 2) {
      for (let f = f0; f < f1; f++) {
        cumE.push(cumE[cumE.length - 1] + Math.max(4, levels[f] || 0));
      }
    }
    const totE = cumE[cumE.length - 1];
    const mapFracToTime = (frac: number): number => {
      if (totE <= 0 || cumE.length < 3) return pStart + frac * pDur;
      const target = frac * totE;
      let k = 0;
      while (k + 1 < cumE.length && cumE[k + 1] < target) k++;
      const c0 = cumE[k];
      const c1 = cumE[Math.min(cumE.length - 1, k + 1)];
      const sub = c1 > c0 ? (target - c0) / (c1 - c0) : 0;
      return pStart + ((k + sub) / (cumE.length - 1)) * pDur;
    };

    let accW = 0;
    for (let ti = 0; ti < rawTokens.length; ti++) {
      const tok = rawTokens[ti];
      const isPunct = weights[ti] === 0;
      const tStart = mapFracToTime(accW / totW);
      accW += weights[ti];
      const tEnd = mapFracToTime(accW / totW);
      words.push({
        text: tok,
        line: ph.line,
        phraseIdx: p,
        isPunct,
        tStart,
        tEnd: isPunct ? tStart : Math.max(tStart + 0.08, tEnd),
      });
    }
  }

  return words;
}

export function resolveActiveScriptKey(
  displayScript: DisplayScript,
  lastSingleScript: 'te' | 'en',
): 'te' | 'en' | 'sa' {
  if (displayScript === 'en' || displayScript === 'sa') return displayScript;
  if (displayScript === 'both' && lastSingleScript === 'en') return 'en';
  return 'te';
}

export function groupSectionLines(
  sec: Section,
  scriptKey: 'te' | 'en' | 'sa',
): { speaker: string; lines: string[]; saLines: string[] } {
  const spParts: string[] = [];
  const lineMap = new Map<number, string[]>();
  const saMap = new Map<number, string[]>();
  for (const ph of sec.phrases || []) {
    const txt = getPhraseText(ph, scriptKey).trim();
    const saTxt = (ph.sa || ph.te || '').trim();
    if (ph.line === -1) {
      if (txt) spParts.push(txt);
    } else {
      const arr = lineMap.get(ph.line) || [];
      if (txt) arr.push(txt);
      lineMap.set(ph.line, arr);
      const sarr = saMap.get(ph.line) || [];
      if (saTxt) sarr.push(saTxt);
      saMap.set(ph.line, sarr);
    }
  }
  const keys = Array.from(lineMap.keys()).sort((a, b) => a - b);
  return {
    speaker: spParts.join(' '),
    lines: keys.map((k) => (lineMap.get(k) || []).join(' ')),
    saLines: keys.map((k) => (saMap.get(k) || []).join(' ')),
  };
}
