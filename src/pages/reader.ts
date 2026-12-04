import { MODES, findChapterMeta, getAudioUrlForVoice, hasVoiceVariant } from '../lib/chapters-meta';
import { ICONS } from '../lib/icons';
import { setupServiceWorkerAutoUpdate } from '../lib/sw-register';
import { renderWbwChips } from '../lib/pada-artha';
import {
  getBookmarks,
  getSavedReadScale,
  getSavedReaderBookPos,
  getSavedShowWbw,
  getSavedTheme,
  getSavedUiMode,
  getSavedVoice,
  setBookmarkNote,
  setSavedReadScale,
  setSavedReaderBookPos,
  setSavedShowWbw,
  setSavedTheme,
  setSavedUiMode,
  setSavedVoice,
  upsertBookmarkWithNote,
  writeBookmarks,
} from '../lib/storage';
import type { BookChapterEntry, Section, UiLang, UiMode, VoiceGender, WordGloss } from '../lib/types';
import { foldSearchText } from '../lib/word-align';

declare global {
  interface Window {
    __GITA_BOOK__?: BookChapterEntry[];
    __GITA_WORDS__?: Record<string, WordGloss[][]>;
  }
}

const I18N = {
  en: {
    docFull: 'Bhagavad Gita · Complete Sacred Book Edition',
    brandTitle: 'BHAGAVAD GITA',
    brandFull: 'Complete Sacred Book',
    brandCh: 'Chapter Reading Edition',
    backLink: 'Library',
    langMenuHead: 'Language & Shloka Default',
    modeEnTeTitle: 'English + తెలుగు (Default)',
    modeEnTeSub: 'English menus · Telugu shlokas',
    modeTeTeTitle: 'తెలుగు (Pure Telugu)',
    modeTeTeSub: 'తెలుగు మెనూ · తెలుగు శ్లోకాలు',
    modeEnEnTitle: 'English (IAST)',
    modeEnEnSub: 'English menus · English IAST shlokas',
    fullEyebrow: 'COMPLETE SACRED BOOK EDITION',
    fullTitle: 'Bhagavad Gita',
    fullDesc: 'Dhyana Shlokas, Chapters 1–18, and Gita Mahatmyam in continuous reading order with meanings.',
    fullStats: '<b>18</b> Chapters · <b>700</b> Verses',
    lblScript: 'Script',
    lblMeaning: 'Study',
    lblStudyLang: 'Lang',
    lblVoice: 'Voice',
    voiceMale: 'Male',
    voiceFemale: 'Female',
    voiceToastMale: 'Reciter voice: Male',
    voiceToastFemale: 'Reciter voice: Female (streams online)',
    femaleOfflineToast: 'Female voice streams online only. Switch to Male voice for offline playback.',
    bothBtn: 'Both',
    mOffBtn: 'Off',
    meaningBtn: 'Meaning',
    wbwBtn: 'Words',
    wbwTitle: 'Pada-Artha · Word meanings',
    meanPrefixTe: 'తాత్పర్యం:',
    meanPrefixEn: 'Meaning:',
    searchPlaceholder: 'Search shloka (e.g. 12.13)…',
    printPdf: 'PDF / Print',
    topLabel: 'Top',
    noResults: 'No matching shlokas found.',
    listenAudioPrefix: 'Listen: ',
    resumeBook: 'Resume reading: Ch ',
    savedTip: 'Saved to bookmarks',
    removedTip: 'Removed from bookmarks',
    copiedTip: 'Verse copied to clipboard',
    saveLabel: 'Save',
    shareLabel: 'Share',
    noteLabel: 'Note',
    saveNoteLabel: 'Save Note',
    noteSaved: 'Personal note saved',
    notePlaceholder: 'Write a personal reflection or memorization note…',
    playLabel: 'Play',
    pauseLabel: 'Pause',
    listenLabel: 'Studio',
    themeDark: 'Switch to candlelight dark theme',
    themeLight: 'Switch to warm light theme',
    footerLeft: 'BHAGAVAD GITA · READING EDITION',
    footerRight: 'READ · CONTEMPLATE · LIVE',
    jumpBookBtn: 'Jump to Chapter',
    allChaptersOpt: 'All Chapters (Complete Book)',
  },
  te: {
    docFull: 'భగవద్గీత · సంపూర్ణ పుస్తక పఠనం',
    brandTitle: 'భగవద్గీత',
    brandFull: 'సంపూర్ణ పుస్తక పఠనం',
    brandCh: 'అధ్యాయ పఠనం',
    backLink: 'అధ్యాయాలు',
    langMenuHead: 'భాష & డిఫాల్ట్ శ్లోక లిపి',
    modeEnTeTitle: 'English + తెలుగు',
    modeEnTeSub: 'ఇంగ్లీష్ మెనూ · తెలుగు శ్లోకాలు',
    modeTeTeTitle: 'తెలుగు (పూర్తి తెలుగు)',
    modeTeTeSub: 'తెలుగు మెనూ · తెలుగు శ్లోకాలు',
    modeEnEnTitle: 'English (IAST)',
    modeEnEnSub: 'ఇంగ్లీష్ మెనూ · రోమన్ IAST శ్లోకాలు',
    fullEyebrow: 'సంపూర్ణ పుస్తక పఠన సంకలనం',
    fullTitle: 'శ్రీమద్భగవద్గీత',
    fullDesc: 'ధ్యాన శ్లోకాలు, అష్టాదశాధ్యాయాలు (700 శ్లోకాలు) మరియు గీతా మాహాత్మ్యము తాత్పర్యాలతో ఒకే గ్రంథంగా.',
    fullStats: '<b>18</b> అధ్యాయాలు · <b>700</b> శ్లోకాలు',
    lblScript: 'లిపి',
    lblMeaning: 'అధ్యయనం',
    lblStudyLang: 'భాష',
    lblVoice: 'స్వరం',
    voiceMale: 'పురుష',
    voiceFemale: 'స్త్రీ',
    voiceToastMale: 'పఠన స్వరం: పురుష స్వరం',
    voiceToastFemale: 'పఠన స్వరం: స్త్రీ స్వరం (ఆన్‌లైన్)',
    femaleOfflineToast: 'స్త్రీ స్వరం ఆన్‌లైన్‌లో మాత్రమే వినబడుతుంది. ఆఫ్‌లైన్ కోసం పురుష స్వరం ఎంచుకోండి.',
    bothBtn: 'రెండూ',
    mOffBtn: 'వద్దు',
    meaningBtn: 'తాత్పర్యం',
    wbwBtn: 'పదార్థాలు',
    wbwTitle: 'పదార్థాలు · Word meanings',
    meanPrefixTe: 'తాత్పర్యం:',
    meanPrefixEn: 'Meaning:',
    searchPlaceholder: 'శ్లోకం వెతకండి (12.13)…',
    printPdf: 'PDF / ప్రింట్',
    topLabel: 'పైకి',
    noResults: 'సరిపోయే శ్లోకాలు కనిపించలేదు.',
    listenAudioPrefix: 'శ్రవణం: ',
    resumeBook: 'చదివిన చోటికి: అ. ',
    savedTip: 'బుక్‌మార్క్‌లో సేవ్ అయింది',
    removedTip: 'బుక్‌మార్క్ తొలగించబడింది',
    copiedTip: 'శ్లోకం కాపీ అయింది',
    saveLabel: 'సేవ్',
    shareLabel: 'షేర్',
    noteLabel: 'నోట్',
    saveNoteLabel: 'నోట్ సేవ్',
    noteSaved: 'మీ నోట్ సేవ్ అయింది',
    notePlaceholder: 'మీ వ్యక్తిగత వ్యాఖ్య వ్రాయండి…',
    playLabel: 'వినండి',
    pauseLabel: 'ఆపు',
    listenLabel: 'స్టూడియో',
    themeDark: 'రాత్రి మోడ్‌కు మార్చండి',
    themeLight: 'వెలుగు మోడ్‌కు మార్చండి',
    footerLeft: 'భగవద్గీత · పఠన సంకలనం',
    footerRight: 'పఠించండి · మననం చేయండి',
    jumpBookBtn: 'అధ్యాయానికి వెళ్ళండి',
    allChaptersOpt: 'అన్ని అధ్యాయాలు (సంపూర్ణ గ్రంథం)',
  },
};

