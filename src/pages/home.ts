import {
  ALL_CHAPTERS,
  ART_FILES,
  CACHE_NAME,
  CHAPTERS,
  COMPANIONS,
  CURATED_TOPICS,
  DAILY_VERSES,
  MODES,
  findChapterMeta,
  getAudioUrlForVoice,
  hasVoiceVariant,
} from '../lib/chapters-meta';
import { ICONS } from '../lib/icons';
import { setupServiceWorkerAutoUpdate } from '../lib/sw-register';
import {
  exportBookmarksPayload,
  getAutoOfflineFlag,
  getBookmarks,
  getLastPos,
  getSavedHomeView,
  getSavedTheme,
  getSavedUiMode,
  getSavedVoice,
  importBookmarksPayload,
  setAutoOfflineFlag,
  setBookmarkNote,
  setSavedHomeView,
  setSavedTheme,
  setSavedUiMode,
  setSavedVoice,
  writeBookmarks,
} from '../lib/storage';
import type { BookChapterEntry, BookmarkEntry, ChapterMeta, CuratedTopic, Theme, UiLang, UiMode, VoiceGender } from '../lib/types';
import { foldSearchText } from '../lib/word-align';

declare global {
  interface Window {
    __GITA_BOOK__?: BookChapterEntry[];
  }
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

const I18N = {
  en: {
    docTitle: 'Bhagavad Gita · Listening & Chanting Library',
    brandTitle: 'BHAGAVAD GITA',
    brandSub: 'Listening & Chanting Library · 20 Recordings',
    langMenuHead: 'Language & Shloka Default',
    modeEnTeTitle: 'English + తెలుగు (Default)',
    modeEnTeSub: 'English menus · Telugu shlokas',
    modeTeTeTitle: 'తెలుగు (Pure Telugu)',
    modeTeTeSub: 'తెలుగు మెనూ · తెలుగు శ్లోకాలు',
    modeEnEnTitle: 'English (IAST)',
    modeEnEnSub: 'English menus · English IAST shlokas',
    installCta: 'Install App',
    installedCta: 'App Installed',
    heroEyebrow: 'THE LISTENING EDITION',
    heroEyebrowRead: 'THE READING EDITION · ALL 700 SHLOKAS',
    heroHtml: 'Bhagavad <em>Gita.</em>',
    heroDesc:
      'Immerse yourself in the timeless dialogue between Sri Krishna and Arjuna—eighteen chapters of sacred wisdom, devotion, and inner clarity, chanted verse by verse.',
    heroStart: 'Start · Chapter 1',
    heroContinue: (chLbl: string, ref?: string) => `Continue · ${chLbl}${ref ? ' (' + ref + ')' : ''}`,
    resumeBadge: (ref?: string) => `Resume${ref ? ' ' + ref : ''}`,
    dailyLabel: (d: (typeof DAILY_VERSES)[number]) => `Daily Shloka · ${d.ref} (${d.labelEn})`,
    savedBtnLabel: (n: number) => (n > 0 ? `Saved (${n})` : 'Saved'),
    savedDlgTitle: 'Saved Shlokas & Notes',
    savedExport: 'Backup JSON',
    savedImport: 'Restore',
    savedImported: (n: number) => `Imported ${n} saved items`,
    savedExported: 'Saved library backed up as JSON',
    savedListen: 'Listen',
    savedRead: 'Read',
    savedNote: 'Note',
    savedEditNote: 'Save Note',
    savedNotePlaceholder: 'Write a personal reflection or memorization note…',
    savedNoteSaved: 'Personal note saved',
    savedShare: 'Share',
    savedRemove: 'Remove',
    savedEmpty:
      'No saved shlokas yet. Tap the bookmark icon on any verse while listening or reading to save it here.',
    heroReadFull: 'Read Full Book',
    homeModeListen: 'Listening Mode',
    homeModeRead: 'Reading Mode',
    voiceLabel: 'Voice',
    voiceMale: 'Male',
    voiceFemale: 'Female',
    voiceToastMale: 'Voice: Male',
    voiceToastFemale: 'Voice: Female',
    jumpBtn: 'Jump to Chapter',
    statsHtml: '<b>18</b> Chapters &nbsp;·&nbsp; <b>700</b> Verses',
    versesWord: 'verses',
    offlinePill: 'Offline',
    offlineAvail: 'Offline library ready when hosted on HTTPS / GitHub Pages',
    offlineAll: 'Offline ready · All 20 recordings & text saved on this device',
    offlineCount: (n: number, tot: number) => `Offline library · ${n} of ${tot} recordings saved`,
    offlineSub:
      'Chapters you visit or download stay available offline (~285 MB for Male & Female MP3s, artwork & text).',
    offlineBtnSave: (tot: number) => `Save all ${tot} offline`,
    offlineBtnAll: 'All 20 Saved Offline',
    offlineClear: 'Remove',
    topicLabel: 'Guidance by theme:',
    finderSearchTitle: (q: string, n: number) => `Verse Search · “${q}”`,
    finderSearchSub: (n: number) => (n === 1 ? '1 matching verse across the Gita' : `${n} matching verses across the Gita`),
    finderNoVerses: 'No individual verse matches — check chapter matches below or try another word.',
    indexHeading: 'Chapter index',
    sectionMeta: (n: number) => `${n} chapters · 20 recordings available`,
    searchPlaceholder: 'Search chapter, verse, or meaning…',
    noResults: 'No matching chapters found.',
    footerLeft: 'BHAGAVAD GITA · THE LISTENING EDITION',
    footerRight: 'LISTEN · CHANT · VERIFY',
    toastSaved: (lbl: string) => `Saved default: ${lbl}`,
    openingLabel: (lbl: string) => `Opening ${lbl}…`,
  },
  te: {
    docTitle: 'భగవద్గీత · గీతా శ్రవణ & పఠన గ్రంథాలయం',
    brandTitle: 'భగవద్గీత',
    brandSub: 'శ్రవణ & పఠన గ్రంథాలయం · 20 పఠనాలు',
    langMenuHead: 'భాష & డిఫాల్ట్ శ్లోక లిపి',
    modeEnTeTitle: 'English + తెలుగు',
    modeEnTeSub: 'ఇంగ్లీష్ మెనూ · తెలుగు శ్లోకాలు',
    modeTeTeTitle: 'తెలుగు (పూర్తి తెలుగు)',
    modeTeTeSub: 'తెలుగు మెనూ · తెలుగు శ్లోకాలు',
    modeEnEnTitle: 'English (IAST)',
    modeEnEnSub: 'ఇంగ్లీష్ మెనూ · రోమన్ IAST శ్లోకాలు',
    installCta: 'యాప్ ఇన్‌స్టాల్',
    installedCta: 'ఇన్‌స్టాల్ అయింది',
    heroEyebrow: 'గీతా శ్రవణ సంకలనం',
    heroEyebrowRead: 'గీతా పఠన సంకలనం · 700 శ్లోకాలు',
    heroHtml: 'శ్రీమద్భగవద్గీత.',
    heroDesc:
      'కురుక్షేత్రంలో శ్రీకృష్ణుడు అర్జునుడికి ఉపదేశించిన పరమ పవిత్ర గీతామృతం—భక్తి, జ్ఞాన, కర్మ యోగాలను అష్టాదశాధ్యాయాలలో శ్రవణం మరియు పఠనం చేయండి.',
    heroStart: 'ప్రారంభం · అధ్యాయం 1',
    heroContinue: (chLbl: string, ref?: string) => `కొనసాగించు · ${chLbl}${ref ? ' (' + ref + ')' : ''}`,
    resumeBadge: (ref?: string) => `చివరిది${ref ? ' ' + ref : ''}`,
    dailyLabel: (d: (typeof DAILY_VERSES)[number]) => `నేటి శ్లోకం · ${d.ref} (${d.labelTe})`,
    savedBtnLabel: (n: number) => (n > 0 ? `భద్రపరిచినవి (${n})` : 'భద్రపరిచినవి'),
    savedDlgTitle: 'భద్రపరిచిన శ్లోకాలు & నోట్స్',
    savedExport: 'బ్యాకప్ JSON',
    savedImport: 'పునరుద్ధరించు',
    savedImported: (n: number) => `${n} అంశాలు జోడించబడ్డాయి`,
    savedExported: 'సేవ్ చేసిన శ్లోకాలు JSON గా డౌన్‌లోడ్ అయ్యాయి',
    savedListen: 'వినండి',
    savedRead: 'చదవండి',
    savedNote: 'నోట్',
    savedEditNote: 'సేవ్ చేయి',
    savedNotePlaceholder: 'మీ వ్యక్తిగత వ్యాఖ్య లేదా గుర్తుంచుకోవలసిన అంశం వ్రాయండి…',
    savedNoteSaved: 'మీ నోట్ సేవ్ అయింది',
    savedShare: 'పంచుకోండి',
    savedRemove: 'తొలగించు',
    savedEmpty: 'ఇంకా ఏ శ్లోకాలు సేవ్ చేయలేదు. వింటున్నప్పుడు లేదా చదువుతున్నప్పుడు బుక్‌మార్క్ నొక్కండి.',
    heroReadFull: 'సంపూర్ణ గీతా పఠనం',
    homeModeListen: 'శ్రవణ మోడ్',
    homeModeRead: 'పఠన మోడ్',
    voiceLabel: 'స్వరం',
    voiceMale: 'పురుష',
    voiceFemale: 'స్త్రీ',
    voiceToastMale: 'స్వరం: పురుష స్వరం',
    voiceToastFemale: 'స్వరం: స్త్రీ స్వరం',
    jumpBtn: 'అధ్యాయానికి వెళ్ళండి',
    statsHtml: '<b>18</b> అధ్యాయాలు &nbsp;·&nbsp; <b>700</b> శ్లోకాలు',
    versesWord: 'శ్లోకాలు',
    offlinePill: 'ఆఫ్‌లైన్',
    offlineAvail: 'HTTPS / GitHub Pages పై ఆఫ్‌లైన్ సదుపాయం అందుబాటులో ఉంటుంది',
    offlineAll: 'ఆఫ్‌లైన్ సిద్ధం · మొత్తం 20 పఠనాలు సేవ్ అయ్యాయి',
    offlineCount: (n: number, tot: number) => `ఆఫ్‌లైన్ గ్రంథాలయం · ${tot} లో ${n} సేవ్ అయ్యాయి`,
    offlineSub:
      'మీరు వినే లేదా డౌన్‌లోడ్ చేసే అధ్యాయాలు ఇంటర్నెట్ లేకపోయినా వినవచ్చు (~285 MB · పురుష & స్త్రీ స్వరాలు, చిత్రాలు & శ్లోకాలు).',
    offlineBtnSave: (tot: number) => `అన్నీ (${tot}) ఆఫ్‌లైన్ సేవ్ చేయండి`,
    offlineBtnAll: '20 సేవ్ అయ్యాయి',
    offlineClear: 'తొలగించు',
    topicLabel: 'అంశం ద్వారా వెతకండి:',
    finderSearchTitle: (q: string) => `శ్లోక శోధన · “${q}”`,
    finderSearchSub: (n: number) => `సరిపోయిన ${n} శ్లోకాలు`,
    finderNoVerses: 'శ్లోకాలు కనిపించలేదు — క్రింద అధ్యాయాలు చూడండి.',
    indexHeading: 'అధ్యాయాల జాబితా',
    sectionMeta: (n: number) => `${n} అధ్యాయాలు · 20 పఠనాలు అందుబాటులో`,
    searchPlaceholder: 'అధ్యాయం, శ్లోకం లేదా అర్థం వెతకండి…',
    noResults: 'సరిపోయే అధ్యాయం కనిపించలేదు.',
    footerLeft: 'భగవద్గీత · గీతా శ్రవణ సంకలనం',
    footerRight: 'వినండి · పఠించండి · సాధన చేయండి',
    toastSaved: (lbl: string) => `డిఫాల్ట్ సేవ్ అయింది: ${lbl}`,
    openingLabel: (lbl: string) => `${lbl} తెరవబడుతోంది…`,
  },
};

function getDailyVerse() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayIdx = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return DAILY_VERSES[Math.abs(dayIdx) % DAILY_VERSES.length];
}

