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
    // Adaptive quiet threshold per section (handles quiet Ch 1-18 and higher-floor Dhyana / Mahatmyam audio)
    const sample = Array.from(levels.slice(i0, i1 + 1)).sort((a, b) => a - b);
    const p5 = sample[Math.floor(sample.length * 0.05)] || 0;
    const p90 = sample[Math.floor(sample.length * 0.90)] || 200;
    const quietThr = Math.max(15, Math.min(54, Math.round(p5 + Math.max(8, (p90 - p5) * 0.08))));

    let f = i0;
    while (f < i1 && levels[f] < quietThr + 4) f++;
    if (f < i1) sStart = Math.max(0, (f - i0) / 100);
    let l = i1;
    while (l > f && levels[l] < quietThr + 4) l--;
    if (l > f) sEnd = Math.min(dur, (l - i0 + 5) / 100);

    const rawRuns: Array<{ rs: number; rk: number }> = [];
    let runStart = -1;
    for (let k = f + 25; k <= l - 25; k++) {
      if (levels[k] <= quietThr) {
        if (runStart < 0) runStart = k;
      } else {
        if (runStart >= 0 && k - runStart >= 6) {
          if (rawRuns.length && runStart - rawRuns[rawRuns.length - 1].rk <= 4) {
            rawRuns[rawRuns.length - 1].rk = k;
          } else {
            rawRuns.push({ rs: runStart, rk: k });
          }
        }
        runStart = -1;
      }
    }
    for (const { rs, rk } of rawRuns) {
      let sum = 0;
      for (let q = rs; q < rk; q++) sum += levels[q];
      const avg = sum / (rk - rs);
      const depth = Math.max(1, quietThr - avg);
      valleys.push({
        mid: ((rs + rk) / 2 - i0) / 100,
        start: (rs - i0) / 100,
        end: (rk - i0) / 100,
        score: (rk - rs) * (1 + depth / 25),
      });
    }
  }

  const pWeights = phrases.map((ph) => moraWeight(getPhraseText(ph, scriptKey)));
  const tot = pWeights.reduce((a, b) => a + b, 0) || 1;
  const activeDur = Math.max(0.4, sEnd - sStart);
  const needSplits = Math.max(0, phrases.length - 1);
  const cumExp: number[] = [];
  let accExpW = 0;
  for (let p = 0; p < needSplits; p++) {
    accExpW += pWeights[p];
    cumExp.push(sStart + activeDur * (accExpW / tot));
  }

  // Monotonic DP matching of expected phrase boundaries to real silence valleys (allows partial matches when minor pauses drop out)
  const matchedValleys: Array<(typeof valleys)[number] | null> = new Array(needSplits).fill(null);
  if (needSplits > 0 && valleys.length > 0) {
    const maxTol = Math.max(2.0, activeDur * 0.28);
    type DpRes = { score: number; picks: Array<[number, number]> };
    const memo = new Map<number, DpRes>();
    const solve = (bi: number, vi: number): DpRes => {
      if (bi >= needSplits) return { score: 0, picks: [] };
      const key = bi * 1000 + vi;
      const hit = memo.get(key);
      if (hit) return hit;
      let best = solve(bi + 1, vi);
      const isLineBoundary = phrases[bi].line !== phrases[bi + 1].line;
      for (let nv = vi; nv < valleys.length; nv++) {
        const v = valleys[nv];
        const dist = Math.abs(v.mid - cumExp[bi]);
        if (dist > maxTol) continue;
        const valGain = (isLineBoundary ? 18 : 10) + Math.min(60, v.score) - (dist / maxTol) * 26;
        if (valGain <= 0) continue;
        const sub = solve(bi + 1, nv + 1);
        if (valGain + sub.score > best.score) {
          best = { score: valGain + sub.score, picks: [[bi, nv], ...sub.picks] };
        }
      }
      memo.set(key, best);
      return best;
    };
    for (const [bi, nv] of solve(0, 0).picks) {
      matchedValleys[bi] = valleys[nv];
    }
  }

  const spans: Array<[number, number]> = new Array(phrases.length);
  let anchorStartIdx = 0;
  let anchorStartTime = sStart;
  for (let bi = 0; bi <= needSplits; bi++) {
    if (bi < needSplits && !matchedValleys[bi]) continue;
    const anchorEndTime = bi < needSplits ? matchedValleys[bi]!.start : sEnd;
    const subWeights = pWeights.slice(anchorStartIdx, bi + 1);
    const subTot = subWeights.reduce((a, b) => a + b, 0) || 1;
    const subDur = Math.max(0.25 * (bi + 1 - anchorStartIdx), anchorEndTime - anchorStartTime);
    let cur = anchorStartTime;
    for (let p = anchorStartIdx; p <= bi; p++) {
      const len = subDur * (pWeights[p] / subTot);
      spans[p] = [cur, cur + len];
      cur += len;
    }
    anchorStartIdx = bi + 1;
    anchorStartTime = bi < needSplits ? matchedValleys[bi]!.end : sEnd;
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
