import { ICONS } from './icons';
import type { Section } from './types';

export interface PracticeController {
  onSectionChange: (idx: number) => void;
  updateLanguage: (lang: 'en' | 'te') => void;
  getState: () => { isRecording: boolean };
}

export function initPracticeStudio(opts: {
  player: HTMLAudioElement;
  getSection: () => Section;
  getDecodedChapter: () => Promise<AudioBuffer>;
  getActiveRange?: () => { startSec: number; endSec: number; label: string; isLine: boolean };
  getVerseOnlyStart?: () => number | null;
  getUiLang: () => 'en' | 'te';
  getLabels: () => {
    recIdle: string;
    recStop: string;
    practiceReady: string;
  };
  formatTime: (sec: number) => string;
}): PracticeController {
  const recBtn = document.getElementById('recBtn') as HTMLButtonElement | null;
  const audioFileInput = document.getElementById('audioFileInput') as HTMLInputElement | null;
  const liveMeter = document.getElementById('liveMeter');
  const meterFill = document.getElementById('meterFill') as HTMLElement | null;
  const meterTime = document.getElementById('meterTime');
  const practiceMsg = document.getElementById('practiceMsg');
  const verifyPanel = document.getElementById('verifyPanel');
  const overallScoreEl = document.getElementById('overallScore');
  const scoreVerdictEl = document.getElementById('scoreVerdict');
  const tempoSummaryEl = document.getElementById('tempoSummary');
  const rhythmScoreEl = document.getElementById('rhythmScore');
  const acousticScoreEl = document.getElementById('acousticScore');
  const melodyScoreEl = document.getElementById('melodyScore');
  const compareCanvas = document.getElementById('compareCanvas') as HTMLCanvasElement | null;
  const padaRow = document.getElementById('padaRow');
  const tipsList = document.getElementById('tipsList');
  const playRefBtn = document.getElementById('playRefBtn') as HTMLButtonElement | null;
  const playMineBtn = document.getElementById('playMineBtn') as HTMLButtonElement | null;
  const playBothBtn = document.getElementById('playBothBtn') as HTMLButtonElement | null;

  if (!recBtn || !verifyPanel || !practiceMsg) {
    return {
      onSectionChange: () => {},
      updateLanguage: () => {},
      getState: () => ({ isRecording: false }),
    };
  }

  const SR = 16000;
  const FRAME_LEN = 400;
  const HOP = 160;
  const FFT_N = 512;
  const N_MEL = 26;
  const N_MFCC = 12;

  let isRecording = false;
  let mediaStream: MediaStream | null = null;
  let recAudioCtx: AudioContext | null = null;
  let recSource: MediaStreamAudioSourceNode | null = null;
  let recProcessor: ScriptProcessorNode | null = null;
  let recAnalyser: AnalyserNode | null = null;
  let recChunks: Float32Array[] = [];
  let recStartMs = 0;
  let recTimerId = 0;
  let meterRaf = 0;

  let userAudioUrl: string | null = null;
  let refClipUrl: string | null = null;
  const compareAudio = new Audio();

  interface CompareResult {
    overall: number;
    acousticScore: number;
    rhythmScore: number;
    melodyScore: number;
    hasMelody: boolean;
    durRatio: number;
    refDur: number;
    userDur: number;
    refEnergy: Float32Array;
    alignedEnergy: Float32Array;
    refPitch: Float32Array;
    alignedPitch: Float32Array;
    padas: Array<{ label: string; score: number; state: string }>;
    tips: string[];
  }
  let lastResult: CompareResult | null = null;

  const setMsg = (text: string, isWarn = false) => {
    practiceMsg.textContent = text;
    practiceMsg.classList.toggle('warn', isWarn);
  };

  const stopComparePlayback = () => {
    compareAudio.onended = null;
    compareAudio.pause();
  };

  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

  function resampleMono(audioBuffer: AudioBuffer, startSec: number, endSec: number): Float32Array {
    const srcRate = audioBuffer.sampleRate;
    const s0 = Math.max(0, Math.floor(startSec * srcRate));
    const s1 = Math.min(audioBuffer.length, Math.ceil(endSec * srcRate));
    const srcLen = Math.max(0, s1 - s0);
    if (!srcLen) return new Float32Array(0);
    const nCh = audioBuffer.numberOfChannels;
    const chs = Array.from({ length: nCh }, (_, c) => audioBuffer.getChannelData(c));
    const mono = new Float32Array(srcLen);
    for (let i = 0; i < srcLen; i++) {
      let sum = 0;
      for (let c = 0; c < nCh; c++) sum += chs[c][s0 + i];
      mono[i] = sum / nCh;
    }
    if (srcRate === SR) return mono;
    const outLen = Math.max(1, Math.round((srcLen * SR) / srcRate));
    const out = new Float32Array(outLen);
    const ratio = srcRate / SR;
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = mono[idx] || 0;
      const b = mono[Math.min(srcLen - 1, idx + 1)] || 0;
      out[i] = a + (b - a) * frac;
    }
    return out;
  }

  function trimSilence(samples: Float32Array): { trimmed: Float32Array; peak: number } {
    const win = 320;
    const step = 160;
    if (samples.length < win * 2) return { trimmed: samples, peak: 0 };
    const rmsList: number[] = [];
    for (let i = 0; i + win <= samples.length; i += step) {
      let s = 0;
      for (let k = 0; k < win; k++) {
        const v = samples[i + k];
        s += v * v;
      }
      rmsList.push(Math.sqrt(s / win));
    }
    const sorted = [...rmsList].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    if (p95 < 0.008) return { trimmed: new Float32Array(0), peak: p95 };
    const thresh = Math.max(0.007, p95 * 0.11);
    let first = 0;
    while (first < rmsList.length && rmsList[first] < thresh) first++;
    let last = rmsList.length - 1;
    while (last > first && rmsList[last] < thresh) last--;
    if (last <= first) return { trimmed: new Float32Array(0), peak: p95 };
    const padSamples = Math.round(0.08 * SR);
    const startIdx = Math.max(0, first * step - padSamples);
    const endIdx = Math.min(samples.length, last * step + win + padSamples);
    return { trimmed: samples.slice(startIdx, endIdx), peak: p95 };
  }

  const hamming = new Float32Array(FRAME_LEN);
  for (let i = 0; i < FRAME_LEN; i++) hamming[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME_LEN - 1));

  const fftRev = new Uint16Array(FFT_N);
  for (let i = 0; i < FFT_N; i++) {
    let x = i;
    let r = 0;
    for (let b = 0; b < 9; b++) {
      r = (r << 1) | (x & 1);
      x >>= 1;
    }
    fftRev[i] = r;
  }
  const cosTab = new Float32Array(FFT_N / 2);
  const sinTab = new Float32Array(FFT_N / 2);
  for (let i = 0; i < FFT_N / 2; i++) {
    cosTab[i] = Math.cos((2 * Math.PI * i) / FFT_N);
    sinTab[i] = Math.sin((2 * Math.PI * i) / FFT_N);
  }

  function fftPower512(frame: Float32Array, powerOut: Float32Array): void {
    const re = new Float32Array(FFT_N);
    const im = new Float32Array(FFT_N);
    for (let i = 0; i < FRAME_LEN; i++) re[fftRev[i]] = frame[i];
    for (let size = 2; size <= FFT_N; size <<= 1) {
      const half = size >> 1;
      const step = FFT_N / size;
      for (let i = 0; i < FFT_N; i += size) {
        for (let j = 0; j < half; j++) {
          const k = j * step;
          const tRe = re[i + j + half] * cosTab[k] + im[i + j + half] * sinTab[k];
          const tIm = im[i + j + half] * cosTab[k] - re[i + j + half] * sinTab[k];
          re[i + j + half] = re[i + j] - tRe;
          im[i + j + half] = im[i + j] - tIm;
          re[i + j] += tRe;
          im[i + j] += tIm;
        }
      }
    }
    const bins = FFT_N / 2 + 1;
    for (let b = 0; b < bins; b++) powerOut[b] = re[b] * re[b] + im[b] * im[b];
  }

  const hzToMel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
  const melToHz = (mel: number) => 700 * (Math.pow(10, mel / 2595) - 1);
  const melMin = hzToMel(150);
  const melMax = hzToMel(4800);
  const melPts = Array.from({ length: N_MEL + 2 }, (_, m) => melToHz(melMin + ((melMax - melMin) * m) / (N_MEL + 1)));
  const binPts = melPts.map((hz) => Math.floor(((FFT_N + 1) * hz) / SR));
  const melFilters = Array.from({ length: N_MEL }, (_, m) => {
    const f = new Float32Array(FFT_N / 2 + 1);
    const l = binPts[m];
    const c = binPts[m + 1];
    const r = binPts[m + 2];
    for (let k = l; k < c; k++) if (c > l) f[k] = (k - l) / (c - l);
    for (let k = c; k <= r; k++) if (r > c) f[k] = (r - k) / (r - c);
    return f;
  });
  const dctMat = Array.from({ length: N_MFCC }, (_, n) => {
    const k = n + 1;
    return Float32Array.from({ length: N_MEL }, (_, m) => Math.cos((Math.PI * k * (m + 0.5)) / N_MEL));
  });

  function estimatePitchHz(rawFrame: Float32Array, rms: number): number {
    if (rms < 0.012) return 0;
    const n = rawFrame.length;
    let mean = 0;
    for (let i = 0; i < n; i++) mean += rawFrame[i];
    mean /= n;
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) x[i] = rawFrame[i] - mean;
    const minLag = Math.floor(SR / 420);
    const maxLag = Math.min(Math.floor(SR / 75), Math.floor(n * 0.55));
    const diff = new Float32Array(maxLag + 1);
    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0;
      for (let j = 0; j < n - tau; j++) {
        const d = x[j] - x[j + tau];
        sum += d * d;
      }
      diff[tau] = sum;
    }
    const cmnd = new Float32Array(maxLag + 1);
    cmnd[0] = 1;
    let run = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      run += diff[tau];
      cmnd[tau] = run > 0 ? (diff[tau] * tau) / run : 1;
    }
    let bestTau = 0;
    let bestVal = 1;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmnd[tau] < bestVal) {
        bestVal = cmnd[tau];
        bestTau = tau;
      }
    }
    if (bestTau === 0 || bestVal > 0.34) return 0;
    const prev = cmnd[Math.max(minLag, bestTau - 1)];
    const curr = cmnd[bestTau];
    const nextVal = cmnd[Math.min(maxLag, bestTau + 1)];
    const denom = 2 * (2 * curr - prev - nextVal);
    const shift = denom !== 0 ? (prev - nextVal) / denom : 0;
    return SR / clamp(bestTau + clamp(shift, -0.5, 0.5), minLag, maxLag);
  }

  function extractFeatures(samples: Float32Array) {
    const nFrames = Math.max(1, Math.floor((samples.length - FRAME_LEN) / HOP) + 1);
    const mfccs: Float32Array[] = [];
    const energies = new Float32Array(nFrames);
    const pitchesHz = new Float32Array(nFrames);
    const preEmph = new Float32Array(samples.length);
    preEmph[0] = samples[0] || 0;
    for (let i = 1; i < samples.length; i++) preEmph[i] = samples[i] - 0.97 * samples[i - 1];

    const windowed = new Float32Array(FRAME_LEN);
    const power = new Float32Array(FFT_N / 2 + 1);
    const logMel = new Float32Array(N_MEL);

    for (let f = 0; f < nFrames; f++) {
      const off = f * HOP;
      let rmsSq = 0;
      for (let i = 0; i < FRAME_LEN; i++) {
        const s = samples[off + i] || 0;
        rmsSq += s * s;
        windowed[i] = (preEmph[off + i] || 0) * hamming[i];
      }
      const rms = Math.sqrt(rmsSq / FRAME_LEN);
      energies[f] = Math.log(1e-5 + rms);
      pitchesHz[f] = estimatePitchHz(samples.subarray(off, Math.min(samples.length, off + FRAME_LEN)), rms);

      fftPower512(windowed, power);
      for (let m = 0; m < N_MEL; m++) {
        let e = 0;
        const filt = melFilters[m];
        for (let b = 0; b < power.length; b++) if (filt[b] > 0) e += power[b] * filt[b];
        logMel[m] = Math.log(1e-7 + e);
      }
      const vec = new Float32Array(N_MFCC + 1);
      for (let k = 0; k < N_MFCC; k++) {
        let sum = 0;
        const row = dctMat[k];
        for (let m = 0; m < N_MEL; m++) sum += logMel[m] * row[m];
        vec[k] = sum;
      }
      mfccs.push(vec);
    }

    let eMin = Infinity;
    let eMax = -Infinity;
    let eMean = 0;
    for (let f = 0; f < nFrames; f++) {
      if (energies[f] < eMin) eMin = energies[f];
      if (energies[f] > eMax) eMax = energies[f];
      eMean += energies[f];
    }
    eMean /= nFrames;
    let eVar = 0;
    for (let f = 0; f < nFrames; f++) eVar += (energies[f] - eMean) ** 2;
    const eStd = Math.sqrt(eVar / nFrames) || 1;
    const normEnergy = new Float32Array(nFrames);
    const eRange = Math.max(1e-4, eMax - eMin);
    const activeFrames: number[] = [];
    for (let f = 0; f < nFrames; f++) {
      normEnergy[f] = (energies[f] - eMin) / eRange;
      if (normEnergy[f] > 0.25) activeFrames.push(f);
      const prevE = energies[Math.max(0, f - 1)];
      const nextE = energies[Math.min(nFrames - 1, f + 1)];
      mfccs[f][N_MFCC] = ((nextE - prevE) / (2 * eStd)) * 0.65;
    }

    // Channel normalize (CMVN) strictly across active speech frames so silence doesn't distort voice stats
    const cmvnFrames = activeFrames.length > 10 ? activeFrames : Array.from({ length: nFrames }, (_, idx) => idx);
    for (let k = 0; k < N_MFCC; k++) {
      let mean = 0;
      for (const f of cmvnFrames) mean += mfccs[f][k];
      mean /= cmvnFrames.length;
      let v = 0;
      for (const f of cmvnFrames) v += (mfccs[f][k] - mean) ** 2;
      const std = Math.sqrt(v / cmvnFrames.length) || 1;
      for (let f = 0; f < nFrames; f++) mfccs[f][k] = (mfccs[f][k] - mean) / std;
    }

    // Triangular 3-frame smoothing + unit-normalization for cosine spectral shape alignment
    const cosineVecs: Float32Array[] = new Array(nFrames);
    for (let f = 0; f < nFrames; f++) {
      const vec = new Float32Array(N_MFCC + 1);
      const f0 = Math.max(0, f - 1);
      const f1 = Math.min(nFrames - 1, f + 1);
      for (let k = 0; k < N_MFCC; k++) {
        vec[k] = (mfccs[f0][k] + 2 * mfccs[f][k] + mfccs[f1][k]) / 4;
      }
      vec[N_MFCC] = mfccs[f][N_MFCC];
      let norm = 0;
      for (let k = 0; k < vec.length; k++) norm += vec[k] * vec[k];
      norm = Math.sqrt(norm) || 1;
      for (let k = 0; k < vec.length; k++) vec[k] /= norm;
      cosineVecs[f] = vec;
    }

    const voicedSt: number[] = [];
    const semi = new Float32Array(nFrames);
    for (let f = 0; f < nFrames; f++) {
      if (pitchesHz[f] > 0) {
        const st = 12 * Math.log2(pitchesHz[f] / 100);
        semi[f] = st;
        voicedSt.push(st);
      } else {
        semi[f] = NaN;
      }
    }
    voicedSt.sort((a, b) => a - b);
    const medSt = voicedSt.length ? voicedSt[Math.floor(voicedSt.length / 2)] : 0;
    for (let f = 0; f < nFrames; f++) if (!Number.isNaN(semi[f])) semi[f] -= medSt;

    const smoothPitch = new Float32Array(nFrames);
    for (let f = 0; f < nFrames; f++) {
      if (Number.isNaN(semi[f])) {
        smoothPitch[f] = NaN;
        continue;
      }
      const nbrs: number[] = [];
      for (let d = -1; d <= 1; d++) {
        const v = semi[clamp(f + d, 0, nFrames - 1)];
        if (!Number.isNaN(v)) nbrs.push(v);
      }
      nbrs.sort((a, b) => a - b);
      smoothPitch[f] = nbrs[Math.floor(nbrs.length / 2)];
    }

    return { mfccs: cosineVecs, normEnergy, pitchSt: smoothPitch, durationSec: samples.length / SR };
  }

  function dtwAlign(refVecs: Float32Array[], userVecs: Float32Array[]) {
    const N = refVecs.length;
    const M = userVecs.length;
    const band = Math.max(Math.abs(N - M) + 20, Math.ceil(Math.max(N, M) * 0.42));
    const INF = 1e12;
    const cost = Array.from({ length: N }, () => new Float64Array(M).fill(INF));
    const ptr = Array.from({ length: N }, () => new Uint8Array(M));

    const dist = (a: Float32Array, b: Float32Array) => {
      let s = 0;
      for (let k = 0; k < a.length; k++) s += a[k] * b[k];
      return Math.max(0, 1 - s);
    };

    cost[0][0] = dist(refVecs[0], userVecs[0]);
    for (let i = 0; i < N; i++) {
      const expectedJ = (i / Math.max(1, N - 1)) * (M - 1);
      const jStart = Math.max(0, Math.floor(expectedJ - band));
      const jEnd = Math.min(M - 1, Math.ceil(expectedJ + band));
      for (let j = jStart; j <= jEnd; j++) {
        if (i === 0 && j === 0) continue;
        const d = dist(refVecs[i], userVecs[j]);
        const cDiag = i > 0 && j > 0 ? cost[i - 1][j - 1] : INF;
        const cUp = i > 0 ? cost[i - 1][j] : INF;
        const cLeft = j > 0 ? cost[i][j - 1] : INF;
        if (cDiag <= cUp && cDiag <= cLeft) {
          cost[i][j] = d + cDiag;
          ptr[i][j] = 1;
        } else if (cUp <= cLeft) {
          cost[i][j] = d + cUp;
          ptr[i][j] = 2;
        } else {
          cost[i][j] = d + cLeft;
          ptr[i][j] = 3;
        }
      }
    }

    const path: Array<{ i: number; j: number; d: number }> = [];
    let i = N - 1;
    let j = M - 1;
    while (i >= 0 && j >= 0) {
      const d = dist(refVecs[i], userVecs[j]);
      path.push({ i, j, d });
      if (i === 0 && j === 0) break;
      const p = ptr[i][j];
      if (p === 1) {
        i--;
        j--;
      } else if (p === 2) {
        i--;
      } else if (p === 3) {
        j--;
      } else {
        if (i > 0) i--;
        else j--;
      }
    }
    path.reverse();
    return path;
  }

  function pearsonCorr(xs: number[], ys: number[]): number {
    const n = xs.length;
    if (n < 3) return 0;
    let mx = 0;
    let my = 0;
    for (let k = 0; k < n; k++) {
      mx += xs[k];
      my += ys[k];
    }
    mx /= n;
    my /= n;
    let num = 0;
    let dx = 0;
    let dy = 0;
    for (let k = 0; k < n; k++) {
      const a = xs[k] - mx;
      const b = ys[k] - my;
      num += a * b;
      dx += a * a;
      dy += b * b;
    }
    const den = Math.sqrt(dx * dy);
    return den > 1e-8 ? num / den : 0;
  }

  function compareChants(refSamples: Float32Array, userSamples: Float32Array): CompareResult {
    const refFeat = extractFeatures(refSamples);
    const userFeat = extractFeatures(userSamples);
    const path = dtwAlign(refFeat.mfccs, userFeat.mfccs);
    const N = refFeat.mfccs.length;
    const M = userFeat.mfccs.length;

    let sumDist = 0;
    let activeCosSum = 0;
    let activeCosCnt = 0;
    let sumWarpErr = 0;
    const refE: number[] = [];
    const usrE: number[] = [];
    const refP: number[] = [];
    const usrP: number[] = [];
    let pitchAbsErr = 0;
    let pitchPairs = 0;

    const padaStats = Array.from({ length: 4 }, () => ({ sumCos: 0, cnt: 0, eR: [] as number[], eU: [] as number[] }));
    const alignedEnergy = new Float32Array(N);
    const alignedPitch = new Float32Array(N).fill(NaN);
    const alignedCounts = new Uint16Array(N);

    for (const step of path) {
      sumDist += step.d;
      const cosVal = 1 - step.d;
      const expJ = (step.i / Math.max(1, N - 1)) * (M - 1);
      sumWarpErr += Math.abs(step.j - expJ) / Math.max(1, M);
      const rEv = refFeat.normEnergy[step.i];
      const uEv = userFeat.normEnergy[step.j];
      refE.push(rEv);
      usrE.push(uEv);
      if (rEv > 0.25 && uEv > 0.25) {
        activeCosSum += cosVal;
        activeCosCnt++;
      }

      alignedEnergy[step.i] += uEv;
      alignedCounts[step.i] += 1;

      const rPv = refFeat.pitchSt[step.i];
      const uPv = userFeat.pitchSt[step.j];
      if (!Number.isNaN(rPv) && !Number.isNaN(uPv)) {
        refP.push(rPv);
        usrP.push(uPv);
        pitchAbsErr += Math.abs(rPv - uPv);
        pitchPairs++;
        alignedPitch[step.i] = uPv;
      }

      const q = Math.min(3, Math.floor((4 * step.i) / N));
      if (rEv > 0.22 || uEv > 0.22) {
        padaStats[q].sumCos += cosVal;
        padaStats[q].cnt += 1;
      }
      padaStats[q].eR.push(rEv);
      padaStats[q].eU.push(uEv);
    }

    for (let i = 0; i < N; i++) {
      if (alignedCounts[i] > 0) alignedEnergy[i] /= alignedCounts[i];
    }

    // Linearly-resampled envelope correlation measures Chandas/pause meter without letting DTW over-warp wrong words
    const linRefE: number[] = [];
    const linUsrE: number[] = [];
    for (let i = 0; i < N; i++) {
      linRefE.push(refFeat.normEnergy[i]);
      const jLin = Math.min(M - 1, Math.round((i / Math.max(1, N - 1)) * (M - 1)));
      linUsrE.push(userFeat.normEnergy[jLin]);
    }
    const linECorr = clamp(pearsonCorr(linRefE, linUsrE), 0, 1);
    const dtwECorr = clamp(pearsonCorr(refE, usrE), 0, 1);
    const activeCos = activeCosCnt > 0 ? activeCosSum / activeCosCnt : 1 - sumDist / path.length;

    const durRatio = userFeat.durationSec / Math.max(0.1, refFeat.durationSec);
    // Teachers accept steady slower/faster chanting within [0.72, 1.35]; only penalize skipping/extreme rush
    const durExcess = durRatio < 0.72 ? 0.72 - durRatio : durRatio > 1.35 ? durRatio - 1.35 : 0;
    const durPenalty = clamp(durExcess * 95, 0, 55);
    const meanWarpDev = sumWarpErr / path.length;
    const warpPenalty = clamp(Math.max(0, meanWarpDev - 0.05) * 260, 0, 35);

    const rhythmScore = Math.round(
      clamp(0.58 * (linECorr * 100) + 0.42 * (dtwECorr * 100) - durPenalty - warpPenalty * 0.5, 15, 99),
    );
    const cosPct = clamp(100 * (0.42 + activeCos * 0.72), 20, 99);
    const envPct = dtwECorr * 100;
    const meterGate = linECorr >= 0.62 ? 1 : 0.65 + (linECorr / 0.62) * 0.35;
    const acousticScore = Math.round(clamp((0.55 * cosPct + 0.45 * envPct) * meterGate, 18, 99));

    let melodyScore = 0;
    const hasMelody = pitchPairs >= 12;
    if (hasMelody) {
      const mae = pitchAbsErr / pitchPairs;
      const pCorr = clamp((pearsonCorr(refP, usrP) + 0.25) / 1.25, 0, 1);
      const maeScore = clamp(100 * (1 - Math.max(0, mae - 1.6) / 4.5), 25, 99);
      melodyScore = Math.round(clamp(0.60 * maeScore + 0.40 * (pCorr * 100), 25, 99));
    } else {
      melodyScore = rhythmScore;
    }

    const overall = Math.round(0.45 * rhythmScore + 0.43 * acousticScore + 0.12 * melodyScore);

    const padas = padaStats.map((ps, idx) => {
      if (!ps.cnt && ps.eR.length < 3) return { label: `Pada ${idx + 1}`, score: 50, state: 'warn' };
      const c = ps.cnt ? ps.sumCos / ps.cnt : 0.3;
      const ec = clamp(pearsonCorr(ps.eR, ps.eU), 0, 1);
      const cPct = clamp(100 * (0.42 + c * 0.72), 20, 99);
      const sc = Math.round(clamp((0.48 * cPct + 0.52 * (ec * 100)) * meterGate, 18, 99));
      const state = sc >= 75 ? 'good' : sc >= 55 ? 'warn' : 'low';
      return { label: `Pada ${idx + 1}`, score: sc, state };
    });

    const tips: string[] = [];
    const pctTempo = Math.round((durRatio - 1) * 100);
    if (durRatio >= 0.75 && durRatio <= 1.32) {
      tips.push(
        Math.abs(pctTempo) <= 10
          ? `Pacing matched the teacher well (${userFeat.durationSec.toFixed(1)}s vs ${refFeat.durationSec.toFixed(1)}s).`
          : `Steady Chandas pacing at your own comfortable speed (${userFeat.durationSec.toFixed(1)}s vs ${refFeat.durationSec.toFixed(1)}s).`,
      );
    } else if (durRatio < 0.75) {
      tips.push(`Chanted ~${Math.abs(pctTempo)}% faster than the teacher (${userFeat.durationSec.toFixed(1)}s vs ${refFeat.durationSec.toFixed(1)}s) — hold long vowels (దీర్ఘాక్షరాలు) and line pauses clearly.`);
    } else {
      tips.push(`Chanted ~${pctTempo}% slower than the teacher (${userFeat.durationSec.toFixed(1)}s vs ${refFeat.durationSec.toFixed(1)}s) — check for extra long pauses.`);
    }

    const weakest = padas.reduce((min, p) => (p.score < min.score ? p : min), padas[0]);
    if (weakest.score < 72) {
      tips.push(`${weakest.label} had the largest drift (${weakest.score}%) — replay the loop and focus on that quarter.`);
    } else {
      tips.push('All four sections stayed well aligned in meter and pronunciation clarity.');
    }

    if (hasMelody && melodyScore < 65) {
      tips.push('Tone contour drifted noticeably; try keeping a steady voice and matching the cadence at line endings.');
    }

    return {
      overall,
      acousticScore,
      rhythmScore,
      melodyScore,
      hasMelody,
      durRatio,
      refDur: refFeat.durationSec,
      userDur: userFeat.durationSec,
      refEnergy: refFeat.normEnergy,
      alignedEnergy,
      refPitch: refFeat.pitchSt,
      alignedPitch,
      padas,
      tips,
    };
  }

  function drawComparison(res: CompareResult): void {
    if (!compareCanvas) return;
    const ctx = compareCanvas.getContext('2d');
    if (!ctx) return;
    const width = compareCanvas.clientWidth || 440;
    const height = compareCanvas.clientHeight || 122;
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    compareCanvas.width = Math.round(width * scale);
    compareCanvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const N = res.refEnergy.length;
    const topH = height * 0.56;
    const botTop = height * 0.62;
    const botH = height * 0.34;

    ctx.strokeStyle = '#e6ddce';
    ctx.lineWidth = 1;
    for (let q = 1; q < 4; q++) {
      const qx = (q / 4) * width;
      ctx.beginPath();
      ctx.moveTo(qx, 4);
      ctx.lineTo(qx, height - 4);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(0, topH);
    for (let i = 0; i < N; i++) {
      const x = (i / Math.max(1, N - 1)) * width;
      const y = topH - res.refEnergy[i] * (topH - 10);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, topH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(54, 71, 60, 0.14)';
    ctx.fill();

    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const x = (i / Math.max(1, N - 1)) * width;
      const y = topH - res.refEnergy[i] * (topH - 10);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#36473c';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const x = (i / Math.max(1, N - 1)) * width;
      const y = topH - res.alignedEnergy[i] * (topH - 10);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#bf6b28';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    const midY = botTop + botH / 2;
    ctx.strokeStyle = '#ece3d5';
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();

    const drawPitch = (arr: Float32Array, color: string) => {
      ctx.beginPath();
      let penDown = false;
      for (let i = 0; i < N; i++) {
        const v = arr[i];
        if (Number.isNaN(v)) {
          penDown = false;
          continue;
        }
        const x = (i / Math.max(1, N - 1)) * width;
        const y = midY - clamp(v, -6, 6) * (botH / 13);
        if (!penDown) {
          ctx.moveTo(x, y);
          penDown = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };
    drawPitch(res.refPitch, '#36473c88');
    drawPitch(res.alignedPitch, '#733c4e');
  }

  function encodeWavBlob(samples: Float32Array): Blob {
    const bytes = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(bytes);
    const tag = (o: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
    };
    tag(0, 'RIFF');
    view.setUint32(4, bytes.byteLength - 8, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, SR, true);
    view.setUint32(28, SR * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    tag(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    let off = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = clamp(samples[i], -1, 1);
      view.setInt16(off, Math.round(s * (s < 0 ? 32768 : 32767)), true);
      off += 2;
    }
    return new Blob([bytes], { type: 'audio/wav' });
  }

  async function verifyUserSamples(rawSamples: Float32Array, rawRate: number): Promise<void> {
    setMsg('Analyzing rhythm, phonetic alignment, and swara contour…');
    try {
      const chBuf = await opts.getDecodedChapter();
      const sec = opts.getSection();
      const activeRange = opts.getActiveRange ? opts.getActiveRange() : { startSec: sec.time, endSec: sec.end, label: sec.label, isLine: false };
      let refRaw = resampleMono(chBuf, activeRange.startSec, activeRange.endSec);
      let { trimmed: refTrimmed } = trimSilence(refRaw);

      let user16 = rawSamples;
      if (rawRate !== SR) {
        const outLen = Math.max(1, Math.round((rawSamples.length * SR) / rawRate));
        user16 = new Float32Array(outLen);
        const ratio = rawRate / SR;
        for (let i = 0; i < outLen; i++) {
          const pos = i * ratio;
          const idx = Math.floor(pos);
          const frac = pos - idx;
          user16[i] =
            (rawSamples[idx] || 0) +
            ((rawSamples[Math.min(rawSamples.length - 1, idx + 1)] || 0) - (rawSamples[idx] || 0)) * frac;
        }
      }
      const { trimmed: userTrimmed } = trimSilence(user16);
      if (userTrimmed.length < SR * 0.6) {
        verifyPanel!.classList.remove('show');
        setMsg('No clear chanting detected (too short or too quiet). Try reciting closer to the microphone.', true);
        return;
      }

      let res = compareChants(refTrimmed, userTrimmed);
      // If section has a speaker prefix (e.g. 'Sri Bhagavan uvaca') and student skipped it, match verse body cleanly
      if (!activeRange.isLine && opts.getVerseOnlyStart) {
        const vStart = opts.getVerseOnlyStart();
        if (vStart !== null && vStart > activeRange.startSec + 0.5 && vStart < activeRange.endSec - 0.8) {
          const vRaw = resampleMono(chBuf, vStart, activeRange.endSec);
          const { trimmed: vTrimmed } = trimSilence(vRaw);
          if (vTrimmed.length > SR * 0.6) {
            const vRes = compareChants(vTrimmed, userTrimmed);
            if (vRes.overall > res.overall) {
              res = vRes;
              refTrimmed = vTrimmed;
            }
          }
        }
      }

      if (userAudioUrl) URL.revokeObjectURL(userAudioUrl);
      userAudioUrl = URL.createObjectURL(encodeWavBlob(userTrimmed));
      if (refClipUrl) URL.revokeObjectURL(refClipUrl);
      refClipUrl = URL.createObjectURL(encodeWavBlob(refTrimmed));

      lastResult = res;

      if (overallScoreEl) {
        overallScoreEl.textContent = res.overall + '%';
        overallScoreEl.className = 'score-num ' + (res.overall >= 76 ? '' : res.overall >= 58 ? 'mid' : 'low');
      }
      if (scoreVerdictEl) {
        scoreVerdictEl.textContent =
          res.overall >= 90
            ? 'Excellent chanting!'
            : res.overall >= 78
              ? 'Well chanted! Good clarity & meter'
              : res.overall >= 62
                ? 'Good — minor refinement'
                : res.overall >= 48
                  ? 'Fair — practice pacing & pauses'
                  : 'Low match — listen & retry';
      }
      if (tempoSummaryEl) tempoSummaryEl.textContent = `You: ${res.userDur.toFixed(1)}s · Teacher: ${res.refDur.toFixed(1)}s`;
      if (rhythmScoreEl) rhythmScoreEl.textContent = res.rhythmScore + '%';
      if (acousticScoreEl) acousticScoreEl.textContent = res.acousticScore + '%';
      if (melodyScoreEl) melodyScoreEl.textContent = res.hasMelody ? res.melodyScore + '%' : 'N/A';

      if (padaRow) {
        padaRow.replaceChildren();
        for (const p of res.padas) {
          const chip = document.createElement('div');
          chip.className = 'pada-chip ' + p.state;
          chip.innerHTML = `<span>${p.label}</span><b>${p.score}%</b>`;
          padaRow.append(chip);
        }
      }

      if (tipsList) {
        tipsList.replaceChildren();
        for (const tip of res.tips) {
          const li = document.createElement('li');
          li.textContent = tip;
          tipsList.append(li);
        }
      }

      verifyPanel!.classList.add('show');
      drawComparison(res);
      setMsg(`Verified ${activeRange.label}. Use "Teacher → Mine" below to hear both side by side.`);
    } catch (err) {
      const rawMsg = (err as Error)?.message || String(err);
      const hint =
        location.protocol === 'file:'
          ? 'Browser security blocks reading chapter audio on local file:// pages. Open the live site (https://) or serve over http://localhost to verify chanting.'
          : !navigator.onLine && /fetch|network|load/i.test(rawMsg)
            ? 'You are offline and this chapter audio is not cached yet. Open or save chapters offline while connected, then retry.'
            : 'Verification failed: ' + rawMsg;
      setMsg(hint, true);
    }
  }

  async function startRecording(): Promise<void> {
    stopComparePlayback();
    opts.player.pause();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const fileHint =
        location.protocol === 'file:'
          ? 'Microphone recording is blocked on file:// URLs in this browser. Open the live site (https://) or serve the folder over http://localhost.'
          : 'Microphone API is unavailable in this browser.';
      setMsg(fileHint, true);
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      recAudioCtx = new AC();
      if (recAudioCtx.state === 'suspended') await recAudioCtx.resume();
      recSource = recAudioCtx.createMediaStreamSource(mediaStream);
      recAnalyser = recAudioCtx.createAnalyser();
      recAnalyser.fftSize = 1024;
      recProcessor = recAudioCtx.createScriptProcessor(4096, 1, 1);
      recChunks = [];
      recProcessor.onaudioprocess = (e) => {
        if (!isRecording) return;
        recChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      };
      recSource.connect(recAnalyser);
      recAnalyser.connect(recProcessor);
      recProcessor.connect(recAudioCtx.destination);

      isRecording = true;
      recStartMs = Date.now();
      recBtn!.classList.add('recording');
      recBtn!.innerHTML = opts.getLabels().recStop;
      liveMeter?.classList.add('active');
      setMsg(
        opts.getUiLang() === 'te'
          ? 'వింటున్నాము… ఇప్పుడు శ్లోకాన్ని పఠించి "ఆపి సరిచూడు" నొక్కండి.'
          : 'Listening… Chant the shloka now, then press "Stop & Verify".',
      );

      const timeBuf = new Float32Array(recAnalyser.fftSize);
      const tickMeter = () => {
        if (!isRecording || !recAnalyser) return;
        recAnalyser.getFloatTimeDomainData(timeBuf);
        let sum = 0;
        for (let i = 0; i < timeBuf.length; i++) sum += timeBuf[i] * timeBuf[i];
        const rms = Math.sqrt(sum / timeBuf.length);
        if (meterFill) meterFill.style.width = Math.min(100, Math.round(rms * 450)) + '%';
        meterRaf = requestAnimationFrame(tickMeter);
      };
      tickMeter();

      recTimerId = window.setInterval(() => {
        const sec = Math.floor((Date.now() - recStartMs) / 1000);
        if (meterTime) meterTime.textContent = opts.formatTime(sec);
        if (sec >= 75) void stopRecording(true);
      }, 250);
    } catch (err) {
      const e = err as Error;
      const msg =
        e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError'
          ? location.protocol === 'file:'
            ? 'Microphone permission was blocked on file://. Open via http://localhost to enable live recording, or use "or test audio file".'
            : 'Microphone permission denied. Allow mic access in browser settings and retry.'
          : 'Could not access microphone: ' + e.message;
      setMsg(msg, true);
    }
  }

  async function stopRecording(shouldVerify = true): Promise<void> {
    if (!isRecording) return;
    isRecording = false;
    clearInterval(recTimerId);
    cancelAnimationFrame(meterRaf);
    recBtn!.classList.remove('recording');
    recBtn!.innerHTML = opts.getLabels().recIdle;
    liveMeter?.classList.remove('active');
    if (meterFill) meterFill.style.width = '0%';
    if (meterTime) meterTime.textContent = '0:00';

    const rate = recAudioCtx ? recAudioCtx.sampleRate : 48000;
    try {
      recProcessor?.disconnect();
      recSource?.disconnect();
      recAnalyser?.disconnect();
    } catch {}
    if (mediaStream) mediaStream.getTracks().forEach((tr) => tr.stop());
    if (recAudioCtx) await recAudioCtx.close().catch(() => {});
    mediaStream = null;
    recAudioCtx = null;
    recProcessor = null;
    recSource = null;
    recAnalyser = null;

    if (!shouldVerify) return;
    const total = recChunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(total);
    let pos = 0;
    for (const c of recChunks) {
      merged.set(c, pos);
      pos += c.length;
    }
    recChunks = [];
    await verifyUserSamples(merged, rate);
  }

  recBtn.onclick = () => {
    if (isRecording) void stopRecording(true);
    else void startRecording();
  };

  if (audioFileInput) {
    audioFileInput.onchange = async (e) => {
      const target = e.target as HTMLInputElement;
      const file = target.files?.[0];
      audioFileInput.value = '';
      if (!file) return;
      stopComparePlayback();
      opts.player.pause();
      setMsg(`Decoding "${file.name}"…`);
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        let buf: AudioBuffer;
        try {
          buf = await ctx.decodeAudioData(await file.arrayBuffer());
        } finally {
          await ctx.close().catch(() => {});
        }
        const mono = new Float32Array(buf.length);
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const data = buf.getChannelData(c);
          for (let i = 0; i < buf.length; i++) mono[i] += data[i] / buf.numberOfChannels;
        }
        await verifyUserSamples(mono, buf.sampleRate);
      } catch (err) {
        setMsg('Could not decode audio file: ' + ((err as Error)?.message || String(err)), true);
      }
    };
  }

  if (playRefBtn) {
    playRefBtn.onclick = () => {
      if (!refClipUrl) return;
      stopComparePlayback();
      opts.player.pause();
      compareAudio.src = refClipUrl;
      compareAudio.play().catch(() => {});
    };
  }
  if (playMineBtn) {
    playMineBtn.onclick = () => {
      if (!userAudioUrl) return;
      stopComparePlayback();
      opts.player.pause();
      compareAudio.src = userAudioUrl;
      compareAudio.play().catch(() => {});
    };
  }
  if (playBothBtn) {
    playBothBtn.onclick = () => {
      if (!refClipUrl || !userAudioUrl) return;
      stopComparePlayback();
      opts.player.pause();
      compareAudio.src = refClipUrl;
      compareAudio.onended = () => {
        compareAudio.onended = null;
        compareAudio.src = userAudioUrl!;
        compareAudio.play().catch(() => {});
      };
      compareAudio.play().catch(() => {});
    };
  }

  window.addEventListener('resize', () => {
    if (lastResult && verifyPanel.classList.contains('show')) drawComparison(lastResult);
  });

  // Expose legacy practice button labels check compatibility
  void ICONS;

  return {
    onSectionChange: () => {
      stopComparePlayback();
      if (isRecording) void stopRecording(false);
      verifyPanel.classList.remove('show');
      lastResult = null;
      if (userAudioUrl) {
        URL.revokeObjectURL(userAudioUrl);
        userAudioUrl = null;
      }
      if (refClipUrl) {
        URL.revokeObjectURL(refClipUrl);
        refClipUrl = null;
      }
      setMsg(opts.getLabels().practiceReady);
    },
    updateLanguage: () => {
      recBtn.innerHTML = isRecording ? opts.getLabels().recStop : opts.getLabels().recIdle;
      if (!verifyPanel.classList.contains('show') && !isRecording) {
        setMsg(opts.getLabels().practiceReady);
      }
    },
    getState: () => ({ isRecording }),
  };
}