export function initHomePage(): void {
  let uiMode: UiMode = getSavedUiMode();
  let uiLang: UiLang = MODES[uiMode].ui;
  let homeViewMode: 'listen' | 'read' = getSavedHomeView();
  let voice: VoiceGender = getSavedVoice();
  let uiTheme: Theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : getSavedTheme();
  let activeTopicId: string | null = null;
  let toastTimer = 0;

  const savedFiles = new Set<string>();
  let missingArtCount = ART_FILES.length;
  const CHAPTER_FILES = ALL_CHAPTERS.map((c) => c.file);
  const CORE_ASSETS = [
    './',
    './index.html',
    './reader.html',
    './manifest.webmanifest',
    './assets/home.css',
    './assets/home.js',
    './assets/chapter.css',
    './assets/chapter.js',
    './assets/reader.css',
    './assets/reader.js',
    './assets/book-data.js',
    './assets/words-data.js',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/icon-180.png',
    './icons/gita-medallion.png',
  ];

  const toastEl = document.getElementById('toast')!;
  const navProgEl = document.getElementById('navProg');
  const themeBtn = document.getElementById('themeBtn') as HTMLButtonElement | null;
  const langBtn = document.getElementById('langBtn') as HTMLButtonElement;
  const langMenu = document.getElementById('langMenu')!;
  const langBtnLabel = document.getElementById('langBtnLabel')!;
  const langOpts = [...document.querySelectorAll<HTMLElement>('.lang-opt')];
  const jumpBtn = document.getElementById('jumpBtn') as HTMLButtonElement;
  const jumpMenu = document.getElementById('jumpMenu')!;
  const heroStartCta = document.getElementById('heroStartCta') as HTMLAnchorElement;
  const dailyPill = document.getElementById('dailyPill') as HTMLAnchorElement | null;
  const savedOpenBtn = document.getElementById('savedOpenBtn') as HTMLButtonElement | null;
  const savedDialog = document.getElementById('savedDialog') as HTMLDialogElement | null;
  const closeSavedDialog = document.getElementById('closeSavedDialog');
  const savedListEl = document.getElementById('savedList');
  const exportBookmarksBtn = document.getElementById('exportBookmarksBtn');
  const importBookmarksInput = document.getElementById('importBookmarksInput') as HTMLInputElement | null;
  const homeModeListenBtn = document.getElementById('homeModeListen') as HTMLButtonElement | null;
  const homeModeReadBtn = document.getElementById('homeModeRead') as HTMLButtonElement | null;
  const homeVoiceLbl = document.getElementById('homeVoiceLbl');
  const homeVoiceBtns = [...document.querySelectorAll<HTMLButtonElement>('.hvoice-btn')];
  const installBtn = document.getElementById('installBtn') as HTMLButtonElement;
  const installHelpDialog = document.getElementById('installHelpDialog') as HTMLDialogElement;
  const closeInstallDialog = document.getElementById('closeInstallDialog')!;
  const companionRow = document.getElementById('companionRow')!;
  const catalogEl = document.getElementById('catalog')!;
  const searchInput = document.getElementById('searchInput') as HTMLInputElement;
  const topicRow = document.getElementById('topicRow');
  const finderPanel = document.getElementById('finderPanel');
  const finderTitle = document.getElementById('finderTitle');
  const finderSub = document.getElementById('finderSub');
  const finderList = document.getElementById('finderList');
  const finderCloseBtn = document.getElementById('finderCloseBtn');
  const offlineTitle = document.getElementById('offlineTitle')!;
  const offlineSub = document.getElementById('offlineSub')!;
  const offlineProg = document.getElementById('offlineProg')!;
  const offlineFill = document.getElementById('offlineFill')!;
  const offlineBtn = document.getElementById('offlineBtn') as HTMLButtonElement;
  const offlineClearBtn = document.getElementById('offlineClearBtn') as HTMLButtonElement;

  const t = <K extends keyof (typeof I18N)['en']>(key: K) => I18N[uiLang][key] || I18N.en[key];
  const modeHref = (item: ChapterMeta) => (homeViewMode === 'read' ? `reader.html?ch=${item.n}` : item.file);

  function showToast(msg: string): void {
    toastEl.innerHTML = ICONS.check + ' <span></span>';
    toastEl.querySelector('span')!.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function closeMenus(): void {
    langMenu.classList.remove('open');
    langBtn.setAttribute('aria-expanded', 'false');
    jumpMenu.classList.remove('open');
    jumpBtn.setAttribute('aria-expanded', 'false');
  }

  function beginNavFeedback(label: string, triggerEl?: HTMLElement | null): void {
    closeMenus();
    clearTimeout(toastTimer);
    navProgEl?.classList.add('active');
    triggerEl?.classList.add('is-loading');
    const txt = I18N[uiLang].openingLabel(label);
    toastEl.innerHTML = ICONS.spin + ' <span></span>';
    toastEl.querySelector('span')!.textContent = txt;
    toastEl.classList.add('show');
    if (triggerEl === jumpBtn) {
      jumpBtn.innerHTML = ICONS.spin + ' <span></span>';
      jumpBtn.querySelector('span')!.textContent = txt;
    }
  }

  function applyTheme(theme: Theme, persist = true): void {
    uiTheme = theme === 'dark' ? 'dark' : 'light';
    if (uiTheme === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    const tc = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
    if (tc) tc.content = uiTheme === 'dark' ? '#171311' : '#562b38';
    if (themeBtn) {
      themeBtn.innerHTML = uiTheme === 'dark' ? ICONS.sun : ICONS.moon;
      themeBtn.setAttribute('aria-pressed', String(uiTheme === 'dark'));
    }
    if (persist) setSavedTheme(uiTheme);
  }

  function renderJumpMenu(): void {
    jumpMenu.replaceChildren();
    for (const ch of CHAPTERS) {
      const a = document.createElement('a');
      a.className = 'jump-opt';
      a.href = modeHref(ch);
      a.setAttribute('role', 'menuitem');
      a.innerHTML = `<b>${String(ch.n).padStart(2, '0')}</b><span>${uiLang === 'te' ? ch.teTitle : ch.enTitle}</span>`;
      jumpMenu.appendChild(a);
    }
  }

  function renderCompanions(): void {
    companionRow.replaceChildren();
    for (const c of COMPANIONS) {
      const a = document.createElement('a');
      a.className = 'comp-card';
      a.href = modeHref(c);
      const title = uiLang === 'te' ? c.teTitle : c.enTitle;
      const offlineBadge = savedFiles.has(c.file)
        ? `<span class="offline-pill">${ICONS.check} ${t('offlinePill')}</span>`
        : '';
      const goIcon = homeViewMode === 'read' ? ICONS.book : ICONS.playSm;
      a.innerHTML =
        '<span class="comp-left">' +
        `<span class="comp-kicker">${uiLang === 'te' ? c.kindTe : c.kindEn}</span>` +
        `<span class="comp-title">${title}</span>` +
        `<span class="comp-sub">${uiLang === 'te' ? c.teSub : c.enSub}</span>` +
        `<span class="comp-meta"><span>${ICONS.book} ${uiLang === 'te' ? c.countTe : c.countEn}</span><span>${ICONS.clock} ${uiLang === 'te' ? c.durTe : c.durEn}</span>${offlineBadge}</span>` +
        '</span>' +
        `<span class="comp-go" aria-hidden="true">${goIcon}</span>`;
      companionRow.appendChild(a);
    }
  }

  function renderTopicsBar(): void {
    if (!topicRow) return;
    topicRow.replaceChildren();
    const lbl = document.createElement('span');
    lbl.className = 'topic-lbl';
    lbl.textContent = t('topicLabel');
    topicRow.appendChild(lbl);

    for (const topic of CURATED_TOPICS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'topic-pill';
      btn.dataset.topic = topic.id;
      btn.setAttribute('aria-pressed', String(activeTopicId === topic.id));
      btn.textContent = uiLang === 'te' ? topic.titleTe : topic.titleEn;
      btn.onclick = () => {
        activeTopicId = activeTopicId === topic.id ? null : topic.id;
        renderTopicsBar();
        renderFinderPanel();
      };
      topicRow.appendChild(btn);
    }
  }

  function renderFinderPanel(): void {
    if (!finderPanel || !finderList || !finderTitle || !finderSub) return;
    const q = (searchInput.value || '').trim();
    const ql = foldSearchText(q);

    if (ql.length >= 2 && Array.isArray(window.__GITA_BOOK__)) {
      const hits: Array<{
        ch: BookChapterEntry;
        idx: number;
        ref: string;
        text: string;
        mean: string;
        isEnText: boolean;
      }> = [];
      for (const ch of window.__GITA_BOOK__) {
        for (let i = 0; i < ch.sections.length; i++) {
          const sec = ch.sections[i];
          const ref =
            sec.ref ||
            (ch.n >= 1 && ch.n <= 18 && /^(Shloka|Verse)\s+/.test(sec.label || '')
              ? `${ch.n}.${sec.label.replace(/^(Shloka|Verse)\s+/, '')}`
              : sec.label);
          const teStr = (sec.phrases || []).map((p) => p.te).join(' ');
          const enStr = (sec.phrases || []).map((p) => p.en).join(' ');
          const saStr = (sec.phrases || []).map((p) => p.sa).join(' ');
          const mTe = sec.mTe || '';
          const mEn = sec.mEn || '';
          const hay = foldSearchText(`${ref} ${sec.label} ${teStr} ${enStr} ${saStr} ${mTe} ${mEn}`);
          if (hay.includes(ql)) {
            const isEn = uiMode === 'en-en';
            hits.push({
              ch,
              idx: i,
              ref,
              text: isEn ? enStr : teStr,
              mean: uiLang === 'te' ? mTe || mEn : mEn || mTe,
              isEnText: isEn,
            });
            if (hits.length >= 20) break;
          }
        }
        if (hits.length >= 20) break;
      }

      finderPanel.hidden = false;
      finderTitle.textContent = I18N[uiLang].finderSearchTitle(q, hits.length);
      finderSub.textContent = hits.length
        ? I18N[uiLang].finderSearchSub(hits.length)
        : t('finderNoVerses');
      finderList.replaceChildren();
      for (const h of hits) {
        const card = document.createElement('div');
        card.className = 'finder-item';
        card.innerHTML =
          '<div class="finder-item-top">' +
          `<span class="finder-ref">${h.ref}</span>` +
          `<span class="finder-ch">${uiLang === 'te' ? h.ch.cbNameTe : h.ch.cbNameEn}</span>` +
          '</div>' +
          `<div class="finder-text${h.isEnText ? ' en' : ''}"></div>` +
          `<div class="finder-mean"></div>` +
          '<div class="finder-acts">' +
          `<a class="finder-act primary" href="${h.ch.file}?shloka=${h.idx}">${ICONS.playSm} ${t('savedListen')}</a>` +
          `<a class="finder-act" href="reader.html?ch=${h.ch.n}&shloka=${h.idx}">${ICONS.book} ${t('savedRead')}</a>` +
          '</div>';
        card.querySelector('.finder-text')!.textContent = h.text.slice(0, 140) + (h.text.length > 140 ? '…' : '');
        card.querySelector('.finder-mean')!.textContent = h.mean.slice(0, 160) + (h.mean.length > 160 ? '…' : '');
        finderList.appendChild(card);
      }
      return;
    }

    if (activeTopicId) {
      const topic: CuratedTopic | undefined = CURATED_TOPICS.find((x) => x.id === activeTopicId);
      if (topic) {
        finderPanel.hidden = false;
        finderTitle.textContent = uiLang === 'te' ? topic.titleTe : topic.titleEn;
        finderSub.textContent = uiLang === 'te' ? topic.subTe : topic.subEn;
        finderList.replaceChildren();
        for (const v of topic.verses) {
          const meta = findChapterMeta(v.ch);
          const bookCh = (window.__GITA_BOOK__ || []).find((b) => b.n === v.ch);
          const sec = bookCh?.sections[v.idx];
          const textStr = sec
            ? (sec.phrases || []).map((p) => (uiMode === 'en-en' ? p.en : p.te)).join(' ')
            : '';
          const meanStr = sec ? (uiLang === 'te' ? sec.mTe || sec.mEn : sec.mEn || sec.mTe) || '' : '';
          const card = document.createElement('div');
          card.className = 'finder-item';
          card.innerHTML =
            '<div class="finder-item-top">' +
            `<span class="finder-ref">${v.ref}</span>` +
            `<span class="finder-ch">${uiLang === 'te' ? v.titleTe : v.titleEn}</span>` +
            '</div>' +
            `<div class="finder-text${uiMode === 'en-en' ? ' en' : ''}"></div>` +
            `<div class="finder-mean"></div>` +
            '<div class="finder-acts">' +
            `<a class="finder-act primary" href="${meta ? meta.file : 'Bhagavad Gita Chapter 2.html'}?shloka=${v.idx}">${ICONS.playSm} ${t('savedListen')}</a>` +
            `<a class="finder-act" href="reader.html?ch=${v.ch}&shloka=${v.idx}">${ICONS.book} ${t('savedRead')}</a>` +
            '</div>';
          card.querySelector('.finder-text')!.textContent = textStr.slice(0, 140) + (textStr.length > 140 ? '…' : '');
          card.querySelector('.finder-mean')!.textContent = meanStr.slice(0, 160) + (meanStr.length > 160 ? '…' : '');
          finderList.appendChild(card);
        }
        return;
      }
    }

    finderPanel.hidden = true;
    finderList.replaceChildren();
  }

  function renderCatalog(): void {
    const q = (searchInput.value || '').trim().toLowerCase();
    catalogEl.replaceChildren();
    let visible = 0;
    const goIcon = homeViewMode === 'read' ? ICONS.book : ICONS.chevR;
    const lp = getLastPos();
    for (const ch of CHAPTERS) {
      const hay = `${ch.n} ${String(ch.n).padStart(2, '0')} ${ch.enTitle} ${ch.enSub} ${ch.teTitle} ${ch.teSub}`.toLowerCase();
      const match = !q || hay.includes(q);
      const a = document.createElement('a');
      a.className = 'entry';
      a.href = lp && lp.ch === ch.n && homeViewMode !== 'read' ? `${ch.file}?shloka=${lp.idx}` : modeHref(ch);
      if (!match) a.hidden = true;
      else visible++;
      const chTitle = uiLang === 'te' ? ch.teTitle : ch.enTitle;
      const resumePill = lp && lp.ch === ch.n ? `<span class="resume-pill">${t('resumeBadge')(lp.ref)}</span>` : '';
      const offPill = savedFiles.has(ch.file)
        ? `<span class="offline-pill">${ICONS.check} ${t('offlinePill')}</span>`
        : '';
      const dur = uiLang === 'te' ? ch.durTe : ch.durEn;
      const vcount = `${ch.verses} ${t('versesWord')}`;
      a.innerHTML =
        '<div class="entry-top">' +
        `<span class="entry-num">${String(ch.n).padStart(2, '0')}</span>` +
        `<span class="entry-badges">${resumePill}${offPill}<span class="entry-go" aria-hidden="true">${goIcon}</span></span>` +
        '</div>' +
        '<div class="entry-body">' +
        `<span class="name">${chTitle}</span>` +
        `<span class="translation">${uiLang === 'te' ? ch.teSub : ch.enSub}</span>` +
        '</div>' +
        '<div class="entry-foot">' +
        `<span>${ICONS.book} ${vcount}</span>` +
        `<span>${ICONS.clock} ${dur}</span>` +
        '</div>';
      catalogEl.appendChild(a);
    }
    if (visible === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-msg';
      empty.textContent = t('noResults');
      catalogEl.appendChild(empty);
    }
    document.getElementById('sectionMeta')!.textContent = I18N[uiLang].sectionMeta(visible);
    renderFinderPanel();
  }

  function renderOfflineSummary(): void {
    const isWeb = location.protocol === 'http:' || location.protocol === 'https:';
    if (!isWeb || !('caches' in window)) {
      offlineTitle.textContent = t('offlineAvail');
      offlineSub.textContent = t('offlineSub');
      offlineBtn.innerHTML = ICONS.dl + ' <span>' + I18N[uiLang].offlineBtnSave(CHAPTER_FILES.length) + '</span>';
      offlineBtn.disabled = true;
      offlineClearBtn.hidden = true;
      return;
    }
    const n = savedFiles.size;
    const allDone = n === CHAPTER_FILES.length && missingArtCount === 0;
    offlineTitle.textContent = allDone ? t('offlineAll') : I18N[uiLang].offlineCount(n, CHAPTER_FILES.length);
    offlineSub.textContent = t('offlineSub');
    offlineBtn.innerHTML =
      (allDone ? ICONS.check : ICONS.dl) +
      ' <span>' +
      (allDone ? t('offlineBtnAll') : I18N[uiLang].offlineBtnSave(CHAPTER_FILES.length)) +
      '</span>';
    offlineClearBtn.innerHTML = ICONS.trash + ' <span>' + t('offlineClear') + '</span>';
    offlineClearBtn.hidden = n === 0;
  }

  function updateInstallBtnUI(): void {
    if (installBtn.dataset.installed === '1') {
      installBtn.innerHTML = ICONS.check + ' <span>' + t('installedCta') + '</span>';
    } else {
      installBtn.innerHTML = ICONS.dl + ' <span>' + t('installCta') + '</span>';
    }
  }

  function syncHeroModeUI(): void {
    const isRead = homeViewMode === 'read';
    document.getElementById('heroEyebrow')!.textContent = t(isRead ? 'heroEyebrowRead' : 'heroEyebrow');
    if (heroStartCta) {
      if (isRead) {
        heroStartCta.href = 'reader.html';
        heroStartCta.innerHTML = ICONS.book + ' <span>' + t('heroReadFull') + '</span>';
      } else {
        const lp = getLastPos();
        if (lp && lp.file) {
          const chLbl =
            lp.ch === 0
              ? uiLang === 'te'
                ? 'ధ్యానం'
                : 'Dhyana'
              : lp.ch === 19
                ? uiLang === 'te'
                  ? 'మాహాత్మ్యం'
                  : 'Mahatmyam'
                : uiLang === 'te'
                  ? `${lp.ch}వ అధ్యా.`
                  : `Ch ${lp.ch}`;
          heroStartCta.href = `${lp.file}?shloka=${lp.idx || 0}`;
          heroStartCta.innerHTML = ICONS.playSm + ' <span>' + t('heroContinue')(chLbl, lp.ref) + '</span>';
        } else {
          heroStartCta.href = 'Bhagavad Gita Chapter 1.html';
          heroStartCta.innerHTML = ICONS.playSm + ' <span>' + t('heroStart') + '</span>';
        }
      }
    }
    if (dailyPill) {
      const dv = getDailyVerse();
      const chObj = CHAPTERS.find((c) => c.n === dv.ch);
      dailyPill.href = isRead
        ? `reader.html?ch=${dv.ch}&shloka=${dv.idx}`
        : `${chObj ? chObj.file : 'Bhagavad Gita Chapter 2.html'}?shloka=${dv.idx}`;
      dailyPill.innerHTML = ICONS.sparkle + ' <span>' + t('dailyLabel')(dv) + '</span>';
    }
    if (homeModeListenBtn) {
      homeModeListenBtn.innerHTML = ICONS.headphones + ' <span>' + t('homeModeListen') + '</span>';
      homeModeListenBtn.setAttribute('aria-pressed', String(!isRead));
    }
    if (homeModeReadBtn) {
      homeModeReadBtn.innerHTML = ICONS.book + ' <span>' + t('homeModeRead') + '</span>';
      homeModeReadBtn.setAttribute('aria-pressed', String(isRead));
    }
    if (homeVoiceLbl) homeVoiceLbl.textContent = t('voiceLabel');
    for (const b of homeVoiceBtns) {
      const v = b.dataset.voice === 'female' ? 'female' : 'male';
      b.textContent = t(v === 'female' ? 'voiceFemale' : 'voiceMale');
      b.setAttribute('aria-pressed', String(v === voice));
    }
  }

  function renderSavedBtn(): void {
    if (!savedOpenBtn) return;
    const list = getBookmarks();
    savedOpenBtn.setAttribute('data-count', String(list.length));
    savedOpenBtn.innerHTML = ICONS.bm + ' <span>' + t('savedBtnLabel')(list.length) + '</span>';
  }

  function renderSavedDialog(): void {
    if (!savedListEl) return;
    const dlgTitle = document.getElementById('savedDlgTitle');
    if (dlgTitle) dlgTitle.textContent = t('savedDlgTitle');
    if (exportBookmarksBtn) {
      exportBookmarksBtn.innerHTML = ICONS.dl + ' <span>' + t('savedExport') + '</span>';
    }
    const impLbl = document.getElementById('importBookmarksLabel');
    if (impLbl) impLbl.textContent = t('savedImport');

    const list = getBookmarks();
    savedListEl.replaceChildren();
    if (!list.length) {
      const emp = document.createElement('div');
      emp.className = 'sdlg-empty';
      emp.textContent = t('savedEmpty');
      savedListEl.appendChild(emp);
      return;
    }

    for (const item of list) {
      const row = document.createElement('div');
      row.className = 'sdlg-item';
      const showEnText = uiMode === 'en-en';
      const vText = showEnText ? item.en || item.te : item.te || item.en;
      const mText = uiLang === 'te' ? item.mTe || item.mEn : item.mEn || item.mTe;

      const safeIdx = Math.max(0, Math.floor(Number(item.idx) || 0));
      const safeCh = Number.isInteger(item.ch) ? item.ch : 1;
      const safeFile = findChapterMeta(safeCh)?.file || 'index.html';

      row.innerHTML =
        `<div class="sdlg-top"><span class="sdlg-ref"></span><span class="sdlg-ch"></span></div>` +
        `<div class="sdlg-text${showEnText ? ' en' : ''}"></div>` +
        `<div class="sdlg-mean"></div>` +
        '<div class="sdlg-note-wrap"></div>' +
        '<div class="sdlg-actions">' +
        `<a class="sdlg-act primary" href="${safeFile}?shloka=${safeIdx}">${ICONS.playSm} ${t('savedListen')}</a>` +
        `<a class="sdlg-act" href="reader.html?ch=${safeCh}&shloka=${safeIdx}">${ICONS.book} ${t('savedRead')}</a>` +
        `<button type="button" class="sdlg-act js-note">${ICONS.note} ${t('savedNote')}</button>` +
        `<button type="button" class="sdlg-act js-share">${ICONS.share} ${t('savedShare')}</button>` +
        `<button type="button" class="sdlg-act danger js-del">${t('savedRemove')}</button>` +
        '</div>';

      row.querySelector('.sdlg-ref')!.textContent = item.ref || '';
      row.querySelector('.sdlg-ch')!.textContent = item.chName || '';
      row.querySelector('.sdlg-text')!.textContent = vText || '';
      row.querySelector('.sdlg-mean')!.textContent = mText || '';

      const noteWrap = row.querySelector('.sdlg-note-wrap')!;
      const renderNoteDisplay = (b: BookmarkEntry) => {
        noteWrap.replaceChildren();
        if (b.note) {
          const nDiv = document.createElement('div');
          nDiv.className = 'sdlg-note';
          nDiv.textContent = b.note;
          noteWrap.appendChild(nDiv);
        }
      };
      renderNoteDisplay(item);

      const noteBtn = row.querySelector<HTMLButtonElement>('.js-note')!;
      noteBtn.onclick = () => {
        if (noteWrap.querySelector('textarea')) {
          renderNoteDisplay(item);
          return;
        }
        noteWrap.replaceChildren();
        const ta = document.createElement('textarea');
        ta.className = 'sdlg-note-edit';
        ta.value = item.note || '';
        ta.placeholder = t('savedNotePlaceholder');
        const saveNoteBtn = document.createElement('button');
        saveNoteBtn.type = 'button';
        saveNoteBtn.className = 'sdlg-act primary';
        saveNoteBtn.textContent = t('savedEditNote');
        saveNoteBtn.onclick = () => {
          setBookmarkNote(item.key, ta.value);
          item.note = ta.value.trim() || undefined;
          renderNoteDisplay(item);
          showToast(t('savedNoteSaved'));
        };
        noteWrap.append(ta, saveNoteBtn);
        ta.focus();
      };

      const shareBtn = row.querySelector<HTMLButtonElement>('.js-share')!;
      shareBtn.onclick = async () => {
        const url = new URL(`${item.file}?shloka=${item.idx}`, location.href).href;
        const txt = [item.ref, vText, mText, url].filter(Boolean).join('\n\n');
        if (navigator.share) {
          try {
            await navigator.share({ title: `${item.chName} (${item.ref})`, text: txt });
            return;
          } catch {}
        }
        try {
          await navigator.clipboard.writeText(txt);
          showToast('Copied');
        } catch {}
      };

      const delBtn = row.querySelector<HTMLButtonElement>('.js-del')!;
      delBtn.onclick = () => {
        const updated = getBookmarks().filter((b) => b && b.key !== item.key);
        writeBookmarks(updated);
        renderSavedBtn();
        renderSavedDialog();
      };

      savedListEl.appendChild(row);
    }
  }

  function applyUIMode(mode: UiMode, persist = true): void {
    if (!MODES[mode]) mode = 'en-te';
    uiMode = mode;
    uiLang = MODES[mode].ui;
    if (persist) setSavedUiMode(mode);

    document.documentElement.lang = uiLang === 'te' ? 'te' : 'en';
    document.title = t('docTitle');
    document.getElementById('brandTitle')!.textContent = t('brandTitle');
    document.getElementById('brandSub')!.textContent = t('brandSub');
    langBtnLabel.textContent = MODES[mode].pill;
    document.getElementById('langMenuHead')!.textContent = t('langMenuHead');
    for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
      const k = el.getAttribute('data-i18n') as keyof (typeof I18N)['en'];
      const val = k ? I18N[uiLang][k] : '';
      if (typeof val === 'string') el.textContent = val;
    }
    for (const opt of langOpts) {
      opt.setAttribute('aria-checked', String(opt.dataset.mode === mode));
    }

    document.getElementById('heroTitle')!.innerHTML = t('heroHtml');
    document.getElementById('heroDesc')!.textContent = t('heroDesc');
    syncHeroModeUI();
    jumpBtn.innerHTML = '<span>' + t('jumpBtn') + '</span> ' + ICONS.chevD;
    document.getElementById('heroStatsBadge')!.innerHTML = t('statsHtml');
    document.getElementById('index-title')!.textContent = t('indexHeading');
    searchInput.placeholder = t('searchPlaceholder');
    document.getElementById('footerLeft')!.textContent = t('footerLeft');
    document.getElementById('footerRight')!.textContent = t('footerRight');

    updateInstallBtnUI();
    renderSavedBtn();
    renderJumpMenu();
    renderCompanions();
    renderTopicsBar();
    renderCatalog();
    renderOfflineSummary();
  }

  function clearNavFeedback(): void {
    navProgEl?.classList.remove('active');
    toastEl.classList.remove('show');
    for (const el of document.querySelectorAll('.is-loading')) el.classList.remove('is-loading');
    jumpBtn.innerHTML = '<span>' + t('jumpBtn') + '</span> ' + ICONS.chevD;
    applyTheme(getSavedTheme(), false);
    voice = getSavedVoice();
    syncHeroModeUI();
    renderCatalog();
    renderSavedBtn();
  }

  window.addEventListener('pageshow', clearNavFeedback);

  langBtn.onclick = (e) => {
    e.stopPropagation();
    const was = langMenu.classList.contains('open');
    closeMenus();
    if (!was) {
      langMenu.classList.add('open');
      langBtn.setAttribute('aria-expanded', 'true');
    }
  };
  jumpBtn.onclick = (e) => {
    e.stopPropagation();
    const was = jumpMenu.classList.contains('open');
    closeMenus();
    if (!was) {
      jumpMenu.classList.add('open');
      jumpBtn.setAttribute('aria-expanded', 'true');
    }
  };
  for (const opt of langOpts) {
    opt.onclick = (e) => {
      e.stopPropagation();
      const chosen = (opt.dataset.mode || 'en-te') as UiMode;
      applyUIMode(chosen, true);
      closeMenus();
      showToast(I18N[uiLang].toastSaved(MODES[chosen].pill));
    };
  }

  function setHomeViewMode(mode: 'listen' | 'read'): void {
    homeViewMode = mode;
    setSavedHomeView(mode);
    syncHeroModeUI();
    renderJumpMenu();
    renderCompanions();
    renderCatalog();
  }
  if (homeModeListenBtn) homeModeListenBtn.onclick = () => setHomeViewMode('listen');
  if (homeModeReadBtn) homeModeReadBtn.onclick = () => setHomeViewMode('read');
  for (const b of homeVoiceBtns) {
    b.onclick = () => {
      voice = b.dataset.voice === 'female' ? 'female' : 'male';
      setSavedVoice(voice);
      syncHeroModeUI();
      showToast(t(voice === 'female' ? 'voiceToastFemale' : 'voiceToastMale'));
    };
  }
  if (themeBtn) themeBtn.onclick = () => applyTheme(uiTheme === 'dark' ? 'light' : 'dark', true);
  if (finderCloseBtn) {
    finderCloseBtn.addEventListener('click', () => {
      activeTopicId = null;
      if (searchInput.value.trim().length >= 2) searchInput.value = '';
      renderTopicsBar();
      renderCatalog();
    });
  }

  let savedDlgHasHistory = false;
  const closeSavedWithHistory = () => {
    if (!savedDialog?.open) return;
    if (savedDlgHasHistory) {
      savedDlgHasHistory = false;
      try {
        history.back();
        return;
      } catch {}
    }
    savedDialog.close();
  };
  if (savedOpenBtn && savedDialog) {
    savedOpenBtn.onclick = () => {
      renderSavedDialog();
      if (!savedDialog.open && !savedDlgHasHistory) {
        try {
          history.pushState({ ...(history.state || {}), homeDlg: 'saved' }, '', location.href);
          savedDlgHasHistory = true;
        } catch {}
      }
      savedDialog.showModal();
    };
  }
  if (closeSavedDialog && savedDialog) closeSavedDialog.addEventListener('click', closeSavedWithHistory);
  if (savedDialog) {
    savedDialog.addEventListener('click', (e) => {
      if (e.target === savedDialog) closeSavedWithHistory();
    });
    savedDialog.addEventListener('cancel', () => {
      if (savedDlgHasHistory) {
        savedDlgHasHistory = false;
        try {
          history.back();
        } catch {}
      }
    });
  }
  window.addEventListener('popstate', (e) => {
    const st = e.state as { homeDlg?: string } | null;
    if (savedDialog?.open && st?.homeDlg !== 'saved') {
      savedDlgHasHistory = false;
      savedDialog.close();
    }
  });

  if (exportBookmarksBtn) {
    exportBookmarksBtn.addEventListener('click', () => {
      const payload = exportBookmarksPayload();
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bhagavad-gita-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(t('savedExported'));
    });
  }
  if (importBookmarksInput) {
    importBookmarksInput.addEventListener('change', async () => {
      const f = importBookmarksInput.files?.[0];
      importBookmarksInput.value = '';
      if (!f) return;
      try {
        const res = importBookmarksPayload(await f.text());
        renderSavedBtn();
        renderSavedDialog();
        showToast(t('savedImported')(res.added + res.updated));
      } catch {
        showToast('Invalid JSON backup file');
      }
    });
  }

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const navLink = target?.closest<HTMLAnchorElement>('a.jump-opt, #heroStartCta, #dailyPill, a.comp-card, a.entry, a.finder-act');
    if (navLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0 && !navLink.target) {
      e.preventDefault();
      let label = '';
      if (navLink.id === 'heroStartCta') {
        if (homeViewMode === 'read') label = uiLang === 'te' ? 'సంపూర్ణ గీత' : 'Full Book';
        else label = uiLang === 'te' ? '1వ అధ్యాయం' : 'Chapter 1';
        beginNavFeedback(label, navLink);
      } else if (navLink.classList.contains('jump-opt')) {
        const numEl = navLink.querySelector('b');
        label =
          uiLang === 'te'
            ? `${parseInt(numEl?.textContent || '0', 10)}వ అధ్యాయం`
            : `Chapter ${parseInt(numEl?.textContent || '0', 10)}`;
        beginNavFeedback(label, jumpBtn);
      } else {
        label = navLink.querySelector('.name, .comp-title, span')?.textContent?.trim() || (uiLang === 'te' ? 'అధ్యాయం' : 'chapter');
        beginNavFeedback(label, navLink);
      }
      const dest = navLink.href;
      requestAnimationFrame(() => {
        window.location.assign(dest);
      });
      return;
    }
    if (target && !langMenu.contains(target) && target !== langBtn && !jumpMenu.contains(target) && target !== jumpBtn) {
      closeMenus();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenus();
  });

  searchInput.addEventListener('input', renderCatalog);

  // PWA & Offline Manager
  const isWeb = location.protocol === 'http:' || location.protocol === 'https:';
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  let deferredPrompt: BeforeInstallPromptEvent | null = null;

  if (isStandalone) {
    installBtn.hidden = false;
    installBtn.dataset.installed = '1';
  } else if (isWeb) {
    installBtn.hidden = false;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    installBtn.hidden = false;
    installBtn.dataset.installed = '0';
    updateInstallBtnUI();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installBtn.dataset.installed = '1';
    updateInstallBtnUI();
  });
  installBtn.onclick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res && res.outcome === 'accepted') {
        installBtn.dataset.installed = '1';
        updateInstallBtnUI();
      }
      deferredPrompt = null;
    } else if (installBtn.dataset.installed !== '1') {
      installHelpDialog.showModal();
    }
  };
  closeInstallDialog.onclick = () => installHelpDialog.close();

  if (isWeb && 'serviceWorker' in navigator) {
    setupServiceWorkerAutoUpdate({ onSyncMessage: () => void maybeAutoSyncOffline() });
    navigator.serviceWorker.ready
      .then(() => refreshOfflineStatus().then(() => maybeAutoSyncOffline()))
      .catch(() => {});
  }

  const absUrl = (rel: string) => new URL(rel.startsWith('./') ? rel : './' + rel, location.href).href;

  async function hasOfflineOptIn(): Promise<boolean> {
    if (getAutoOfflineFlag()) return true;
    if (isWeb && 'caches' in window) {
      try {
        const cache = await caches.open(CACHE_NAME);
        if (await cache.match('./_offline_opted_in')) return true;
      } catch {}
    }
    return false;
  }

  async function refreshOfflineStatus(): Promise<void> {
    savedFiles.clear();
    missingArtCount = ART_FILES.length;
    if (isWeb && 'caches' in window) {
      const cache = await caches.open(CACHE_NAME);
      const keys = await cache.keys();
      const cachedPaths = new Set(keys.map((r) => decodeURIComponent(new URL(r.url).pathname)));
      const hasAsset = (rel: string) => cachedPaths.has(decodeURIComponent(new URL(absUrl(rel)).pathname));
      for (const ch of ALL_CHAPTERS) {
        const hasFem = !hasVoiceVariant(ch.slug) || hasAsset(getAudioUrlForVoice(ch.slug, ch.audio, 'female'));
        if (hasAsset(ch.file) && hasAsset(ch.audio) && hasFem) savedFiles.add(ch.file);
      }
      missingArtCount = ART_FILES.reduce((miss, rel) => miss + (hasAsset(rel) ? 0 : 1), 0);
    }
    renderCompanions();
    renderCatalog();
    renderOfflineSummary();
  }

  let isOfflineDownloading = false;
  async function runOfflineDownload(auto = false): Promise<void> {
    if (!isWeb || !('caches' in window) || isOfflineDownloading) return;
    if (auto && !navigator.onLine) return;
    isOfflineDownloading = true;
    try {
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
      setAutoOfflineFlag(true);
      offlineBtn.disabled = true;
      offlineClearBtn.hidden = true;
      offlineProg.classList.add('active');
      const cache = await caches.open(CACHE_NAME);
      try {
        await cache.put('./_offline_opted_in', new Response('1', { headers: { 'Content-Type': 'text/plain' } }));
      } catch {}

      let done = 0;
      let failed = 0;
      const totalSteps = CORE_ASSETS.length + ALL_CHAPTERS.length * 2 + CHAPTERS.length + ART_FILES.length;
      const bumpProg = () => {
        done++;
        offlineFill.style.width = Math.min(100, Math.round((done / totalSteps) * 100)) + '%';
      };

      for (const rel of CORE_ASSETS) {
        const u = absUrl(rel);
        try {
          if (!(await cache.match(u, { ignoreSearch: true }))) {
            const res = await fetch(u, { cache: 'reload', headers: { 'X-Gita-Prefetch': '1' } });
            if (res.ok && res.status === 200) {
              const ct = res.headers.get('Content-Type') || 'application/octet-stream';
              await cache.put(u, new Response(await res.arrayBuffer(), { status: 200, headers: { 'Content-Type': ct } }));
            }
          }
        } catch {}
        bumpProg();
      }

      for (let i = 0; i < ALL_CHAPTERS.length; i++) {
        const ch = ALL_CHAPTERS[i];
        const verb = auto ? 'Updating offline' : 'Downloading';
        offlineTitle.textContent = `${verb} ${ch.file.replace('.html', '')} (${i + 1}/${ALL_CHAPTERS.length})…`;

        const chAssets: Array<readonly [string, string]> = [
          [absUrl(ch.file), 'text/html; charset=utf-8'],
          [absUrl(ch.audio), 'audio/mpeg'],
        ];
        if (hasVoiceVariant(ch.slug)) {
          chAssets.push([absUrl(getAudioUrlForVoice(ch.slug, ch.audio, 'female')), 'audio/mpeg']);
        }
        for (const [assetUrl, fallbackCt] of chAssets) {
          try {
            if (!(await cache.match(assetUrl, { ignoreSearch: true }))) {
              const res = await fetch(assetUrl, { cache: 'reload', headers: { 'X-Gita-Prefetch': '1' } });
              if (res.ok && res.status === 200) {
                const buf = await res.arrayBuffer();
                const ct = res.headers.get('Content-Type') || fallbackCt;
                const headers: Record<string, string> = { 'Content-Type': ct };
                if (fallbackCt === 'audio/mpeg') {
                  headers['Accept-Ranges'] = 'bytes';
                  headers['Content-Length'] = String(buf.byteLength);
                }
                await cache.put(assetUrl, new Response(buf, { status: 200, headers }));
              } else {
                failed++;
              }
            }
          } catch {
            failed++;
          }
          bumpProg();
        }
      }

      if (ART_FILES.length) {
        offlineTitle.textContent = (auto ? 'Updating' : 'Downloading') + ' sacred artwork…';
        for (let k = 0; k < ART_FILES.length; k += 8) {
          await Promise.all(
            ART_FILES.slice(k, k + 8).map(async (rel) => {
              const u = absUrl(rel);
              try {
                if (!(await cache.match(u, { ignoreSearch: true }))) {
                  const res = await fetch(u, { cache: 'reload', headers: { 'X-Gita-Prefetch': '1' } });
                  if (res.ok && res.status === 200) {
                    await cache.put(u, new Response(await res.arrayBuffer(), { status: 200, headers: { 'Content-Type': 'image/jpeg' } }));
                  }
                }
              } catch {}
              bumpProg();
            }),
          );
        }
      }

      offlineProg.classList.remove('active');
      offlineBtn.disabled = false;
      await refreshOfflineStatus();
      if (failed > 0) {
        offlineSub.textContent = `Some assets (${failed}) could not download (check connection and tap again).`;
      }
    } finally {
      isOfflineDownloading = false;
    }
  }

  offlineBtn.onclick = () => void runOfflineDownload(false);
  offlineClearBtn.onclick = async () => {
    if (!('caches' in window)) return;
    setAutoOfflineFlag(false);
    const cache = await caches.open(CACHE_NAME);
    try {
      await cache.delete('./_offline_opted_in');
    } catch {}
    for (const ch of ALL_CHAPTERS) {
      await cache.delete(absUrl(ch.file), { ignoreSearch: true });
      await cache.delete(absUrl(ch.audio), { ignoreSearch: true });
      if (hasVoiceVariant(ch.slug)) {
        await cache.delete(absUrl(getAudioUrlForVoice(ch.slug, ch.audio, 'female')), { ignoreSearch: true });
      }
    }
    await refreshOfflineStatus();
  };

  async function maybeAutoSyncOffline(): Promise<void> {
    if (!isWeb || !navigator.onLine) return;
    if ((await hasOfflineOptIn()) && (savedFiles.size < CHAPTER_FILES.length || missingArtCount > 0)) {
      await runOfflineDownload(true);
    }
  }

  window.addEventListener('online', () => void maybeAutoSyncOffline());

  applyTheme(uiTheme, false);
  applyUIMode(uiMode, false);
  void refreshOfflineStatus().then(() => maybeAutoSyncOffline());
}

initHomePage();
