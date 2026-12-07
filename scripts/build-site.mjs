import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { build as esbuild } from 'esbuild';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'assets');
const CHAPTERS_DIR = path.join(ROOT, 'data', 'chapters');
const WORDS_DIR = path.join(ROOT, 'data', 'words');

fs.mkdirSync(ASSETS_DIR, { recursive: true });

const SLUGS_ORDER = [
  'dhyana',
  ...Array.from({ length: 18 }, (_, i) => `ch${String(i + 1).padStart(2, '0')}`),
  'mahatmyam',
];

function safeScriptJson(obj) {
  return JSON.stringify(obj).replace(/<\//g, '<\\/');
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const HEAD_META = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#562b38">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Bhagavad Gita">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="icon" type="image/png" sizes="192x192" href="./icons/icon-192.png">
<link rel="icon" type="image/png" sizes="512x512" href="./icons/icon-512.png">
<link rel="apple-touch-icon" sizes="180x180" href="./icons/icon-180.png">
<script>try{if(localStorage.getItem('gita_theme')==='dark'){document.documentElement.dataset.theme='dark';var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content='#171311'}}catch{}</script>`;

const LANG_DROPDOWN_HTML = `<div class="lang-wrap">
  <button type="button" class="lang-btn" id="langBtn" aria-haspopup="menu" aria-expanded="false" aria-label="Language and script settings">
    <svg class="lang-globe" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14 14 0 0 1 0 19M12 2.5a14 14 0 0 0 0 19"/></svg>
    <span id="langBtnLabel">EN + తెలుగు</span>
    <svg class="lang-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
  </button>
  <div class="lang-menu" id="langMenu" role="menu" aria-label="Choose language mode">
    <div class="lang-menu-head" id="langMenuHead">Language &amp; Shloka Default</div>
    <button type="button" class="lang-opt" role="menuitemradio" data-mode="en-te" aria-checked="true">
      <span class="lang-opt-main"><span class="lang-opt-title" data-i18n="modeEnTeTitle">English + తెలుగు (Default)</span><span class="lang-opt-sub" data-i18n="modeEnTeSub">English menus · Telugu shlokas</span></span>
      <span class="lang-check" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg></span>
    </button>
    <button type="button" class="lang-opt" role="menuitemradio" data-mode="te-te" aria-checked="false">
      <span class="lang-opt-main"><span class="lang-opt-title" data-i18n="modeTeTeTitle">తెలుగు (Pure Telugu)</span><span class="lang-opt-sub" data-i18n="modeTeTeSub">తెలుగు మెనూ · తెలుగు శ్లోకాలు</span></span>
      <span class="lang-check" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg></span>
    </button>
    <button type="button" class="lang-opt" role="menuitemradio" data-mode="en-en" aria-checked="false">
      <span class="lang-opt-main"><span class="lang-opt-title" data-i18n="modeEnEnTitle">English (IAST)</span><span class="lang-opt-sub" data-i18n="modeEnEnSub">English menus · English IAST shlokas</span></span>
      <span class="lang-check" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg></span>
    </button>
  </div>
</div>`;

function buildHomeHtml() {
  return `<!doctype html>
<html lang="en"><head>
${HEAD_META}
<title>Bhagavad Gita · Listening &amp; Chanting Library</title>
<link rel="stylesheet" href="./assets/home.css">
</head>
<body>
<div class="page">
<header class="top">
  <a class="brand" href="#chapters">
    <img src="./icons/icon-192.png" alt="" class="brand-logo" width="38" height="38">
    <span class="brand-text"><b id="brandTitle">BHAGAVAD GITA</b><small id="brandSub">Listening &amp; Chanting Library · 20 Recordings</small></span>
  </a>
  <div class="top-right">
    <button type="button" class="theme-btn" id="themeBtn" aria-label="Toggle evening dark theme" aria-pressed="false"></button>
    ${LANG_DROPDOWN_HTML}
    <button type="button" id="installBtn" class="app-install-btn" hidden></button>
  </div>
</header>

<main>
  <section class="hero">
    <div class="hero-copy">
      <div class="hero-eyebrow"><span class="hero-bar" aria-hidden="true"></span><span id="heroEyebrow">THE LISTENING EDITION</span></div>
      <h1 id="heroTitle">Bhagavad <em>Gita.</em></h1>
      <p id="heroDesc">Immerse yourself in the timeless dialogue between Sri Krishna and Arjuna—eighteen chapters of sacred wisdom, devotion, and inner clarity, chanted verse by verse.</p>
      <div class="hero-mode-seg" id="heroModeSwitch" role="group" aria-label="Library experience mode">
        <button type="button" class="hmode-btn" id="homeModeListen" aria-pressed="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg> <span>Listening Mode</span></button>
        <button type="button" class="hmode-btn" id="homeModeRead" aria-pressed="false"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg> <span>Reading Mode</span></button>
      </div>
      <div class="hero-actions">
        <a class="hero-cta" id="heroStartCta" href="Bhagavad Gita Chapter 1.html"></a>
        <div class="jump-wrap">
          <button type="button" class="jump-btn" id="jumpBtn" aria-haspopup="menu" aria-expanded="false"></button>
          <div class="jump-menu" id="jumpMenu" role="menu" aria-label="Jump to chapter"></div>
        </div>
      </div>
      <a class="daily-pill" id="dailyPill" href="Bhagavad Gita Chapter 2.html?shloka=47"></a>
    </div>
    <div class="hero-art" aria-hidden="true">
      <div class="sanctuary-ring">
        <img src="./icons/gita-medallion.png" alt="Sri Krishna imparting the Bhagavad Gita to Arjuna" width="190" height="190">
      </div>
      <div class="art-stats" id="heroStatsBadge"><b>18</b> Chapters &nbsp;·&nbsp; <b>700</b> Verses</div>
    </div>
  </section>

  <section class="companion-row" id="companionRow" aria-label="Opening and closing recitations"></section>

  <section id="chapters" aria-labelledby="index-title">
    <div class="section-head">
      <div class="section-titles">
        <h2 id="index-title">Chapter index</h2>
        <span class="section-meta" id="sectionMeta">18 chapters · 20 recordings available</span>
      </div>
      <div class="section-tools">
        <div class="hero-voice-seg" id="homeVoiceSwitch" role="group" aria-label="Reciter voice">
          <span class="hvoice-lbl" id="homeVoiceLbl">Voice</span>
          <div class="hvoice-pills">
            <button type="button" class="hvoice-btn" data-voice="male" aria-pressed="true">Male</button>
            <button type="button" class="hvoice-btn" data-voice="female" aria-pressed="false">Female</button>
          </div>
        </div>
        <button type="button" class="saved-open-btn" id="savedOpenBtn" data-count="0"></button>
        <div class="search-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.8-3.8"/></svg>
          <input type="search" id="searchInput" class="search-input" placeholder="Search chapter, verse, or meaning…" aria-label="Search chapters and verses">
        </div>
      </div>
    </div>
    <div class="topic-row" id="topicRow" aria-label="Curated guidance topics"></div>
    <div class="finder-panel" id="finderPanel" hidden>
      <div class="finder-head">
        <div class="finder-head-copy"><b id="finderTitle"></b><small id="finderSub"></small></div>
        <button type="button" class="finder-close" id="finderCloseBtn" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="finder-list" id="finderList"></div>
    </div>
    <div class="catalog" id="catalog"></div>
  </section>

  <section class="offline-panel" aria-label="Offline app storage">
    <div class="offline-left">
      <div class="offline-ico" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>
      </div>
      <div class="offline-copy">
        <b id="offlineTitle">Offline library · Checking saved chapters…</b>
        <small id="offlineSub">Chapters you visit or download stay available offline (~118 MB for Male/companion MP3s, artwork &amp; text). Female voice streams online to save device storage.</small>
        <div class="offline-prog" id="offlineProg"><i id="offlineFill"></i></div>
      </div>
    </div>
    <div class="offline-btns">
      <button type="button" id="offlineBtn" class="offline-btn"></button>
      <button type="button" id="offlineClearBtn" class="offline-clear" hidden></button>
    </div>
  </section>
</main>

<footer class="footer"><span id="footerLeft">BHAGAVAD GITA · THE LISTENING EDITION</span><span id="footerRight">LISTEN · CHANT · VERIFY</span></footer>
</div>

<div class="nav-prog" id="navProg" aria-hidden="true"></div>
<div class="toast" id="toast" role="status"></div>

<dialog id="savedDialog" class="saved-dlg" aria-labelledby="savedDlgTitle">
  <div class="sdlg-head">
    <h2 id="savedDlgTitle">Saved Shlokas &amp; Notes</h2>
    <div class="sdlg-head-tools">
      <button type="button" class="sdlg-tool" id="exportBookmarksBtn"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg><span>Backup JSON</span></button>
      <label class="sdlg-tool" for="importBookmarksInput"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg><span id="importBookmarksLabel">Restore</span><input type="file" id="importBookmarksInput" accept=".json,application/json" hidden></label>
      <button type="button" class="sdlg-close" id="closeSavedDialog" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
    </div>
  </div>
  <div class="sdlg-list" id="savedList"></div>
</dialog>

<dialog id="installHelpDialog">
  <h2 id="dlgTitle">Install Bhagavad Gita</h2>
  <p id="dlgIntro">You can add this Gita library as a standalone app with offline listening:</p>
  <ul>
    <li id="dlgChrome"><b>Chrome (Android / Desktop):</b> Open the browser menu (<b>⋮</b> or address-bar icon) and tap <b>Install app</b> or <b>Add to Home screen</b>.</li>
    <li id="dlgSafari"><b>iPhone / iPad (Safari):</b> Tap the <b>Share</b> button and choose <b>Add to Home Screen</b>.</li>
  </ul>
  <button type="button" id="closeInstallDialog">Got it</button>
</dialog>

<script defer src="./assets/book-data.js"></script>
<script defer src="./assets/home.js"></script>
</body></html>
`;
}

function buildReaderHtml() {
  return `<!doctype html>
<html lang="en"><head>
${HEAD_META}
<title>Bhagavad Gita · Reading Edition</title>
<link rel="stylesheet" href="./assets/reader.css">
</head>
<body>
<div class="page">
<header class="top">
  <a class="brand" href="index.html">
    <img src="./icons/icon-192.png" alt="" class="brand-logo" width="36" height="36">
    <span class="brand-text"><b id="brandTitle">BHAGAVAD GITA</b><small id="brandSub">Reading Edition</small></span>
  </a>
  <div class="top-right">
    <button type="button" class="theme-btn" id="themeBtn" aria-label="Toggle evening dark theme" aria-pressed="false"></button>
    ${LANG_DROPDOWN_HTML}
    <a class="back-link" id="backLink" href="index.html"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6"/></svg> <span>Library</span></a>
  </div>
</header>

<section class="book-hero">
  <div class="eyebrow"><span class="ebar" aria-hidden="true"></span><span id="heroEyebrow"></span></div>
  <h1 id="heroTitle"></h1>
  <p id="heroDesc"></p>
  <div class="hero-meta">
    <span id="heroStats"></span>
    <a class="listen-ch-link" id="listenChLink" href="#" hidden></a>
    <button type="button" class="listen-ch-link" id="resumeBookBtn" hidden></button>
  </div>
</section>

<div class="ctrl-shell">
  <div class="ctrl-nav-row">
    <div class="ctrl-left">
      <div class="ch-pick-wrap">
        <button type="button" class="ch-pick-btn" id="chPickBtn" aria-haspopup="menu" aria-expanded="false"></button>
        <div class="ch-pick-menu" id="chPickMenu" role="menu" aria-label="Select chapter"></div>
      </div>
      <div class="search-mini">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7.5"/><path d="m20 20-3.8-3.8"/></svg>
        <input type="search" id="bookSearch" placeholder="Search shloka (e.g. 12.13)…" aria-label="Search shlokas">
      </div>
    </div>
    <div class="ctrl-right">
      <div class="font-seg" role="group" aria-label="Text size">
        <button type="button" class="tbtn" id="fontDownBtn" aria-label="Decrease text size">A−</button>
        <span class="font-val" id="fontVal">100%</span>
        <button type="button" class="tbtn" id="fontUpBtn" aria-label="Increase text size">A+</button>
      </div>
      <button type="button" class="tbtn print-btn" id="printBtn" aria-label="Save PDF or print"></button>
    </div>
  </div>
  <div class="ctrl-text-bar">
    <div class="ctrl-group">
      <span class="ctrl-lbl" id="lblScript">Script</span>
      <div class="seg-pill" role="group" aria-label="Display script">
        <button type="button" class="seg-btn rscript-btn" data-script="te" aria-pressed="true">తెలుగు</button>
        <button type="button" class="seg-btn rscript-btn" data-script="en" aria-pressed="false">English</button>
        <button type="button" class="seg-btn rscript-btn" data-script="sa" aria-pressed="false">संस्कृतम्</button>
        <button type="button" class="seg-btn rscript-btn" data-script="both" aria-pressed="false" id="scriptBothBtn">Both</button>
      </div>
    </div>
    <div class="ctrl-group">
      <span class="ctrl-lbl" id="lblMeaning">Study</span>
      <div class="study-seg" id="rdrStudySeg" role="group" aria-label="Study detail">
        <button type="button" class="rdr-study-btn" data-rstudy="meaning" aria-pressed="true"><span>Meaning</span></button>
        <button type="button" class="rdr-study-btn" id="wbwToggleBtn" data-rstudy="words" aria-pressed="false"><span>Words</span></button>
        <button type="button" class="rdr-study-btn" data-rstudy="both" aria-pressed="false"><span>Both</span></button>
        <button type="button" class="rdr-study-btn" data-rstudy="off" aria-pressed="false" id="mOffBtn"><span>Off</span></button>
      </div>
    </div>
    <div class="ctrl-group" id="rdrLangGroup">
      <span class="ctrl-lbl" id="lblStudyLang">Lang</span>
      <div class="seg-pill" id="rdrLangPill" role="group" aria-label="Study language">
        <button type="button" class="seg-btn mopt-btn" data-mopt="te" aria-pressed="true">తెలుగు</button>
        <button type="button" class="seg-btn mopt-btn" data-mopt="en" aria-pressed="false">English</button>
      </div>
    </div>
  </div>
</div>

<audio id="readerPlayer" preload="none"></audio>
<main class="book-sheet" id="bookRoot"></main>

<nav class="book-pager" id="bookPager" aria-label="Chapter pagination">
  <button type="button" class="pnav-btn" id="prevChBtn" hidden></button>
  <button type="button" class="pnav-top" id="topBtn"></button>
  <button type="button" class="pnav-btn primary" id="nextChBtn" hidden></button>
</nav>

<footer class="footer"><span id="footerLeft"></span><span id="footerRight"></span></footer>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<script defer src="./assets/book-data.js"></script>
<script defer src="./assets/words-data.js"></script>
<script defer src="./assets/reader.js"></script>
</body></html>
`;
}

function buildChapterHtml(chData) {
  const info = chData.info;
  return `<!doctype html>
<html lang="en"><head>
${HEAD_META}
<title>${escapeHtml(info.docTitleEn)}</title>
<link rel="stylesheet" href="./assets/chapter.css">
</head>
<body><script>if(location.search.indexOf('view=read')!==-1||location.hash==='#read')document.body.classList.add('book-read-mode');</script>
<div class="page-art-bg" id="pageArtBg" aria-hidden="true"${info.art && info.art.length ? '' : ' hidden'}><img class="page-art-img" id="pageArtImg" src="${escapeHtml(info.art && info.art[0] ? info.art[0] : './icons/gita-medallion.png')}" alt=""></div>
<main class="page">
<header class="top">
  <a class="identity" href="index.html">
    <img src="./icons/icon-192.png" alt="" class="brand-logo" width="38" height="38">
    <div class="identity-text"><b id="brandTitle">BHAGAVAD GITA</b><small id="brandSub">${escapeHtml(info.brandSubEn)}</small></div>
  </a>
  <div class="top-right">
    <div class="top-prefs">
      <button type="button" class="theme-btn" id="themeBtn" aria-label="Toggle evening dark theme" aria-pressed="false"></button>
      ${LANG_DROPDOWN_HTML}
    </div>
    <span class="top-sep" aria-hidden="true"></span>
    <a class="back-link" id="backLink" href="index.html"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6"/></svg> <span>Chapter Library</span></a>
  </div>
</header>
<nav class="ch-rail" aria-label="Chapter navigation">
  <div class="ch-rail-slot left"><a class="ch-rail-btn prev" id="railPrevBtn" href="#" hidden></a></div>
  <div class="top-ch-wrap"><button type="button" class="top-ch-btn" id="topChBtn" aria-haspopup="menu" aria-expanded="false"></button><div class="top-ch-menu" id="topChMenu" role="menu" aria-label="Switch chapter"></div></div>
  <div class="ch-rail-slot right"><a class="ch-rail-btn next" id="railNextBtn" href="#" hidden></a></div>
</nav>

<section class="hero">
  <div class="intro">
    <div class="chapter-eyebrow" id="chapterBadge"><span class="ce-bar" aria-hidden="true"></span><span class="ce-num" id="cbNum">${escapeHtml(info.cbNumEn)}</span><span class="ce-dot" aria-hidden="true">·</span><span class="ce-name" id="cbName">${escapeHtml(info.cbNameEn)}</span></div>
    <h1 id="heroTitle">${info.heroHtmlEn}</h1>
    <p id="heroDesc">${escapeHtml(info.heroDescEn)}</p>
    <div class="chapter-line"><span id="heroVerses"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg> <b>${escapeHtml(info.versesTextEn)}</b></span><span id="heroDur"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M12 7v5.2l3.4 2"/></svg> ${escapeHtml(info.durTextEn)}</span></div>
    <div class="ch-mode-seg" id="heroModeSwitch" role="group" aria-label="Chapter experience mode">
      <button type="button" class="chmode-btn" id="chModeListenBtn" aria-pressed="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg> <span>Listen &amp; Practice</span></button>
      <button type="button" class="chmode-btn" id="chModeArtBtn" aria-pressed="false"${info.art && info.art.length ? '' : ' hidden'}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg> <span>Art Card</span></button>
      <button type="button" class="chmode-btn" id="chModeReadBtn" aria-pressed="false"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg> <span>Read Book</span></button>
    </div>
  </div>

  <section class="sound-card" id="soundCard" aria-label="Chapter audio">
    <div class="sound-inner">
      <div class="card-head">
        <div class="card-top-row">
          <div class="kicker" id="cardKicker">${escapeHtml(info.kickerEn)}</div>
          <div class="card-actions">
            <div class="step-group" role="group" aria-label="Shloka navigation">
              <button type="button" class="track-step" id="prevShlokaBtn" aria-label="Previous shloka" title="Previous shloka"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
              <span class="step-count" id="stepCount">1 / ${chData.sections.length}</span>
              <button type="button" class="track-step" id="nextShlokaBtn" aria-label="Next shloka" title="Next shloka"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
            </div>
          </div>
        </div>
        <div class="card-titles">
          <div id="trackTitle" class="track-title">${escapeHtml(chData.sections[0]?.label || '')}</div>
        </div>
      </div>
      <div id="trackSub" class="track-sub">${escapeHtml(info.cbNameEn)}</div>

      <div id="shlokaBox" class="shloka-box" aria-live="polite">
        <div class="shloka-head">
          <div id="shlokaSpeaker" class="shloka-speaker"></div>
          <div class="script-toggle" role="group" aria-label="Display script">
            <button type="button" class="script-btn" data-script="te" aria-pressed="true">తెలుగు</button>
            <button type="button" class="script-btn" data-script="en" aria-pressed="false">English</button>
            <button type="button" class="script-btn" data-script="sa" aria-pressed="false">संस्कृतम्</button>
            <button type="button" class="script-btn" data-script="both" aria-pressed="false" id="scriptBothBtn">Both</button>
          </div>
        </div>
        <div id="shlokaLines" class="shloka-lines"></div>
        <div id="shlokaSaSub" class="shloka-sa-sub" hidden></div>
        <div id="quizBanner" class="quiz-banner" hidden><span id="quizHintText">Tap any hidden line to reveal it</span><button type="button" class="quiz-reveal-btn" id="quizRevealAllBtn">Reveal all</button></div>
        <div class="shloka-foot">
          <span id="shlokaHint" class="shloka-hint"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 16 3 12l4-4M3 12h18m-4 4 4-4-4-4"/></svg> <span>Tap word to seek · Swipe to change shloka</span></span>
          <div class="shloka-foot-right">
            <button type="button" class="shloka-act-btn" id="shlokaSaveBtn" aria-pressed="false" aria-label="Save shloka"></button>
            <button type="button" class="shloka-act-btn" id="shlokaNoteBtn" aria-pressed="false" aria-label="Personal note"></button>
            <button type="button" class="shloka-act-btn" id="shlokaShareBtn" aria-label="Share shloka"></button>
            <button type="button" class="meaning-pill" id="quizToggleBtn" aria-pressed="false">Quiz</button>
            <div class="study-seg" id="studySeg" role="group" aria-label="Study meaning and words">
              <button type="button" id="meaningToggleBtn" data-study="meaning" aria-expanded="false" aria-pressed="false" hidden><span>Meaning</span></button>
              <button type="button" id="wbwToggleBtn" data-study="words" aria-pressed="false" hidden><span>Words</span></button>
              <button type="button" id="studyBothBtn" data-study="both" aria-pressed="false" hidden><span>Both</span></button>
            </div>
          </div>
        </div>
        <div class="meaning-box" id="shlokaMeaningBox" hidden>
          <div class="meaning-meta"><span class="meaning-src" id="shlokaMeaningSrc"></span><div class="meaning-meta-right"><span class="meaning-note" id="shlokaMeaningNote"></span><div class="mlang-toggle" id="shlokaMeaningLang" role="group" aria-label="Meaning language"><button type="button" class="mlang-btn" data-mlang="te" aria-pressed="true">తెలుగు</button><button type="button" class="mlang-btn" data-mlang="en" aria-pressed="false">English</button></div></div></div>
          <div class="meaning-text" id="shlokaMeaningText"></div>
          <div class="wbw-section" id="shlokaWbwSection" hidden>
            <div class="wbw-head"><span class="wbw-title" id="shlokaWbwTitle">Pada-Artha</span></div>
            <div class="wbw-grid" id="shlokaWbwGrid"></div>
          </div>
        </div>
        <div class="note-box" id="shlokaNoteBox" hidden>
          <textarea class="note-input" id="shlokaNoteInput" placeholder="Write a personal reflection or memorization note…"></textarea>
          <div class="note-acts"><button type="button" class="note-save-btn" id="shlokaNoteSaveBtn">Save note</button></div>
        </div>
      </div>

      <canvas class="recitation-wave" id="waveCanvas" aria-label="Audio waveform"></canvas>
      <audio id="player" preload="metadata"></audio>
      <div class="custom-player" role="region" aria-label="Audio playback controls">
        <button type="button" class="play-hero" id="playHeroBtn" aria-label="Play"></button>
        <div class="seek-wrap">
          <div class="seek-bar" id="seekBar" role="slider" tabindex="0" aria-label="Seek within section" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div class="seek-fill" id="seekFill"></div>
            <div class="seek-thumb" id="seekThumb"></div>
          </div>
          <div class="seek-times"><span id="curTimeEl">0:00</span><span> / </span><span id="durTimeEl">0:06</span></div>
        </div>
        <button type="button" class="mute-btn" id="muteBtn" aria-label="Mute audio" aria-pressed="false"></button>
      </div>

      <div class="studio-rows" role="group" aria-label="Audio &amp; study controls">
        <div class="studio-row voice-strip" id="voiceStrip" role="group" aria-label="Reciter voice">
          <div class="row-main">
            <span class="deck-lbl" id="voiceLabel">Voice</span>
            <div class="voice-pills">
              <button type="button" class="voice-choice" data-voice="male" aria-pressed="true">Male</button>
              <button type="button" class="voice-choice" data-voice="female" aria-pressed="false">Female</button>
            </div>
            <small class="voice-note" id="voiceNote"></small>
          </div>
          <button type="button" class="sleep-btn" id="sleepBtn" aria-pressed="false" aria-label="Sleep timer"></button>
        </div>

        <div class="studio-row speed-strip" role="group" aria-label="Playback speed and chapter advance">
          <div class="row-main">
            <span class="deck-lbl" id="speedLabel">Speed</span>
            <div class="speed-pills">
              <button type="button" class="speed-choice" value="0.75" aria-label="0.75 times speed">0.75×</button>
              <button type="button" class="speed-choice" value="1" aria-label="1 times speed" aria-pressed="true">1×</button>
              <button type="button" class="speed-choice" value="1.25" aria-label="1.25 times speed">1.25×</button>
            </div>
          </div>
          <button type="button" class="autoch-btn" id="autoChBtn" aria-pressed="false">Auto-next Ch</button>
        </div>

        <div class="studio-row mem-strip" role="group" aria-label="Memorization repeater">
          <div class="row-main mem-left">
            <span class="deck-lbl" id="repeatLabel">Repeat</span>
            <div class="rep-pills">
              <button type="button" class="rep-choice" data-rep="3" aria-pressed="false">3×</button>
              <button type="button" class="rep-choice" data-rep="5" aria-pressed="false">5×</button>
              <button type="button" class="rep-choice" data-rep="10" aria-pressed="false">10×</button>
              <button type="button" class="rep-inc" id="repIncBtn" aria-pressed="false" aria-label="Increase repeat count">+</button>
            </div>
            <button type="button" class="rep-line-btn" id="repLineBtn" aria-pressed="false">Line loop</button>
            <span class="rep-badge" id="repBadge"></span>
          </div>
        </div>
      </div>

      <div class="controls">
        <button class="btn next" id="nextBtn" type="button">Continue to next verse</button>
        <button class="btn loop" id="loopBtn" type="button" aria-pressed="true"></button>
      </div>
      <div class="status" id="status" role="status" aria-live="polite">Focus loop repeats the selected section.</div>

      <div class="practice-wrap" aria-label="Chanting practice and verification">
        <div class="practice-head">
          <span class="pkicker" id="practiceKicker">Practice &amp; Verify (Offline)</span>
          <span class="phint" id="practiceHint">Compare rhythm, melody &amp; vocal shape</span>
        </div>
        <div class="practice-bar">
          <button type="button" class="btn rec" id="recBtn"></button>
          <label class="upload-label" for="audioFileInput"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg><span id="uploadLabelText">Upload audio</span><input id="audioFileInput" type="file" accept="audio/*" hidden></label>
        </div>
        <div class="live-meter" id="liveMeter">
          <div class="meter-track"><div class="meter-fill" id="meterFill"></div></div>
          <span class="meter-time" id="meterTime">0:00</span>
        </div>
        <div class="practice-msg" id="practiceMsg">Listen to the shloka, then record yourself reciting it to verify pacing, melody contour, and phonetic alignment.</div>
        <div class="verify-panel" id="verifyPanel">
          <div class="score-top"><div class="score-main"><div class="score-num" id="overallScore">--%</div><div><div class="score-verdict" id="scoreVerdict">Ready</div><div class="score-sub" id="tempoSummary"></div></div></div></div>
          <div class="sub-metrics">
            <div class="metric-pill"><span id="mCadenceLbl">Chandas &amp; Pacing</span><b id="rhythmScore">--%</b></div>
            <div class="metric-pill"><span id="mAcousticLbl">Syllable Clarity</span><b id="acousticScore">--%</b></div>
            <div class="metric-pill"><span id="mMelodyLbl">Swara &amp; Flow</span><b id="melodyScore">--%</b></div>
          </div>
          <canvas class="compare-canvas" id="compareCanvas" aria-label="Reference vs your chanting contour"></canvas>
          <div class="legend">
            <span id="legRef"><i style="background:#36473c"></i>Teacher energy</span>
            <span id="legUsr"><i style="background:#bf6b28"></i>Your aligned energy</span>
            <span id="legPitch"><i style="background:#733c4e"></i>Pitch contour diff</span>
          </div>
          <div class="pada-row" id="padaRow"></div>
          <ul class="tips-list" id="tipsList"></ul>
          <div class="compare-play">
            <button type="button" class="btn sm" id="playRefBtn"></button>
            <button type="button" class="btn sm" id="playMineBtn"></button>
            <button type="button" class="btn sm" id="playBothBtn"></button>
          </div>
        </div>
      </div>
    </div>
  </section>
</section>

<section>
  <div class="section-head">
    <div><h2 id="listHeading">Verse by verse</h2><p id="listSub">Tap a row or its Play / Pause button to listen or continue.</p></div>
    <div class="list-head-right"><span id="listYogaTag">${escapeHtml(info.brandSubEn)}</span></div>
  </div>
  <div class="reader-toolbar" id="readerToolbar" hidden>
    <div class="rt-row">
      <div class="rt-nav-group">
        <div class="rt-pick-wrap"><button type="button" class="rt-pick-btn" id="readerChBtn" aria-haspopup="menu" aria-expanded="false"></button><div class="rt-pick-menu" id="readerChMenu" role="menu" aria-label="Select chapter"></div></div>
      </div>
      <div class="rt-actions">
        <div class="rt-font-seg" role="group" aria-label="Text size">
          <button type="button" class="rt-btn" id="rtFontDownBtn" aria-label="Decrease text size">A−</button>
          <span class="rt-font-val" id="rtFontVal">100%</span>
          <button type="button" class="rt-btn" id="rtFontUpBtn" aria-label="Increase text size">A+</button>
        </div>
        <button type="button" class="rt-btn rt-print-btn" id="rtPrintBtn" aria-label="Save PDF or print"></button>
      </div>
    </div>
    <div class="rt-row rt-text-row">
      <div class="rt-group">
        <span class="rt-lbl" id="rtScriptLbl">Script</span>
        <div class="script-toggle reader-scripts" role="group" aria-label="Reading script">
          <button type="button" class="rscript-btn" data-script="te" aria-pressed="true">తెలుగు</button>
          <button type="button" class="rscript-btn" data-script="en" aria-pressed="false">English</button>
          <button type="button" class="rscript-btn" data-script="sa" aria-pressed="false">संस्कृतम्</button>
          <button type="button" class="rscript-btn" data-script="both" aria-pressed="false" id="rScriptBothBtn">Both</button>
        </div>
      </div>
      <div class="rt-group" id="rtMeanGroup">
        <span class="rt-lbl" id="rtMeanLbl">Study</span>
        <div class="study-seg" id="rtStudySeg" role="group" aria-label="Study detail">
          <button type="button" class="rt-study-btn" data-rstudy="meaning" aria-pressed="true"><span>Meaning</span></button>
          <button type="button" class="rt-study-btn" id="rtWbwBtn" data-rstudy="words" aria-pressed="false"><span>Words</span></button>
          <button type="button" class="rt-study-btn" data-rstudy="both" aria-pressed="false"><span>Both</span></button>
          <button type="button" class="rt-study-btn" data-rstudy="off" aria-pressed="false" id="rtMOffBtn"><span>Off</span></button>
        </div>
      </div>
      <div class="rt-group" id="rtLangGroup">
        <span class="rt-lbl" id="rtLangLbl">Lang</span>
        <div class="script-toggle" id="rtLangPill" role="group" aria-label="Study language">
          <button type="button" class="rmopt-btn" data-mopt="te" aria-pressed="true">తెలుగు</button>
          <button type="button" class="rmopt-btn" data-mopt="en" aria-pressed="false">English</button>
        </div>
      </div>
    </div>
  </div>
  <div class="verse-grid" id="list"></div>
  <nav class="book-ch-nav" id="bookChapterNav" aria-label="Chapter navigation">
    <a class="bnav-btn" id="bookPrevBtn" href="#" hidden></a>
    <button type="button" class="bnav-top" id="bookTopBtn"></button>
    <a class="bnav-btn primary" id="bookNextBtn" href="#"></a>
  </nav>
</section>

<footer class="footer"><span id="footerLeft">${escapeHtml(info.footerEn)}</span><span id="footerRight">LISTEN · CHANT · VERIFY · RETURN</span></footer>
</main>

<aside class="mini-bar" id="miniBar" aria-label="Mini audio controller">
  <div class="mini-prog" aria-hidden="true"><div class="mini-prog-fill" id="miniProgress"></div></div>
  <div class="mini-info" id="miniInfo">
    <img class="mini-thumb" id="miniThumb" src="${escapeHtml(info.art && info.art[0] ? info.art[0] : './icons/gita-medallion.png')}" alt=""${info.art && info.art.length ? '' : ' hidden'}>
    <div class="mini-copy">
      <div class="mini-title"><span id="miniTitle"></span><span class="mini-state" id="miniState"></span><span class="mini-expand-chip" id="miniExpandChip"></span></div>
      <div class="mini-line" id="miniLine"><div class="mini-track" id="miniTrack"></div></div>
    </div>
  </div>
  <div class="mini-actions">
    <button type="button" class="mini-btn" id="miniPrevBtn" title="Previous shloka" aria-label="Previous shloka"></button>
    <button type="button" class="mini-btn primary" id="miniPlayBtn" aria-label="Play or pause"></button>
    <button type="button" class="mini-btn" id="miniNextBtn" title="Next verse" aria-label="Next verse"></button>
    <button type="button" class="mini-btn" id="miniRestartBtn" title="Replay current verse from start" aria-label="Replay verse from start"></button>
    <button type="button" class="mini-btn" id="miniTopBtn" title="Jump back to top player" aria-label="Scroll to top player"></button>
  </div>
</aside>

<div class="imm-overlay" id="immOverlay" hidden aria-hidden="true" role="dialog" aria-modal="true" aria-label="Immersive art and verse view">
  <div class="imm-ambient" id="immAmbient"></div>
  <div class="imm-shell">
    <div class="imm-stage" id="immSwipeZone">
      <div class="imm-bg">
        <img class="imm-art show" id="immArtA" src="./icons/gita-medallion.png" alt="">
        <img class="imm-art" id="immArtB" src="" alt="">
      </div>
      <div class="imm-scrim" aria-hidden="true"></div>
      <div class="imm-top">
        <div class="imm-top-bar">
          <button type="button" class="imm-ico-btn" id="immCloseBtn" aria-label="Minimize art view"></button>
          <div class="imm-top-actions">
            <button type="button" class="imm-ico-btn sm" id="immSaveBtn" aria-pressed="false" aria-label="Save shloka"></button>
            <button type="button" class="imm-ico-btn sm" id="immShareBtn" aria-label="Share shloka"></button>
            <button type="button" class="imm-script-pill" id="immScriptBtn" aria-label="Switch script"></button>
          </div>
        </div>
        <div class="imm-top-ctx"><span class="imm-top-kicker" id="immTopKicker"></span><span class="imm-top-sub" id="immTopSub"></span></div>
      </div>
      <div class="imm-spacer"></div>
      <div class="imm-float-wrap" aria-live="polite">
        <div class="imm-float-speaker" id="immFloatSpeaker"></div>
        <div class="imm-float-line" id="immFloatLine"></div>
        <div class="imm-float-sa" id="immFloatSa" hidden></div>
      </div>
      <div class="imm-deck">
        <div class="imm-track-row">
          <img class="imm-thumb" id="immThumb" src="./icons/gita-medallion.png" alt="">
          <div class="imm-track-meta"><div class="imm-title" id="immTitle"></div><div class="imm-sub" id="immSub"></div></div>
          <button type="button" class="imm-voice-pill" id="immVoiceBtn" aria-label="Switch voice">Male</button>
          <button type="button" class="imm-speed-pill" id="immSpeedBtn" aria-label="Playback speed">1×</button>
        </div>
        <div class="imm-seek-wrap">
          <div class="imm-seek" id="immSeekBar" role="slider" tabindex="0" aria-label="Seek within section" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="imm-seek-fill" id="immSeekFill"></div><div class="imm-seek-thumb" id="immSeekThumb"></div></div>
          <div class="imm-times"><span id="immCurTime">0:00</span><span id="immDurTime">0:06</span></div>
        </div>
        <div class="imm-transport">
          <button type="button" class="imm-ctl-sm" id="immLoopBtn" aria-pressed="true" aria-label="Focus loop"></button>
          <button type="button" class="imm-ctl-step" id="immPrevBtn" aria-label="Previous shloka"></button>
          <button type="button" class="imm-ctl-play" id="immPlayBtn" aria-label="Play or pause"></button>
          <button type="button" class="imm-ctl-step" id="immNextBtn" aria-label="Next shloka"></button>
          <button type="button" class="imm-ctl-sm" id="immListToggleBtn" aria-label="Toggle lyrics preview"></button>
        </div>
      </div>
    </div>
    <div class="imm-lyrics-card" id="immLyricsCard">
      <div class="imm-lyrics-head">
        <div class="imm-tab-bar" id="immTabBar" role="tablist">
          <button type="button" class="imm-tab" id="immTabShloka" role="tab" aria-selected="true">Shloka</button>
          <button type="button" class="imm-tab" id="immTabMeaning" role="tab" aria-selected="false" hidden>Meaning</button>
          <button type="button" class="imm-tab" id="immTabChapter" role="tab" aria-selected="false" aria-label="All chapter shlokas">All</button>
        </div>
        <span class="imm-lyrics-title-fallback" id="immLyricsLabel" hidden>Lyrics preview</span>
        <button type="button" class="imm-lyrics-expbtn" id="immLyricsToggle" aria-expanded="false" aria-label="Expand or collapse lyrics">
          <span class="imm-lyrics-badge"><span id="immLyricsStep"></span><span class="imm-lyrics-chev" id="immLyricsChev"></span></span>
        </button>
      </div>
      <div class="imm-lyrics-body" id="immLyricsBody">
        <div class="imm-pane" id="immLyricsPane"><div class="imm-full-shloka" id="immFullShloka"></div><div class="imm-full-sa" id="immFullSa" hidden></div><div class="imm-hint-bar" id="immHintBar"></div></div>
        <div class="imm-pane" id="immMeaningPane" hidden>
          <div class="imm-meaning-meta"><span class="imm-meaning-src" id="immMeaningSrc"></span><div class="meaning-meta-right"><span class="imm-meaning-note" id="immMeaningNote"></span><div class="mlang-toggle" id="immMeaningLang" role="group" aria-label="Meaning language"><button type="button" class="mlang-btn" data-mlang="te" aria-pressed="true">తెలుగు</button><button type="button" class="mlang-btn" data-mlang="en" aria-pressed="false">English</button></div></div></div>
          <div class="imm-meaning-text" id="immMeaningText"></div>
          <div class="imm-wbw-section" id="immWbwSection" hidden>
            <div class="imm-wbw-head"><span class="imm-wbw-title" id="immWbwTitle">Pada-Artha · Word meanings</span></div>
            <div class="wbw-grid" id="immWbwGrid"></div>
          </div>
        </div>
        <div class="imm-pane" id="immChapterPane" hidden>
          <div class="imm-ch-head"><span class="imm-ch-sub" id="immChSub"></span><button type="button" class="imm-ch-mean-btn" id="immChMeanBtn" aria-pressed="false" hidden>Meanings</button></div>
          <div class="imm-ch-list" id="immChList"></div>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="toast" id="toast" role="status"></div>
<script id="gita-chapter-data" type="application/json">${safeScriptJson(chData)}</script>
<script defer src="./assets/chapter.js"></script>
</body></html>
`;
}

function computeCacheVersion() {
  const h = crypto.createHash('sha1');
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const fp = path.join(dir, name);
      if (fs.statSync(fp).isDirectory()) walk(fp);
      else h.update(fs.readFileSync(fp));
    }
  };
  walk(path.join(ROOT, 'src'));
  h.update(fs.readFileSync(path.join(ROOT, 'scripts', 'build-site.mjs')));
  h.update(fs.readFileSync(path.join(ROOT, 'data', 'book.json')));
  const swNorm = fs
    .readFileSync(path.join(ROOT, 'sw.js'), 'utf8')
    .replace(/^\/\/ build: [^\r\n]*\r?\n/, '')
    .replace(/^const CACHE_NAME = '[^']*';/m, '');
  h.update(swNorm);
  return `gita-pwa-${h.digest('hex').slice(0, 8)}`;
}

async function runBuild() {
  const cacheVersion = computeCacheVersion();

  // 1. Bundle TS -> classic IIFE JS (works over BOTH HTTPS and file://!)
  await esbuild({
    entryPoints: {
      home: path.join(ROOT, 'src', 'pages', 'home.ts'),
      chapter: path.join(ROOT, 'src', 'pages', 'chapter.ts'),
      reader: path.join(ROOT, 'src', 'pages', 'reader.ts'),
    },
    outdir: ASSETS_DIR,
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    platform: 'browser',
    charset: 'utf8',
    define: {
      __GITA_CACHE_NAME__: JSON.stringify(cacheVersion),
    },
  });

  // 2. Bundle CSS
  await esbuild({
    entryPoints: {
      home: path.join(ROOT, 'src', 'styles', 'bundle-home.css'),
      chapter: path.join(ROOT, 'src', 'styles', 'bundle-chapter.css'),
      reader: path.join(ROOT, 'src', 'styles', 'bundle-reader.css'),
    },
    outdir: ASSETS_DIR,
    bundle: true,
    minify: true,
    charset: 'utf8',
  });

  // 3. Emit shared assets/book-data.js & assets/words-data.js
  const book = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'book.json'), 'utf8'));
  const wordsMap = {};
  for (const slug of SLUGS_ORDER) {
    wordsMap[slug] = JSON.parse(fs.readFileSync(path.join(WORDS_DIR, `${slug}.json`), 'utf8'));
  }
  fs.writeFileSync(
    path.join(ASSETS_DIR, 'book-data.js'),
    `window.__GITA_BOOK__=${safeScriptJson(book)};`,
    'utf8',
  );
  fs.writeFileSync(
    path.join(ASSETS_DIR, 'words-data.js'),
    `window.__GITA_WORDS__=${safeScriptJson(wordsMap)};`,
    'utf8',
  );

  // 4. Write compact Home + Reader HTMLs
  fs.writeFileSync(path.join(ROOT, 'index.html'), buildHomeHtml(), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'reader.html'), buildReaderHtml(), 'utf8');

  // 5. Write all 20 compact Chapter HTMLs with inline #gita-chapter-data (text + word glosses + waveInk, NO audio base64!)
  for (const slug of SLUGS_ORDER) {
    const chJson = JSON.parse(fs.readFileSync(path.join(CHAPTERS_DIR, `${slug}.json`), 'utf8'));
    chJson.words = wordsMap[slug];
    const html = buildChapterHtml(chJson);
    fs.writeFileSync(path.join(ROOT, chJson.file), html, 'utf8');
  }

  // 6. Stamp content build hash & dynamic CACHE_NAME in sw.js so deploys cleanly evict stale HTMLs
  const swPath = path.join(ROOT, 'sw.js');
  const hash = crypto.createHash('sha1');
  for (const rel of ['index.html', 'reader.html', 'assets/home.js', 'assets/chapter.js', 'assets/reader.js', 'assets/home.css', 'assets/chapter.css', 'assets/reader.css']) {
    hash.update(fs.readFileSync(path.join(ROOT, rel)));
  }
  const buildId = hash.digest('hex').slice(0, 10);
  let swText = fs
    .readFileSync(swPath, 'utf8')
    .replace(/^\/\/ build: [^\r\n]*\r?\n/, '')
    .replace(/^const CACHE_NAME = '[^']*';/m, `const CACHE_NAME = '${cacheVersion}';`);
  swText = `// build: ${buildId}\n${swText}`;
  fs.writeFileSync(swPath, swText, 'utf8');

  console.log(`BUILD_OK assets + 22 HTMLs written cleanly (${cacheVersion}, sw build ${buildId}).`);
}

runBuild().catch((err) => {
  console.error(err);
  process.exit(1);
});