function readReaderMeanOpt(uiMode: UiMode): 'te' | 'en' | 'off' {
  try {
    const s = localStorage.getItem('gita_reader_mopt');
    if (s === 'te' || s === 'en' || s === 'off') return s;
  } catch {}
  return uiMode === 'en-en' ? 'en' : 'te';
}

export function initReaderPage(): void {
  const BOOK_DATA = window.__GITA_BOOK__ || [];
  const WORDS_DATA = window.__GITA_WORDS__ || {};
  if (!BOOK_DATA.length) return;

  let uiMode: UiMode = getSavedUiMode();
  let uiLang: UiLang = MODES[uiMode].ui;
  let displayScript: 'te' | 'en' | 'sa' | 'both' = MODES[uiMode].script;
  let lastSingleScript: 'te' | 'en' = displayScript === 'en' ? 'en' : 'te';
  const savedMopt = readReaderMeanOpt(uiMode);
  let meaningLang: 'te' | 'en' = savedMopt === 'off' ? (uiMode === 'en-en' ? 'en' : 'te') : savedMopt;
  let showMeaning: boolean = savedMopt !== 'off';
  let showWbw: boolean = savedMopt === 'off' ? false : getSavedShowWbw();
  let readScale: number = Math.max(0.85, Math.min(1.35, getSavedReadScale()));
  let voice: VoiceGender = getSavedVoice();

  const urlParams = new URLSearchParams(location.search);
  const qCh = urlParams.get('ch');
  const qShlokaRaw = urlParams.get('shloka');
  let initialShlokaIdx: number | null =
    qShlokaRaw !== null && Number.isFinite(parseInt(qShlokaRaw, 10)) ? Math.max(0, parseInt(qShlokaRaw, 10)) : null;
  const isChapterMode = qCh !== null;
  let currentChNum = isChapterMode ? Math.max(0, Math.min(BOOK_DATA.length - 1, parseInt(qCh || '0', 10) || 0)) : 1;

  const themeBtn = document.getElementById('themeBtn') as HTMLButtonElement | null;
  const langBtn = document.getElementById('langBtn') as HTMLButtonElement;
  const langMenu = document.getElementById('langMenu')!;
  const langBtnLabel = document.getElementById('langBtnLabel')!;
  const langOpts = [...document.querySelectorAll<HTMLElement>('.lang-opt')];
  const backLink = document.getElementById('backLink') as HTMLAnchorElement;
  const listenChLink = document.getElementById('listenChLink') as HTMLAnchorElement;
  const resumeBookBtn = document.getElementById('resumeBookBtn') as HTMLButtonElement;
  const scriptBtns = [...document.querySelectorAll<HTMLButtonElement>('.rscript-btn')];
  const moptBtns = [...document.querySelectorAll<HTMLButtonElement>('.mopt-btn')];
  const voiceBtns = [...document.querySelectorAll<HTMLButtonElement>('.rvoice-btn')];
  const rdrStudyBtns = [...document.querySelectorAll<HTMLButtonElement>('.rdr-study-btn')];
  const chPickBtn = document.getElementById('chPickBtn') as HTMLButtonElement;
  const chPickMenu = document.getElementById('chPickMenu')!;
  const bookSearch = document.getElementById('bookSearch') as HTMLInputElement;
  const fontDownBtn = document.getElementById('fontDownBtn') as HTMLButtonElement;
  const fontUpBtn = document.getElementById('fontUpBtn') as HTMLButtonElement;
  const fontVal = document.getElementById('fontVal')!;
  const printBtn = document.getElementById('printBtn') as HTMLButtonElement;
  const bookRoot = document.getElementById('bookRoot')!;
  const bookPager = document.getElementById('bookPager')!;
  const prevChBtn = document.getElementById('prevChBtn') as HTMLButtonElement;
  const nextChBtn = document.getElementById('nextChBtn') as HTMLButtonElement;
  const topBtn = document.getElementById('topBtn') as HTMLButtonElement;
  const toastEl = document.getElementById('toast')!;
  const readerPlayer = document.getElementById('readerPlayer') as HTMLAudioElement | null;

  let toastTimer = 0;
  let activePlayKey: string | null = null;
  let activePlayCh: BookChapterEntry | null = null;
  let activePlaySec: Section | null = null;
  let activePlayStopAt = 0;
  let activePlayBtn: HTMLButtonElement | null = null;
  let activePlayEntry: HTMLElement | null = null;

  const t = <K extends keyof (typeof I18N)['en']>(key: K) => I18N[uiLang][key] || I18N.en[key];
  const resolveSk = (): 'te' | 'en' | 'sa' =>
    displayScript === 'en' || displayScript === 'sa'
      ? displayScript
      : displayScript === 'both' && lastSingleScript === 'en'
        ? 'en'
        : 'te';

  function showToast(msg: string): void {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function applyTheme(dark: boolean, persist = true): void {
    if (dark) document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    const mc = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (mc) mc.content = dark ? '#171311' : '#562b38';
    if (themeBtn) {
      themeBtn.innerHTML = dark ? ICONS.sun : ICONS.moon;
      themeBtn.setAttribute('aria-pressed', String(dark));
      const lbl = t(dark ? 'themeLight' : 'themeDark');
      themeBtn.title = lbl;
      themeBtn.setAttribute('aria-label', lbl);
    }
    if (persist) setSavedTheme(dark ? 'dark' : 'light');
  }

  function formatBadge(lbl: string): string {
    if (/^(Shloka|Prayer|Verse)\s+/.test(lbl)) {
      return '॥ ' + lbl.replace(/^(Shloka|Prayer|Verse)\s+/, '') + ' ॥';
    }
    if (uiLang === 'te') {
      return lbl
        .replace(/^Chapter\s+\d+\s+Introduction$/, 'ప్రారంభం')
        .replace(/^Chapter\s+\d+\s+Closing$/, 'ముగింపు')
        .replace(/^Opening invocation and title$/, 'ధ్యాన ప్రారంభం')
        .replace(/^Dhyana Shlokas Closing$/, 'ధ్యాన ముగింపు')
        .replace(/^Gita Mahatmyam Opening$/, 'మాహాత్మ్య ప్రారంభం')
        .replace(/^Sri Gita Arati/i, 'శ్రీ గీతా హారతి')
        .replace(/^Sri Gitasaram/i, 'శ్రీ గీతాసారం');
    }
    return lbl;
  }

  function groupPhrases(v: Section, sk: 'te' | 'en' | 'sa') {
    const sp: string[] = [];
    const lines = new Map<number, string[]>();
    const saLines = new Map<number, string[]>();
    for (const ph of v.phrases || []) {
      const txt = (sk === 'sa' ? ph.sa : sk === 'en' ? ph.en : ph.te) || ph.te || '';
      const saTxt = ph.sa || ph.te || '';
      if (ph.line === -1) {
        if (txt) sp.push(txt);
      } else {
        const arr = lines.get(ph.line) || [];
        if (txt) arr.push(txt);
        lines.set(ph.line, arr);
        const sarr = saLines.get(ph.line) || [];
        if (saTxt) sarr.push(saTxt);
        saLines.set(ph.line, sarr);
      }
    }
    const keys = Array.from(lines.keys()).sort((a, b) => a - b);
    return {
      speaker: sp.join(' '),
      lines: keys.map((k) => (lines.get(k) || []).join(' ')),
      saLines: keys.map((k) => (saLines.get(k) || []).join(' ')),
    };
  }

  function stopInlinePlay(): void {
    if (readerPlayer && !readerPlayer.paused) readerPlayer.pause();
    if (activePlayBtn) {
      activePlayBtn.innerHTML = ICONS.playSm;
      activePlayBtn.dataset.playing = '0';
    }
    if (activePlayEntry) activePlayEntry.classList.remove('playing-verse');
    activePlayKey = null;
    activePlayCh = null;
    activePlaySec = null;
    activePlayBtn = null;
    activePlayEntry = null;
  }

  if (readerPlayer) {
    readerPlayer.addEventListener('timeupdate', () => {
      if (activePlayKey && activePlayStopAt > 0 && readerPlayer.currentTime >= activePlayStopAt - 0.05) {
        stopInlinePlay();
      }
    });
    readerPlayer.addEventListener('ended', stopInlinePlay);
    readerPlayer.addEventListener('error', () => {
      if (voice === 'female' && activePlayCh && hasVoiceVariant(activePlayCh.slug) && !navigator.onLine) {
        showToast(t('femaleOfflineToast'));
      }
      stopInlinePlay();
    });
  }

  function toggleInlinePlay(
    ch: BookChapterEntry,
    sec: Section,
    idx: number,
    btn: HTMLButtonElement,
    entryEl: HTMLElement,
  ): void {
    if (!readerPlayer) return;
    const key = `${ch.n}:${idx}`;
    if (activePlayKey === key && !readerPlayer.paused) {
      stopInlinePlay();
      return;
    }
    stopInlinePlay();
    if (voice === 'female' && hasVoiceVariant(ch.slug) && !navigator.onLine) {
      showToast(t('femaleOfflineToast'));
      return;
    }
    const audioUrl = new URL(getAudioUrlForVoice(ch.slug, ch.audio, voice), location.href).href;
    if (readerPlayer.src !== audioUrl) {
      readerPlayer.src = audioUrl;
    }
    activePlayKey = key;
    activePlayCh = ch;
    activePlaySec = sec;
    activePlayStopAt = sec.end;
    activePlayBtn = btn;
    activePlayEntry = entryEl;
    btn.innerHTML = ICONS.pauseSm;
    btn.dataset.playing = '1';
    entryEl.classList.add('playing-verse');

    const startSeek = () => {
      readerPlayer.currentTime = Math.max(0, sec.time);
      readerPlayer.play().catch(() => stopInlinePlay());
    };
    if (readerPlayer.readyState >= 1) startSeek();
    else {
      readerPlayer.addEventListener('loadedmetadata', startSeek, { once: true });
      readerPlayer.load();
    }
  }

  function isBookmarked(chN: number, idx: number): boolean {
    const key = `${chN}:${idx}`;
    return getBookmarks().some((b) => b && b.key === key);
  }

  function makeBookmarkEntry(ch: BookChapterEntry, v: Section, idx: number) {
    const gTe = groupPhrases(v, 'te');
    const gEn = groupPhrases(v, 'en');
    const refStr =
      v.ref ||
      (ch.n >= 1 && ch.n <= 18 && /^(Shloka|Verse)\s+/.test(v.label)
        ? `${ch.n}.${v.label.replace(/^(Shloka|Verse)\s+/, '')}`
        : v.label);
    return {
      key: `${ch.n}:${idx}`,
      ch: ch.n,
      idx,
      file: ch.file,
      ref: refStr,
      label: v.label,
      chName: uiLang === 'te' ? ch.cbNameTe : ch.cbNameEn,
      te: (gTe.speaker ? gTe.speaker + ' ' : '') + gTe.lines.join(' '),
      en: (gEn.speaker ? gEn.speaker + ' ' : '') + gEn.lines.join(' '),
      mTe: v.mTe || '',
      mEn: v.mEn || '',
    };
  }

  function toggleBookmark(ch: BookChapterEntry, v: Section, idx: number, btn: HTMLButtonElement): void {
    const key = `${ch.n}:${idx}`;
    const list = getBookmarks();
    const pos = list.findIndex((b) => b && b.key === key);
    if (pos >= 0) {
      list.splice(pos, 1);
      writeBookmarks(list);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = ICONS.bm;
      showToast(t('removedTip'));
    } else {
      list.unshift(makeBookmarkEntry(ch, v, idx));
      writeBookmarks(list);
      btn.setAttribute('aria-pressed', 'true');
      btn.innerHTML = ICONS.bmFill;
      showToast(t('savedTip'));
    }
  }

  async function shareVerse(ch: BookChapterEntry, v: Section, idx: number): Promise<void> {
    const sk = resolveSk();
    const g = groupPhrases(v, sk);
    const verseText = (g.speaker ? g.speaker + '\n' : '') + g.lines.join('\n');
    const meaning = (meaningLang === 'en' ? v.mEn || v.mTe : v.mTe || v.mEn) || '';
    const refTitle = `${uiLang === 'te' ? ch.cbNameTe : ch.cbNameEn} (${v.ref || v.label})`;
    const shareUrl = new URL(`${ch.file}?shloka=${idx}`, location.href).href;
    const text = [refTitle, verseText, meaning, shareUrl].filter(Boolean).join('\n\n');
    if (navigator.share) {
      try {
        await navigator.share({ title: refTitle, text });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
    showToast(t('copiedTip'));
  }

  function chDisplayLabel(ch: BookChapterEntry): string {
    if (uiLang === 'te') {
      if (ch.n === 0 || ch.n === 19) return ch.cbNameTe;
      return `${ch.n}. ${ch.cbNameTe}`;
    }
    if (ch.n === 0 || ch.n === 19) return ch.cbNameEn;
    return `Ch ${ch.n} · ${ch.cbNameEn}`;
  }

  function setScale(s: number, persist = true): void {
    readScale = Math.max(0.85, Math.min(1.35, Math.round(s * 20) / 20));
    document.documentElement.style.setProperty('--read-scale', readScale.toFixed(2));
    fontVal.textContent = Math.round(readScale * 100) + '%';
    if (persist) setSavedReadScale(readScale);
  }

  function getStickyOffset(): number {
    const hdr = document.querySelector<HTMLElement>('.top');
    const h = hdr ? Math.ceil(hdr.getBoundingClientRect().height) : 0;
    return Math.max(14, h + 10);
  }

  function scrollToElement(el: HTMLElement | null): void {
    if (!el) return;
    const y = window.scrollY + el.getBoundingClientRect().top - getStickyOffset();
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' as ScrollBehavior });
  }

  let trackObs: IntersectionObserver | null = null;
  function setupReadTracking(): void {
    if (trackObs) {
      trackObs.disconnect();
      trackObs = null;
    }
    if (isChapterMode || !('IntersectionObserver' in window)) return;
    trackObs = new IntersectionObserver(
      (entries) => {
        for (const ent of entries) {
          if (ent.isIntersecting) {
            const c = parseInt((ent.target as HTMLElement).dataset.ch || '0', 10);
            const vi = parseInt((ent.target as HTMLElement).dataset.idx || '0', 10);
            if (Number.isFinite(c) && Number.isFinite(vi)) {
              setSavedReaderBookPos({ ch: c, idx: vi, ts: Date.now() });
            }
          }
        }
      },
      { rootMargin: '-18% 0px -70% 0px', threshold: 0 },
    );
    document.querySelectorAll('#bookRoot .shloka-entry').forEach((el) => trackObs!.observe(el));
  }

  function syncToolbarPills(): void {
    for (const b of scriptBtns) b.setAttribute('aria-pressed', String(b.dataset.script === displayScript));
    const studyActive = showMeaning || showWbw;
    for (const b of moptBtns) {
      b.disabled = !studyActive;
      b.setAttribute('aria-pressed', String(studyActive && b.dataset.mopt === meaningLang));
    }
    const langPill = document.getElementById('rdrLangPill');
    if (langPill) langPill.style.opacity = studyActive ? '1' : '0.6';
    for (const b of voiceBtns) {
      const v = b.dataset.voice === 'female' ? 'female' : 'male';
      const curCh = BOOK_DATA[currentChNum];
      const femaleOnly = Boolean(isChapterMode && curCh && !hasVoiceVariant(curCh.slug));
      b.textContent = t(v === 'female' ? 'voiceFemale' : 'voiceMale');
      if (femaleOnly && v === 'male') {
        b.disabled = true;
        b.setAttribute('aria-pressed', 'false');
      } else {
        b.disabled = false;
        b.setAttribute('aria-pressed', String(femaleOnly ? v === 'female' : v === voice));
      }
    }
    for (const b of rdrStudyBtns) {
      const mode = b.dataset.rstudy;
      if (mode === 'meaning') {
        b.innerHTML = '<span>' + t('meaningBtn') + '</span>';
        b.setAttribute('aria-pressed', String(showMeaning && !showWbw));
      } else if (mode === 'words') {
        b.innerHTML = '<span>' + t('wbwBtn') + '</span>';
        b.setAttribute('aria-pressed', String(!showMeaning && showWbw));
      } else if (mode === 'both') {
        b.innerHTML = '<span>' + t('bothBtn') + '</span>';
        b.setAttribute('aria-pressed', String(showMeaning && showWbw));
      } else if (mode === 'off') {
        b.innerHTML = '<span>' + t('mOffBtn') + '</span>';
        b.setAttribute('aria-pressed', String(!showMeaning && !showWbw));
      }
    }
  }

  function renderChapterPicker(): void {
    chPickMenu.replaceChildren();
    if (isChapterMode) {
      const a = document.createElement('button');
      a.type = 'button';
      a.className = 'ch-pick-opt';
      a.innerHTML = `<b>✦</b><span>${t('allChaptersOpt')}</span>`;
      a.onclick = () => {
        location.href = 'reader.html';
      };
      chPickMenu.appendChild(a);
    }
    for (const ch of BOOK_DATA) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ch-pick-opt';
      b.setAttribute('role', 'menuitem');
      b.setAttribute('aria-current', String(isChapterMode && ch.n === currentChNum));
      const numTag = ch.n === 0 ? '★' : ch.n === 19 ? '✦' : String(ch.n).padStart(2, '0');
      b.innerHTML = `<b>${numTag}</b><span>${uiLang === 'te' ? ch.cbNameTe : ch.cbNameEn}</span>`;
      b.onclick = () => {
        chPickMenu.classList.remove('open');
        chPickBtn.setAttribute('aria-expanded', 'false');
        if (isChapterMode) {
          currentChNum = ch.n;
          history.replaceState(null, '', `reader.html?ch=${ch.n}`);
          renderHeroAndNav();
          renderBook();
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        } else {
          const target = document.getElementById(`book-ch-${ch.n}`);
          if (target) requestAnimationFrame(() => scrollToElement(target));
        }
      };
      chPickMenu.appendChild(b);
    }
  }

  function renderHeroAndNav(): void {
    const ch = BOOK_DATA[currentChNum] || BOOK_DATA[1];
    bookPager.hidden = !isChapterMode;
    if (isChapterMode) {
      const chLbl = chDisplayLabel(ch);
      document.title = `${chLbl} · ${t('brandTitle')}`;
      document.getElementById('brandSub')!.textContent = t('brandCh');
      document.getElementById('heroEyebrow')!.textContent =
        ch.n === 0
          ? uiLang === 'te'
            ? 'ప్రారంభ ధ్యానం'
            : 'OPENING INVOCATION'
          : ch.n === 19
            ? uiLang === 'te'
              ? 'ముగింపు పఠనం'
              : 'CLOSING RECITATION'
            : uiLang === 'te'
              ? `అధ్యాయం ${ch.n}`
              : `CHAPTER ${ch.n}`;
      document.getElementById('heroTitle')!.textContent = uiLang === 'te' ? ch.cbNameTe : ch.cbNameEn;
      document.getElementById('heroDesc')!.textContent = (uiLang === 'te' ? ch.descTe : ch.descEn) || '';
      document.getElementById('heroStats')!.innerHTML = `<b>${ch.sections.length}</b> ${uiLang === 'te' ? 'శ్లోకాలు' : 'Verses'}`;
      listenChLink.hidden = false;
      listenChLink.href = ch.file;
      listenChLink.innerHTML = ICONS.playSm + ' <span>' + t('listenAudioPrefix') + chLbl + '</span>';
      if (resumeBookBtn) resumeBookBtn.hidden = true;
      chPickBtn.innerHTML = '<span>' + chDisplayLabel(ch) + '</span> ' + ICONS.chevD;

      prevChBtn.hidden = currentChNum <= 0;
      if (currentChNum > 0) {
        const pCh = BOOK_DATA[currentChNum - 1];
        prevChBtn.innerHTML = ICONS.chevL + ' <span>' + chDisplayLabel(pCh) + '</span>';
      }
      nextChBtn.hidden = currentChNum >= BOOK_DATA.length - 1;
      if (currentChNum < BOOK_DATA.length - 1) {
        const nCh = BOOK_DATA[currentChNum + 1];
        nextChBtn.innerHTML = '<span>' + chDisplayLabel(nCh) + '</span> ' + ICONS.chevR;
      }
    } else {
      document.title = t('docFull');
      document.getElementById('brandSub')!.textContent = t('brandFull');
      document.getElementById('heroEyebrow')!.textContent = t('fullEyebrow');
      document.getElementById('heroTitle')!.textContent = t('fullTitle');
      document.getElementById('heroDesc')!.textContent = t('fullDesc');
      document.getElementById('heroStats')!.innerHTML = t('fullStats');
      listenChLink.hidden = true;
      if (resumeBookBtn) {
        const bp = getSavedReaderBookPos();
        if (bp) {
          resumeBookBtn.hidden = false;
          resumeBookBtn.innerHTML = '<span>' + t('resumeBook') + bp.ch + '</span>';
          resumeBookBtn.onclick = () => {
            const el = document.getElementById(`book-v-${bp.ch}-${bp.idx}`) || document.getElementById(`book-ch-${bp.ch}`);
            if (el) scrollToElement(el);
          };
        } else {
          resumeBookBtn.hidden = true;
        }
      }
      chPickBtn.innerHTML = '<span>' + t('jumpBookBtn') + '</span> ' + ICONS.chevD;
      prevChBtn.hidden = true;
      nextChBtn.hidden = true;
    }
    topBtn.innerHTML = ICONS.up + ' <span>' + t('topLabel') + '</span>';
    renderChapterPicker();
    syncToolbarPills();
  }

  function renderBook(): void {
    stopInlinePlay();
    const chaptersToRender = isChapterMode ? [BOOK_DATA[currentChNum] || BOOK_DATA[1]] : BOOK_DATA;
    const q = foldSearchText((bookSearch.value || '').trim());
    const sk = resolveSk();
    const isBoth = displayScript === 'both';
    const bmsByKey = new Map(getBookmarks().map((b) => [b.key, b]));

    bookRoot.replaceChildren();
    let totalShown = 0;

    for (const ch of chaptersToRender) {
      const secBlock = document.createElement('section');
      secBlock.className = 'chapter-block';
      secBlock.id = `book-ch-${ch.n}`;

      if (!isChapterMode) {
        const meta = findChapterMeta(ch.n);
        const banner = document.createElement('header');
        banner.className = 'chapter-banner';
        banner.innerHTML =
          `<div class="cb-kicker">${uiLang === 'te' ? (ch.n === 0 ? 'ప్రారంభ ధ్యానం' : ch.n === 19 ? 'ముగింపు పఠనం' : `అధ్యాయం ${ch.n}`) : ch.n === 0 ? 'OPENING INVOCATION' : ch.n === 19 ? 'CLOSING RECITATION' : `CHAPTER ${ch.n}`}</div>` +
          `<h2 class="cb-title">${uiLang === 'te' ? ch.cbNameTe : ch.cbNameEn}</h2>` +
          `<p class="cb-desc">${(uiLang === 'te' ? ch.descTe : ch.descEn) || ''}</p>`;
        secBlock.appendChild(banner);
      }

      const chWords = WORDS_DATA[ch.slug] || [];
      let chHits = 0;

      ch.sections.forEach((v, idx) => {
        if (q) {
          const allText =
            (v.ref || '') +
            ' ' +
            v.label +
            ' ' +
            (v.phrases || []).map((p) => `${p.te} ${p.en} ${p.sa}`).join(' ') +
            ' ' +
            (v.mTe || '') +
            ' ' +
            (v.mEn || '');
          if (!foldSearchText(allText).includes(q)) return;
        }
        chHits++;
        totalShown++;

        const g = groupPhrases(v, sk);
        const entry = document.createElement('article');
        entry.className = 'shloka-entry';
        entry.id = `book-v-${ch.n}-${idx}`;
        entry.dataset.ch = String(ch.n);
        entry.dataset.idx = String(idx);

        const tag = document.createElement('div');
        tag.className = 'shloka-tag';
        const pill = document.createElement('span');
        pill.className = 'shloka-num';
        pill.textContent = formatBadge(v.label);
        tag.appendChild(pill);

        const acts = document.createElement('div');
        acts.className = 'rv-acts';

        // Bookmark button MUST keep aria-pressed for reader bookmark test & styling
        const bmBtn = document.createElement('button');
        bmBtn.type = 'button';
        bmBtn.className = 'rv-act';
        const key = `${ch.n}:${idx}`;
        const savedBm = bmsByKey.get(key);
        const saved = Boolean(savedBm);
        bmBtn.setAttribute('aria-pressed', String(saved));
        bmBtn.setAttribute('aria-label', t('saveLabel'));
        bmBtn.title = t('saveLabel');
        bmBtn.innerHTML = saved ? ICONS.bmFill : ICONS.bm;
        bmBtn.onclick = () => toggleBookmark(ch, v, idx, bmBtn);

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'rv-act';
        playBtn.setAttribute('aria-label', t('playLabel'));
        playBtn.title = t('playLabel');
        playBtn.innerHTML = ICONS.playSm;
        playBtn.onclick = () => toggleInlinePlay(ch, v, idx, playBtn, entry);

        const noteBtn = document.createElement('button');
        noteBtn.type = 'button';
        noteBtn.className = 'rv-act';
        noteBtn.setAttribute('aria-label', t('noteLabel'));
        noteBtn.title = t('noteLabel');
        noteBtn.innerHTML = ICONS.note;

        const shBtn = document.createElement('button');
        shBtn.type = 'button';
        shBtn.className = 'rv-act';
        shBtn.setAttribute('aria-label', t('shareLabel'));
        shBtn.title = t('shareLabel');
        shBtn.innerHTML = ICONS.share;
        shBtn.onclick = () => void shareVerse(ch, v, idx);

        const lstLink = document.createElement('a');
        lstLink.className = 'rv-act';
        lstLink.href = `${ch.file}?shloka=${idx}`;
        lstLink.setAttribute('aria-label', t('listenLabel'));
        lstLink.title = t('listenLabel');
        lstLink.innerHTML = ICONS.volOn;

        acts.append(bmBtn, playBtn, noteBtn, shBtn, lstLink);
        tag.appendChild(acts);
        entry.appendChild(tag);

        if (g.speaker) {
          const sp = document.createElement('div');
          sp.className = 'rv-speaker' + (sk === 'en' ? ' roman' : sk === 'sa' ? ' deva' : '');
          sp.textContent = g.speaker;
          entry.appendChild(sp);
        }

        const linesWrap = document.createElement('div');
        linesWrap.className = 'rv-lines' + (sk === 'en' ? ' roman' : sk === 'sa' ? ' deva' : '');
        for (const ltxt of g.lines) {
          const ld = document.createElement('div');
          ld.className = 'rv-line';
          ld.textContent = ltxt;
          linesWrap.appendChild(ld);
        }
        entry.appendChild(linesWrap);

        if (isBoth && g.saLines.length) {
          const saDiv = document.createElement('div');
          saDiv.className = 'rv-sa';
          for (const sl of g.saLines) {
            const sd = document.createElement('div');
            sd.textContent = sl;
            saDiv.appendChild(sd);
          }
          entry.appendChild(saDiv);
        }

        const preferEn = meaningLang === 'en';
        const useEn = preferEn ? Boolean(v.mEn) : !v.mTe && Boolean(v.mEn);
        const mTxt = showMeaning ? (useEn ? v.mEn : v.mTe) : '';
        const tuples = chWords[idx];
        const hasWbw = showWbw && Array.isArray(tuples) && tuples.length > 0;

        if (mTxt || hasWbw) {
          const mb = document.createElement('div');
          mb.className = 'rv-meaning';
          if (mTxt) {
            mb.innerHTML = `<span class="rv-meaning-lbl">${t(useEn ? 'meanPrefixEn' : 'meanPrefixTe')}</span><span class="rv-meaning-text${useEn ? ' en' : ''}"></span>`;
            mb.querySelector('.rv-meaning-text')!.textContent = mTxt;
          }
          if (hasWbw && tuples) {
            const wSec = document.createElement('div');
            wSec.className = 'wbw-section' + (mTxt ? '' : ' alone');
            const wHead = document.createElement('div');
            wHead.className = 'wbw-head';
            const wTitle = document.createElement('span');
            wTitle.className = 'wbw-title';
            wTitle.textContent = t('wbwTitle');
            wHead.appendChild(wTitle);
            const wGrid = document.createElement('div');
            wGrid.className = 'wbw-grid';
            renderWbwChips(wGrid, tuples, meaningLang, sk);
            wSec.append(wHead, wGrid);
            mb.appendChild(wSec);
          }
          entry.appendChild(mb);
        }

        const noteHolder = document.createElement('div');
        const renderNoteEditor = (open: boolean) => {
          noteHolder.replaceChildren();
          const curBm = getBookmarks().find((b) => b && b.key === key);
          if (!open) {
            if (curBm?.note) {
              const p = document.createElement('div');
              p.className = 'sdlg-note';
              p.style.maxWidth = '66ch';
              p.style.margin = '10px auto 0';
              p.textContent = curBm.note;
              noteHolder.appendChild(p);
            }
            return;
          }
          const box = document.createElement('div');
          box.className = 'rv-note-box';
          const ta = document.createElement('textarea');
          ta.value = curBm?.note || '';
          ta.placeholder = t('notePlaceholder');
          const actsDiv = document.createElement('div');
          actsDiv.className = 'rv-note-acts';
          const sv = document.createElement('button');
          sv.type = 'button';
          sv.className = 'rv-note-save';
          sv.textContent = t('saveNoteLabel');
          sv.onclick = () => {
            upsertBookmarkWithNote(makeBookmarkEntry(ch, v, idx), ta.value);
            bmBtn.setAttribute('aria-pressed', 'true');
            bmBtn.innerHTML = ICONS.bmFill;
            renderNoteEditor(false);
            showToast(t('noteSaved'));
          };
          actsDiv.appendChild(sv);
          box.append(ta, actsDiv);
          noteHolder.appendChild(box);
          ta.focus();
        };
        renderNoteEditor(false);
        noteBtn.onclick = () => renderNoteEditor(!noteHolder.querySelector('textarea'));
        entry.appendChild(noteHolder);

        secBlock.appendChild(entry);
      });

      if (chHits > 0) bookRoot.appendChild(secBlock);
    }

    if (totalShown === 0) {
      const emp = document.createElement('div');
      emp.className = 'empty-msg';
      emp.textContent = t('noResults');
      bookRoot.appendChild(emp);
    }

    setupReadTracking();
  }

  function applyUIMode(mode: UiMode, persist = true): void {
    if (!MODES[mode]) mode = 'en-te';
    uiMode = mode;
    uiLang = MODES[mode].ui;
    displayScript = MODES[mode].script;
    lastSingleScript = displayScript === 'en' ? 'en' : 'te';
    meaningLang = mode === 'en-en' ? 'en' : 'te';

    if (persist) {
      setSavedUiMode(mode);
      try {
        localStorage.setItem('gita_reader_mopt', !showMeaning && !showWbw ? 'off' : meaningLang);
      } catch {}
    }

    document.documentElement.lang = uiLang === 'te' ? 'te' : 'en';
    document.getElementById('brandTitle')!.textContent = t('brandTitle');
    langBtnLabel.textContent = MODES[mode].pill;
    document.getElementById('langMenuHead')!.textContent = t('langMenuHead');
    for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
      const k = el.getAttribute('data-i18n') as keyof (typeof I18N)['en'];
      const v = k ? I18N[uiLang][k] : '';
      if (typeof v === 'string') el.textContent = v;
    }
    for (const opt of langOpts) opt.setAttribute('aria-checked', String(opt.dataset.mode === mode));
    backLink.innerHTML = ICONS.back + ' <span>' + t('backLink') + '</span>';
    document.getElementById('lblScript')!.textContent = t('lblScript');
    document.getElementById('lblMeaning')!.textContent = t('lblMeaning');
    const slEl = document.getElementById('lblStudyLang');
    if (slEl) slEl.textContent = t('lblStudyLang');
    const lvEl = document.getElementById('lblVoice');
    if (lvEl) lvEl.textContent = t('lblVoice');
    document.getElementById('scriptBothBtn')!.textContent = t('bothBtn');
    bookSearch.placeholder = t('searchPlaceholder');
    printBtn.innerHTML = ICONS.print + ' <span>' + t('printPdf') + '</span>';
    document.getElementById('footerLeft')!.textContent = t('footerLeft');
    document.getElementById('footerRight')!.textContent = t('footerRight');

    syncToolbarPills();
    applyTheme(document.documentElement.dataset.theme === 'dark', false);
    renderHeroAndNav();
    renderBook();
  }

  for (const b of scriptBtns) {
    b.onclick = () => {
      displayScript = (b.dataset.script || 'te') as typeof displayScript;
      if (displayScript === 'te' || displayScript === 'en') lastSingleScript = displayScript;
      syncToolbarPills();
      renderBook();
    };
  }
  for (const b of moptBtns) {
    b.onclick = () => {
      if (!showMeaning && !showWbw) return;
      meaningLang = (b.dataset.mopt === 'en' ? 'en' : 'te');
      try {
        localStorage.setItem('gita_reader_mopt', meaningLang);
      } catch {}
      syncToolbarPills();
      renderBook();
    };
  }
  for (const b of voiceBtns) {
    b.onclick = () => {
      const curCh = BOOK_DATA[currentChNum];
      if (isChapterMode && curCh && !hasVoiceVariant(curCh.slug)) return;
      const nextVoice: VoiceGender = b.dataset.voice === 'female' ? 'female' : 'male';
      voice = nextVoice;
      setSavedVoice(voice);
      syncToolbarPills();
      showToast(t(voice === 'female' ? 'voiceToastFemale' : 'voiceToastMale'));
      if (readerPlayer && activePlayKey && activePlayCh && activePlaySec && !readerPlayer.paused) {
        const ch = activePlayCh;
        const sec = activePlaySec;
        const resumeAt = Math.max(sec.time, readerPlayer.currentTime || sec.time);
        const nextUrl = new URL(getAudioUrlForVoice(ch.slug, ch.audio, voice), location.href).href;
        if (readerPlayer.src !== nextUrl) {
          if (voice === 'female' && hasVoiceVariant(ch.slug) && !navigator.onLine) {
            showToast(t('femaleOfflineToast'));
            stopInlinePlay();
            return;
          }
          readerPlayer.src = nextUrl;
          const resumeSeek = () => {
            readerPlayer.currentTime = resumeAt;
            readerPlayer.play().catch(() => stopInlinePlay());
          };
          readerPlayer.addEventListener('loadedmetadata', resumeSeek, { once: true });
          readerPlayer.load();
        }
      }
    };
  }
  for (const b of rdrStudyBtns) {
    b.onclick = () => {
      const mode = b.dataset.rstudy;
      if (mode === 'off') {
        showMeaning = false;
        showWbw = false;
      } else if (mode === 'meaning') {
        showMeaning = true;
        showWbw = false;
      } else if (mode === 'words') {
        showMeaning = false;
        showWbw = true;
      } else if (mode === 'both') {
        showMeaning = true;
        showWbw = true;
      }
      setSavedShowWbw(showWbw);
      try {
        localStorage.setItem('gita_reader_mopt', !showMeaning && !showWbw ? 'off' : meaningLang);
      } catch {}
      syncToolbarPills();
      renderBook();
    };
  }
  fontDownBtn.onclick = () => setScale(readScale - 0.1, true);
  fontUpBtn.onclick = () => setScale(readScale + 0.1, true);
  printBtn.onclick = () => window.print();
  bookSearch.addEventListener('input', renderBook);
  prevChBtn.onclick = () => {
    if (isChapterMode && currentChNum > 0) {
      currentChNum--;
      history.replaceState(null, '', `reader.html?ch=${currentChNum}`);
      renderHeroAndNav();
      renderBook();
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };
  nextChBtn.onclick = () => {
    if (isChapterMode && currentChNum < BOOK_DATA.length - 1) {
      currentChNum++;
      history.replaceState(null, '', `reader.html?ch=${currentChNum}`);
      renderHeroAndNav();
      renderBook();
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  };
  topBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  if (themeBtn) {
    themeBtn.onclick = () => applyTheme(document.documentElement.dataset.theme !== 'dark', true);
  }
  window.addEventListener('pageshow', () => {
    applyTheme(getSavedTheme() === 'dark', false);
    voice = getSavedVoice();
    syncToolbarPills();
  });
  langBtn.onclick = (e) => {
    e.stopPropagation();
    const isOpen = langMenu.classList.toggle('open');
    langBtn.setAttribute('aria-expanded', String(isOpen));
    chPickMenu.classList.remove('open');
    chPickBtn.setAttribute('aria-expanded', 'false');
  };
  chPickBtn.onclick = (e) => {
    e.stopPropagation();
    const isOpen = chPickMenu.classList.toggle('open');
    chPickBtn.setAttribute('aria-expanded', String(isOpen));
    langMenu.classList.remove('open');
    langBtn.setAttribute('aria-expanded', 'false');
  };
  for (const opt of langOpts) {
    opt.onclick = (e) => {
      e.stopPropagation();
      applyUIMode((opt.dataset.mode || 'en-te') as UiMode, true);
      langMenu.classList.remove('open');
      langBtn.setAttribute('aria-expanded', 'false');
    };
  }
  document.addEventListener('click', (e) => {
    const tgt = e.target as Node | null;
    if (tgt && !langMenu.contains(tgt) && tgt !== langBtn) {
      langMenu.classList.remove('open');
      langBtn.setAttribute('aria-expanded', 'false');
    }
    if (tgt && !chPickMenu.contains(tgt) && tgt !== chPickBtn) {
      chPickMenu.classList.remove('open');
      chPickBtn.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      langMenu.classList.remove('open');
      langBtn.setAttribute('aria-expanded', 'false');
      chPickMenu.classList.remove('open');
      chPickBtn.setAttribute('aria-expanded', 'false');
    }
  });

  setScale(readScale, false);
  applyTheme(document.documentElement.dataset.theme === 'dark', false);
  applyUIMode(uiMode, false);

  if (initialShlokaIdx !== null) {
    const targetCh = isChapterMode ? currentChNum : 1;
    const targetEl = document.getElementById(`book-v-${targetCh}-${initialShlokaIdx}`);
    if (targetEl) {
      requestAnimationFrame(() => {
        scrollToElement(targetEl);
        targetEl.classList.add('flash-verse');
        setTimeout(() => targetEl.classList.remove('flash-verse'), 1800);
      });
    }
    initialShlokaIdx = null;
  }

  if (isChapterMode && !window.__GITA_BOOK__) {
    void setBookmarkNote;
  }

  setupServiceWorkerAutoUpdate();
}

initReaderPage();
