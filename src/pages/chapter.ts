import { ALL_CHAPTERS, MODES, getAudioUrlForVoice, hasVoiceVariant } from '../lib/chapters-meta';
import { ICONS } from '../lib/icons';
import { renderWbwChips } from '../lib/pada-artha';
import { initPracticeStudio, type PracticeController } from '../lib/practice-studio';
import { setupServiceWorkerAutoUpdate } from '../lib/sw-register';
import {
  getAutoNextChapter,
  getBookmarks,
  getRepeatCount,
  getRepeatUnit,
  getSavedImmChMeanings,
  getSavedReadMeanings,
  getSavedReadScale,
  getSavedShowMeaning,
  getSavedShowWbw,
  getSavedTheme,
  getSavedUiMode,
  getSavedVoice,
  saveLastPos as persistLastPos,
  setAutoNextChapter,
  setRepeatCount,
  setRepeatUnit,
  setSavedImmChMeanings,
  setSavedReadMeanings,
  setSavedReadScale,
  setSavedShowMeaning,
  setSavedShowWbw,
  setSavedTheme,
  setSavedUiMode,
  setSavedVoice,
  upsertBookmarkWithNote,
  writeBookmarks,
} from '../lib/storage';
import type {
  BookmarkEntry,
  ChapterData,
  DisplayScript,
  MeaningLang,
  RepeatCount,
  RepeatUnit,
  Section,
  UiLang,
  UiMode,
  VoiceGender,
} from '../lib/types';
import {
  computeWordTimings,
  decodeWaveInk,
  groupSectionLines,
  resolveActiveScriptKey,
  type TimedWord,
} from '../lib/word-align';

declare global {
  interface Window {
    applyUIMode?: (mode: UiMode, persist?: boolean) => void;
    select?: (idx: number) => void;
    player?: HTMLAudioElement;
    updateMiniBarVisibility?: () => void;
    onPracticeSectionChange?: (idx: number) => void;
  }
}

interface VerseRowRef {
  row: HTMLDivElement;
  mainBtn: HTMLButtonElement;
  playBtn: HTMLButtonElement;
  numEl: HTMLElement;
  numLabel: string;
  vtitleEl: HTMLElement;
  vsubEl: HTMLElement;
  vtimeEl: HTMLElement;
  vreadBody: HTMLDivElement;
}

const I18N_BASE = {
  en: {
    brandTitle: 'BHAGAVAD GITA',
    backLink: 'Chapter Library',
    backLinkShort: 'Library',
    langMenuHead: 'Language & Shloka Default',
    modeEnTeTitle: 'English + తెలుగు (Default)',
    modeEnTeSub: 'English menus · Telugu shlokas',
    modeTeTeTitle: 'తెలుగు (Pure Telugu)',
    modeTeTeSub: 'తెలుగు మెనూ · తెలుగు శ్లోకాలు',
    modeEnEnTitle: 'English (IAST)',
    modeEnEnSub: 'English menus · English IAST shlokas',
    bothBtn: 'Both',
    shlokaHintHtml: ICONS.swipe + ' <span>Tap word to seek · Swipe to change shloka</span>',
    speedLabel: 'Speed',
    voiceLabel: 'Voice',
    voiceMale: 'Male',
    voiceFemale: 'Female',
    voiceOnlineNote: 'Streams online',
    voiceOnlineTip: 'Female audio streams on demand to save device storage',
    voiceCompanionNote: 'Female only',
    voiceMaleUnavailable: 'Male voice is not available for Dhyana Shlokas / Gita Mahatmyam',
    voiceToastMale: 'Voice: Male',
    voiceToastFemale: 'Voice: Female',
    voicePrefSavedMale: 'Voice preference: Male (applies to Ch 1–18)',
    voicePrefSavedFemale: 'Voice preference: Female (applies to Ch 1–18)',
    statusFemaleOffline: 'This voice is not saved offline yet. Open Chapter Library while online and tap Save all 20 offline.',
    repeatLabel: 'Repeat',
    lineLoopLabel: 'Line loop',
    autoChLabel: 'Auto-next Ch',
    nextVerse: 'Continue to next verse ',
    nextVerseShort: 'Next verse ',
    loopOnHtml: ICONS.loop + ' <span>Focus loop: On</span>',
    loopOffHtml: ICONS.loop + ' <span>Focus loop: Off</span>',
    statusPreparing: 'Preparing the selected section…',
    statusFocus: 'Focus loop repeats the selected section.',
    statusCont: 'Plays straight through and loops the current chapter.',
    statusContNext: 'Playing continuously — advances to next chapter at end.',
    statusPressPlay: 'Press play to begin.',
    statusErrLoad: 'Could not load this section. Select it again to retry.',
    statusErrResume: 'Could not resume this section.',
    wordTitle: 'Click to jump to this word',
    prevShlokaTitle: 'Previous shloka',
    nextShlokaTitle: 'Next shloka',
    practiceKicker: 'Practice & Verify (Offline)',
    practiceHint: 'Compare meter, syllable clarity & flow',
    recIdle: ICONS.mic + ' <span>Record my chant</span>',
    recStop: ICONS.stopSq + ' <span>Stop &amp; Verify</span>',
    uploadLabel: 'Upload audio',
    practiceReady:
      'Listen to the shloka, then record yourself reciting it to verify Chandas pacing, syllable clarity, and steady tone.',
    mCadence: 'Chandas & Pacing',
    mAcoustic: 'Syllable Clarity',
    mMelody: 'Swara & Flow',
    legRef: 'Teacher energy',
    legUsr: 'Your aligned energy',
    legPitch: 'Pitch contour diff',
    playRefHtml: ICONS.volOn + ' <span>Teacher</span>',
    playMineHtml: ICONS.playSm + ' <span>My recording</span>',
    playBothHtml: ICONS.compare + ' <span>Teacher → Mine</span>',
    listHeading: 'Verse by verse',
    listSub: 'Tap a row or its Play / Pause button to listen or continue.',
    listHeadingRead: 'Sacred Book Edition',
    listSubRead: 'Full shlokas line by line with meanings.',
    modeListenBtn: 'Listen & Practice',
    modeArtBtn: 'Art Card',
    modeReadBtn: 'Read Book',
    rtScriptLbl: 'Script',
    rtMeanLbl: 'Study',
    rtLangLbl: 'Lang',
    rtMOffBtn: 'Off',
    meanPrefixTe: 'తాత్పర్యం:',
    meanPrefixEn: 'Meaning:',
    printPdf: 'PDF / Print',
    bookTopLabel: 'Top',
    bookLibraryLabel: 'Chapter Library',
    navHome: 'Home Library',
    navFullBook: 'Complete Sacred Book',
    footerRight: 'LISTEN · CHANT · VERIFY · RETURN',
    miniPlayHtml: ICONS.playSm + ' <span>Play</span>',
    miniPauseHtml: ICONS.pauseSm + ' <span>Pause</span>',
    miniContinueHtml: ICONS.playSm + ' <span>Continue</span>',
    miniNextHtml: ICONS.chevR,
    miniTopHtml: ICONS.up + ' <span>Top</span>',
    statePlaying: 'Playing',
    statePaused: 'Paused',
    actPlay: 'Play',
    actPause: 'Pause',
    actContinue: 'Continue',
    toastSaved: (lbl: string) => `Saved default: ${lbl}`,
    artViewHint: 'Art view',
    miniExpandText: 'Art view',
    immLyricsLabel: 'Lyrics preview',
    immHint: 'Tap any word to seek · Swipe left or right to change shloka',
    meaningPill: 'Meaning',
    wbwPill: 'Words',
    wbwTitle: 'Pada-Artha · Word meanings (tap to jump)',
    wbwTitleRead: 'Pada-Artha · Word meanings',
    quizBtn: 'Recite quiz',
    quizHint: 'Tap any hidden line to reveal it',
    quizRevealAll: 'Reveal all',
    quizHideAll: 'Hide all',
    noteBtn: 'Personal note',
    notePlaceholder: 'Write a personal reflection or memorization note…',
    noteSave: 'Save note',
    noteSaved: 'Personal note saved',
    meaningSrcTe: 'Sarala Telugu Meaning',
    meaningSrcEn: 'English Meaning',
    immTabShloka: 'Shloka',
    immTabMeaning: 'Meaning',
    immTabAll: 'All',
    immTabAllLabel: 'All Chapter Shlokas',
    immChMeanBtn: 'Meanings',
    themeDark: 'Switch to candlelight dark theme',
    themeLight: 'Switch to warm light theme',
    saveLabel: 'Save shloka',
    shareLabel: 'Share shloka',
    savedTip: 'Saved to bookmarks',
    removedTip: 'Removed from bookmarks',
    copiedTip: 'Verse copied',
    sleepOff: 'Sleep: Off',
    sleepMins: (m: number) => `Sleep: ${m}m`,
    sleepDone: 'Sleep timer finished — paused',
    sleepTitle: 'Sleep timer (bedtime auto-pause): Off → 10m → 15m → 30m',
    autoNextOnTip: 'Auto-continue to next chapter enabled',
    autoNextOffTip: 'Loops current chapter continuously',
    autoNextNeedFocusOff: 'Turn Focus loop: Off first to use Auto-next Ch',
    repNeedLineLoop: 'Turn Line loop On first to pick per-line repeats',
  },
  te: {
    brandTitle: 'భగవద్గీత',
    backLink: 'అధ్యాయాల జాబితా',
    backLinkShort: 'జాబితా',
    langMenuHead: 'భాష & డిఫాల్ట్ శ్లోక లిపి',
    modeEnTeTitle: 'English + తెలుగు',
    modeEnTeSub: 'ఇంగ్లీష్ మెనూ · తెలుగు శ్లోకాలు',
    modeTeTeTitle: 'తెలుగు (పూర్తి తెలుగు)',
    modeTeTeSub: 'తెలుగు మెనూ · తెలుగు శ్లోకాలు',
    modeEnEnTitle: 'English (IAST)',
    modeEnEnSub: 'ఇంగ్లీష్ మెనూ · రోమన్ IAST శ్లోకాలు',
    bothBtn: 'రెండూ',
    shlokaHintHtml: ICONS.swipe + ' <span>పదంపై నొక్కితే అక్కడకు వెళ్తుంది · స్వైప్ చేసి శ్లోకం మార్చండి</span>',
    speedLabel: 'వేగం',
    voiceLabel: 'స్వరం',
    voiceMale: 'పురుష',
    voiceFemale: 'స్త్రీ',
    voiceOnlineNote: 'ఆన్‌లైన్',
    voiceOnlineTip: 'ఫోన్ స్టోరేజ్ ఆదా కోసం స్త్రీ స్వరం ఆన్‌లైన్‌లో వస్తుంది',
    voiceCompanionNote: 'స్త్రీ స్వరం మాత్రమే',
    voiceMaleUnavailable: 'ధ్యాన శ్లోకాలు / గీతా మాహాత్మ్యానికి పురుష స్వరం అందుబాటులో లేదు',
    voiceToastMale: 'స్వరం: పురుష స్వరం',
    voiceToastFemale: 'స్వరం: స్త్రీ స్వరం',
    voicePrefSavedMale: 'పురుష స్వరం సేవ్ అయింది (అధ్యాయాలు 1–18)',
    voicePrefSavedFemale: 'స్త్రీ స్వరం సేవ్ అయింది (అధ్యాయాలు 1–18)',
    statusFemaleOffline: 'ఈ స్వరం ఇంకా ఆఫ్‌లైన్ సేవ్ కాలేదు. ఆన్‌లైన్‌లో గ్రంథాలయం పేజీ తెరిచి అన్నీ ఆఫ్‌లైన్ సేవ్ చేయండి నొక్కండి.',
    repeatLabel: 'పునరావృత్తి',
    lineLoopLabel: 'పాద లూప్',
    autoChLabel: 'తరువాతి అధ్యా.',
    nextVerse: 'తరువాతి శ్లోకానికి వెళ్ళండి ',
    nextVerseShort: 'తరువాతి శ్లోకం ',
    loopOnHtml: ICONS.loop + ' <span>ఫోకస్ లూప్: ఆన్</span>',
    loopOffHtml: ICONS.loop + ' <span>ఫోకస్ లూప్: ఆఫ్</span>',
    statusPreparing: 'శ్లోకం సిద్ధమవుతోంది…',
    statusFocus: 'ఎంచుకున్న శ్లోకం మాత్రమే పునరావృతమవుతుంది.',
    statusCont: 'అధ్యాయం వరుసగా కొనసాగి తిరిగి ప్రారంభం నుండి పునరావృతమవుతుంది.',
    statusContNext: 'అధ్యాయం వరుసగా కొనసాగి చివర తరువాతి అధ్యాయానికి వెళ్తుంది.',
    statusPressPlay: 'వినడానికి ప్లే నొక్కండి.',
    statusErrLoad: 'లోడ్ కాలేదు — దయచేసి మళ్ళీ నొక్కండి.',
    statusErrResume: 'కొనసాగించలేకపోయాము.',
    wordTitle: 'ఈ పదానికి నేరుగా వెళ్ళండి',
    prevShlokaTitle: 'ముందు శ్లోకం',
    nextShlokaTitle: 'తరువాతి శ్లోకం',
    practiceKicker: 'సాధన & పరిశీలన (ఆఫ్‌లైన్)',
    practiceHint: 'ఛందస్సు, అక్షర స్పష్టత & స్వర ప్రవాహం',
    recIdle: ICONS.mic + ' <span>నా పఠనం రికార్డ్ చేయి</span>',
    recStop: ICONS.stopSq + ' <span>ఆపి సరిచూడు</span>',
    uploadLabel: 'ఆడియో ఫైల్',
    practiceReady: 'ముందుగా శ్లోకాన్ని విని, తరువాత మీరు పఠించి రికార్డ్ చేసి ఛందస్సు & అక్షర స్పష్టతను సరిచూసుకోండి.',
    mCadence: 'ఛందస్సు & గతి',
    mAcoustic: 'అక్షర స్పష్టత',
    mMelody: 'స్వర ప్రవాహం',
    legRef: 'గురువు ధ్వని',
    legUsr: 'మీ సరిపోలిన ధ్వని',
    legPitch: 'స్వర భేదం',
    playRefHtml: ICONS.volOn + ' <span>గురువు</span>',
    playMineHtml: ICONS.playSm + ' <span>నా పఠనం</span>',
    playBothHtml: ICONS.compare + ' <span>గురువు → నా పఠనం</span>',
    listHeading: 'శ్లోకం వారీగా',
    listSub: 'వినడానికి లేదా కొనసాగించడానికి శ్లోకం పై నొక్కండి.',
    listHeadingRead: 'సంపూర్ణ పుస్తక పఠనం',
    listSubRead: 'ప్రతి శ్లోకం వరుసగా తాత్పర్యంతో పఠించండి.',
    modeListenBtn: 'శ్రవణం & సాధన',
    modeArtBtn: 'దృశ్య కార్డ్',
    modeReadBtn: 'పుస్తక పఠనం',
    rtScriptLbl: 'లిపి',
    rtMeanLbl: 'అధ్యయనం',
    rtLangLbl: 'భాష',
    rtMOffBtn: 'వద్దు',
    meanPrefixTe: 'తాత్పర్యం:',
    meanPrefixEn: 'Meaning:',
    printPdf: 'PDF / ప్రింట్',
    bookTopLabel: 'పైకి',
    bookLibraryLabel: 'అధ్యాయాల జాబితా',
    navHome: 'హోమ్ లైబ్రరీ',
    navFullBook: 'సంపూర్ణ పుస్తక పఠనం',
    footerRight: 'వినండి · పఠించండి · సాధన చేయండి',
    miniPlayHtml: ICONS.playSm + ' <span>వినండి</span>',
    miniPauseHtml: ICONS.pauseSm + ' <span>ఆపు</span>',
    miniContinueHtml: ICONS.playSm + ' <span>కొనసాగించు</span>',
    miniNextHtml: ICONS.chevR,
    miniTopHtml: ICONS.up + ' <span>పైకి</span>',
    statePlaying: 'వినిపిస్తోంది',
    statePaused: 'ఆగింది',
    actPlay: 'వినండి',
    actPause: 'ఆపు',
    actContinue: 'కొనసాగించు',
    toastSaved: (lbl: string) => `డిఫాల్ట్ సేవ్ అయింది: ${lbl}`,
    artViewHint: 'దృశ్య రూపం',
    miniExpandText: 'దృశ్య రూపం',
    immLyricsLabel: 'పూర్తి శ్లోకం & పదాలు',
    immHint: 'పదంపై నొక్కి వినండి · శ్లోకం మారడానికి స్వైప్ చేయండి',
    meaningPill: 'తాత్పర్యం',
    wbwPill: 'పదార్థాలు',
    wbwTitle: 'పదార్థాలు · Word-by-word',
    wbwTitleRead: 'పదార్థాలు · Word meanings',
    quizBtn: 'మనన పరీక్ష',
    quizHint: 'చూడటానికి దాచిన పంక్తిపై నొక్కండి',
    quizRevealAll: 'అన్నీ చూపు',
    quizHideAll: 'మళ్ళీ దాచు',
    noteBtn: 'నోట్',
    notePlaceholder: 'మీ వ్యక్తిగత వ్యాఖ్య లేదా గుర్తుంచుకోవలసిన అంశం వ్రాయండి…',
    noteSave: 'నోట్ సేవ్',
    noteSaved: 'మీ నోట్ సేవ్ అయింది',
    meaningSrcTe: 'సరళ తెలుగు తాత్పర్యం',
    meaningSrcEn: 'ఇంగ్లీష్ తాత్పర్యం',
    immTabShloka: 'శ్లోకం',
    immTabMeaning: 'తాత్పర్యం',
    immTabAll: 'అన్నీ',
    immTabAllLabel: 'అధ్యాయంలోని అన్ని శ్లోకాలు',
    immChMeanBtn: 'తాత్పర్యాలు',
    themeDark: 'రాత్రి మోడ్‌కు మార్చండి',
    themeLight: 'వెలుగు మోడ్‌కు మార్చండి',
    saveLabel: 'శ్లోకం సేవ్ చేయి',
    shareLabel: 'శ్లోకం షేర్ చేయి',
    savedTip: 'బుక్‌మార్క్‌లో సేవ్ అయింది',
    removedTip: 'బుక్‌మార్క్ తొలగించబడింది',
    copiedTip: 'శ్లోకం కాపీ అయింది',
    sleepOff: 'టైమర్: ఆఫ్',
    sleepMins: (m: number) => `టైమర్: ${m}ని`,
    sleepDone: 'టైమర్ ముగిసింది — ఆగింది',
    sleepTitle: 'స్లీప్ టైమర్ (రాత్రి వినేటప్పుడు ఆటో-పాజ్): ఆఫ్ → 10 ని → 15 ని → 30 ని',
    autoNextOnTip: 'తరువాతి అధ్యాయం స్వయంచాలకంగా కొనసాగుతుంది',
    autoNextOffTip: 'ప్రస్తుత అధ్యాయం తిరిగి ప్రారంభం నుండి పునరావృతమవుతుంది',
    autoNextNeedFocusOff: 'తరువాతి అధ్యాయం కోసం ముందు ఫోకస్ లూప్ ఆఫ్ చేయండి',
    repNeedLineLoop: 'పాద పునరావృత్తి కోసం ముందు పాద లూప్ ఆన్ చేయండి',
  },
};

function readChapterPayload(): ChapterData {
  const el = document.getElementById('gita-chapter-data');
  if (!el || !el.textContent) throw new Error('Missing #gita-chapter-data');
  return JSON.parse(el.textContent) as ChapterData;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

function formatMeaningNote(raw: string, lang: MeaningLang): string {
  if (!raw || lang !== 'en') return raw || '';
  return raw
    .replace('శ్రీ భగవానువాచ', 'Sri Bhagavan said')
    .replace('అర్జున ఉవాచ', 'Arjuna said')
    .replace('సంజయ ఉవాచ', 'Sanjaya said')
    .replace('ధృతరాష్ట్ర ఉవాచ', 'Dhritarashtra said')
    .replace('ధరోవాచ', 'Mother Earth')
    .replace('శ్రీవిష్ణురువాచ', 'Lord Vishnu')
    .replace('సూత ఉవాచ', 'Suta said')
    .replace('అధ్యాయ ప్రారంభం', 'Chapter Introduction')
    .replace('అధ్యాయ ముగింపు', 'Chapter Closing')
    .replace('ధ్యాన ప్రారంభం', 'Opening Invocation')
    .replace('మాహాత్మ్య ప్రారంభం', 'Opening Introduction')
    .replace('మాహాత్మ్య ముగింపు', 'Closing Verse')
    .replace('జ్ఞాన లక్షణాలు', 'Virtues of Wisdom')
    .replace('చరమ శ్లోకం', 'Supreme Verse')
    .replace(/^శ్లోకాలు\s+/, 'Verses ');
}

function makeClip(buffer: AudioBuffer, startSec: number, endSec: number): string {
  const rate = buffer.sampleRate;
  const first = Math.max(0, Math.round(startSec * rate));
  const last = Math.min(buffer.length, Math.max(first + Math.round(rate * 0.2), Math.round(endSec * rate)));
  const frames = last - first;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
  const stride = channels.length * 2;
  const bytes = new ArrayBuffer(44 + frames * stride);
  const view = new DataView(bytes);
  const fadeIn = Math.min(Math.round(rate * 0.010), Math.floor(frames * 0.15));
  const fadeOut = Math.min(Math.round(rate * 0.014), Math.floor(frames * 0.15));
  const tag = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  tag(0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * stride, true);
  view.setUint16(32, stride, true);
  view.setUint16(34, 16, true);
  tag(36, 'data');
  view.setUint32(40, frames * stride, true);
  let off = 44;
  for (let frame = first; frame < last; frame++) {
    const rel = frame - first;
    let gain = 1;
    if (fadeIn > 0 && rel < fadeIn) gain = rel / fadeIn;
    else if (fadeOut > 0 && frames - 1 - rel < fadeOut) gain = (frames - 1 - rel) / fadeOut;
    for (const ch of channels) {
      const sample = Math.max(-1, Math.min(1, ch[frame] * gain));
      view.setInt16(off, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
      off += 2;
    }
  }
  return URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
}

export function initChapterPage(): void {
  let chapter = readChapterPayload();
  let sections = chapter.sections;
  let CHAPTER_INFO = chapter.info;
  let waveLevels = decodeWaveInk(chapter.waveInk);
  let voice: VoiceGender = getSavedVoice();
  let chapterURL = getAudioUrlForVoice(chapter.slug, chapter.audio, voice);

  const player = document.getElementById('player') as HTMLAudioElement;
  window.player = player;
  const list = document.getElementById('list')!;
  const nextBtn = document.getElementById('nextBtn') as HTMLButtonElement;
  const loopBtn = document.getElementById('loopBtn') as HTMLButtonElement;
  const statusEl = document.getElementById('status')!;
  const shlokaBox = document.getElementById('shlokaBox')!;
  const shlokaSpeakerEl = document.getElementById('shlokaSpeaker')!;
  const shlokaLinesEl = document.getElementById('shlokaLines')!;
  const shlokaSaSubEl = document.getElementById('shlokaSaSub')!;
  const scriptBtns = [...document.querySelectorAll<HTMLButtonElement>('.script-btn')];
  const soundCard = document.getElementById('soundCard')!;
  const miniBar = document.getElementById('miniBar')!;
  const miniTitle = document.getElementById('miniTitle')!;
  const miniState = document.getElementById('miniState')!;
  const miniLine = document.getElementById('miniLine')!;
  const miniTrack = document.getElementById('miniTrack')!;
  const miniPlayBtn = document.getElementById('miniPlayBtn') as HTMLButtonElement;
  const miniRestartBtn = document.getElementById('miniRestartBtn') as HTMLButtonElement;
  const miniPrevBtn = document.getElementById('miniPrevBtn') as HTMLButtonElement;
  const miniNextBtn = document.getElementById('miniNextBtn') as HTMLButtonElement;
  const miniTopBtn = document.getElementById('miniTopBtn') as HTMLButtonElement;
  const prevShlokaBtn = document.getElementById('prevShlokaBtn') as HTMLButtonElement;
  const nextShlokaBtn = document.getElementById('nextShlokaBtn') as HTMLButtonElement;
  const langBtn = document.getElementById('langBtn') as HTMLButtonElement;
  const langMenu = document.getElementById('langMenu')!;
  const langBtnLabel = document.getElementById('langBtnLabel')!;
  const langOpts = [...document.querySelectorAll<HTMLElement>('.lang-opt')];
  const toastEl = document.getElementById('toast')!;
  const playHeroBtn = document.getElementById('playHeroBtn') as HTMLButtonElement;
  const seekBar = document.getElementById('seekBar')!;
  const seekFill = document.getElementById('seekFill') as HTMLElement;
  const seekThumb = document.getElementById('seekThumb') as HTMLElement;
  const curTimeEl = document.getElementById('curTimeEl')!;
  const durTimeEl = document.getElementById('durTimeEl')!;
  const muteBtn = document.getElementById('muteBtn') as HTMLButtonElement;
  const waveCanvasEl = document.getElementById('waveCanvas') as HTMLCanvasElement;
  const miniProgressEl = document.getElementById('miniProgress') as HTMLElement;
  const miniInfoEl = document.getElementById('miniInfo')!;
  const miniExpandChip = document.getElementById('miniExpandChip');
  const miniThumb = document.getElementById('miniThumb') as HTMLImageElement | null;
  const pageArtBg = document.getElementById('pageArtBg');
  const pageArtImg = document.getElementById('pageArtImg') as HTMLImageElement | null;
  const immOverlay = document.getElementById('immOverlay')!;
  const immAmbient = document.getElementById('immAmbient')!;
  const immArtA = document.getElementById('immArtA') as HTMLImageElement;
  const immArtB = document.getElementById('immArtB') as HTMLImageElement;
  const immCloseBtn = document.getElementById('immCloseBtn') as HTMLButtonElement;
  const immTopKicker = document.getElementById('immTopKicker')!;
  const immTopSub = document.getElementById('immTopSub')!;
  const immScriptBtn = document.getElementById('immScriptBtn') as HTMLButtonElement;
  const immSwipeZone = document.getElementById('immSwipeZone')!;
  const immFloatSpeaker = document.getElementById('immFloatSpeaker')!;
  const immFloatLine = document.getElementById('immFloatLine')!;
  const immFloatSa = document.getElementById('immFloatSa')!;
  const immThumb = document.getElementById('immThumb') as HTMLImageElement;
  const immTitle = document.getElementById('immTitle')!;
  const immSub = document.getElementById('immSub')!;
  const immVoiceBtn = document.getElementById('immVoiceBtn') as HTMLButtonElement | null;
  const immSpeedBtn = document.getElementById('immSpeedBtn') as HTMLButtonElement;
  const voiceBtns = [...document.querySelectorAll<HTMLButtonElement>('.voice-choice')];
  const voiceLabelEl = document.getElementById('voiceLabel');
  const voiceNoteEl = document.getElementById('voiceNote');
  const immSeekBar = document.getElementById('immSeekBar')!;
  const immSeekFill = document.getElementById('immSeekFill') as HTMLElement;
  const immSeekThumb = document.getElementById('immSeekThumb') as HTMLElement;
  const immCurTime = document.getElementById('immCurTime')!;
  const immDurTime = document.getElementById('immDurTime')!;
  const immLoopBtn = document.getElementById('immLoopBtn') as HTMLButtonElement;
  const immPrevBtn = document.getElementById('immPrevBtn') as HTMLButtonElement;
  const immPlayBtn = document.getElementById('immPlayBtn') as HTMLButtonElement;
  const immNextBtn = document.getElementById('immNextBtn') as HTMLButtonElement;
  const immListToggleBtn = document.getElementById('immListToggleBtn') as HTMLButtonElement;
  const immLyricsCard = document.getElementById('immLyricsCard')!;
  const immLyricsToggle = document.getElementById('immLyricsToggle') as HTMLButtonElement;
  const immLyricsBody = document.getElementById('immLyricsBody')!;
  const immLyricsLabel = document.getElementById('immLyricsLabel')!;
  const immLyricsStep = document.getElementById('immLyricsStep')!;
  const immLyricsChev = document.getElementById('immLyricsChev')!;
  const immFullShloka = document.getElementById('immFullShloka')!;
  const immFullSa = document.getElementById('immFullSa')!;
  const immHintBar = document.getElementById('immHintBar')!;
  const meaningToggleBtn = document.getElementById('meaningToggleBtn') as HTMLButtonElement;
  const shlokaMeaningBox = document.getElementById('shlokaMeaningBox')!;
  const shlokaMeaningSrc = document.getElementById('shlokaMeaningSrc')!;
  const shlokaMeaningNote = document.getElementById('shlokaMeaningNote')!;
  const shlokaMeaningText = document.getElementById('shlokaMeaningText')!;
  const immTabBar = document.getElementById('immTabBar')!;
  const immTabShloka = document.getElementById('immTabShloka') as HTMLButtonElement;
  const immTabMeaning = document.getElementById('immTabMeaning') as HTMLButtonElement;
  const immTabChapter = document.getElementById('immTabChapter') as HTMLButtonElement;
  const immLyricsPane = document.getElementById('immLyricsPane')!;
  const immMeaningPane = document.getElementById('immMeaningPane')!;
  const immChapterPane = document.getElementById('immChapterPane')!;
  const immMeaningSrc = document.getElementById('immMeaningSrc')!;
  const immMeaningNote = document.getElementById('immMeaningNote')!;
  const immMeaningText = document.getElementById('immMeaningText')!;
  const immWbwSection = document.getElementById('immWbwSection');
  const immWbwTitle = document.getElementById('immWbwTitle');
  const immWbwGrid = document.getElementById('immWbwGrid');
  const shlokaMeaningLang = document.getElementById('shlokaMeaningLang')!;
  const immMeaningLang = document.getElementById('immMeaningLang')!;
  const mlangBtns = [...document.querySelectorAll<HTMLButtonElement>('.mlang-btn')];
  const immChSub = document.getElementById('immChSub')!;
  const immChMeanBtn = document.getElementById('immChMeanBtn') as HTMLButtonElement;
  const immChList = document.getElementById('immChList')!;
  const chModeListenBtn = document.getElementById('chModeListenBtn') as HTMLButtonElement;
  const chModeArtBtn = document.getElementById('chModeArtBtn') as HTMLButtonElement | null;
  const chModeReadBtn = document.getElementById('chModeReadBtn') as HTMLButtonElement;
  const readerToolbar = document.getElementById('readerToolbar')!;
  const rscriptBtns = [...document.querySelectorAll<HTMLButtonElement>('.rscript-btn')];
  const rmoptBtns = [...document.querySelectorAll<HTMLButtonElement>('.rmopt-btn')];
  const rtMeanGroup = document.getElementById('rtMeanGroup')!;
  const readerChBtn = document.getElementById('readerChBtn') as HTMLButtonElement;
  const readerChMenu = document.getElementById('readerChMenu')!;
  const rtFontDownBtn = document.getElementById('rtFontDownBtn') as HTMLButtonElement;
  const rtFontUpBtn = document.getElementById('rtFontUpBtn') as HTMLButtonElement;
  const rtFontVal = document.getElementById('rtFontVal')!;
  const rtPrintBtn = document.getElementById('rtPrintBtn') as HTMLButtonElement;
  const topChBtn = document.getElementById('topChBtn') as HTMLButtonElement;
  const topChMenu = document.getElementById('topChMenu')!;
  const railPrevBtn = document.getElementById('railPrevBtn') as HTMLAnchorElement | null;
  const railNextBtn = document.getElementById('railNextBtn') as HTMLAnchorElement | null;
  const themeBtn = document.getElementById('themeBtn') as HTMLButtonElement;
  const shlokaSaveBtn = document.getElementById('shlokaSaveBtn') as HTMLButtonElement;
  const shlokaShareBtn = document.getElementById('shlokaShareBtn') as HTMLButtonElement;
  const shlokaNoteBtn = document.getElementById('shlokaNoteBtn') as HTMLButtonElement | null;
  const shlokaNoteBox = document.getElementById('shlokaNoteBox');
  const shlokaNoteInput = document.getElementById('shlokaNoteInput') as HTMLTextAreaElement | null;
  const shlokaNoteSaveBtn = document.getElementById('shlokaNoteSaveBtn') as HTMLButtonElement | null;
  const immSaveBtn = document.getElementById('immSaveBtn') as HTMLButtonElement;
  const immShareBtn = document.getElementById('immShareBtn') as HTMLButtonElement;
  const sleepBtn = document.getElementById('sleepBtn') as HTMLButtonElement;
  const bookChapterNav = document.getElementById('bookChapterNav')!;
  const bookPrevBtn = document.getElementById('bookPrevBtn') as HTMLAnchorElement;
  const bookTopBtn = document.getElementById('bookTopBtn') as HTMLButtonElement;
  const bookNextBtn = document.getElementById('bookNextBtn') as HTMLAnchorElement;

  // New Learning & Memorization UI elements
  const wbwToggleBtn = document.getElementById('wbwToggleBtn') as HTMLButtonElement | null;
  const studyBothBtn = document.getElementById('studyBothBtn') as HTMLButtonElement | null;
  const shlokaWbwSection = document.getElementById('shlokaWbwSection');
  const shlokaWbwTitle = document.getElementById('shlokaWbwTitle');
  const shlokaWbwGrid = document.getElementById('shlokaWbwGrid');
  const quizToggleBtn = document.getElementById('quizToggleBtn') as HTMLButtonElement | null;
  const quizBanner = document.getElementById('quizBanner');
  const quizHintText = document.getElementById('quizHintText');
  const quizRevealAllBtn = document.getElementById('quizRevealAllBtn') as HTMLButtonElement | null;
  const rtWbwBtn = document.getElementById('rtWbwBtn') as HTMLButtonElement | null;
  const rtStudyBtns = [...document.querySelectorAll<HTMLButtonElement>('.rt-study-btn')];
  const repBtns = [...document.querySelectorAll<HTMLButtonElement>('.rep-choice')];
  const repIncBtn = document.getElementById('repIncBtn') as HTMLButtonElement | null;
  const repLineBtn = document.getElementById('repLineBtn') as HTMLButtonElement | null;
  const autoChBtn = document.getElementById('autoChBtn') as HTMLButtonElement | null;
  const repBadge = document.getElementById('repBadge');

  let uiMode: UiMode = getSavedUiMode();
  let uiLang: UiLang = MODES[uiMode].ui;
  let displayScript: DisplayScript = MODES[uiMode].script;
  let lastSingleScript: 'te' | 'en' = displayScript === 'en' ? 'en' : 'te';
  let meaningLang: MeaningLang = uiMode === 'en-en' ? 'en' : 'te';
  let showMeaning = getSavedShowMeaning();
  let showWbw = getSavedShowWbw();
  let showReadMeanings = getSavedReadMeanings();
  let showImmChMeanings = getSavedImmChMeanings();
  let readScale = getSavedReadScale();
  let bookReadMode = document.body.classList.contains('book-read-mode');

  let repeatUnit: RepeatUnit = getRepeatUnit();
  let repeatCount: RepeatCount = repeatUnit === 'line' ? Math.max(3, getRepeatCount()) : 1;
  let repeatIteration = 1;
  let activeLineCursor = 0; // when repeatUnit === 'line'
  let autoNextCh = getAutoNextChapter();
  let quizMode = false;
  let noteEditorOpen = false;
  let wasPlayingBeforeRead = false;

  let index = 0;
  let focus = true;
  let revision = 0;
  let currentClip: string | null = null;
  let clipBaseOffset = 0; // clip start offset relative to section.time
  let rangeStartRel = 0;
  let rangeEndRel = 0;
  let usingDirectRangeFallback = false;
  let decodedChapter: Promise<AudioBuffer> | null = null;
  const decodedCache = new Map<string, Promise<AudioBuffer>>();
  const decodedBuffers = new Map<string, AudioBuffer>();
  let isActivatingPlay = false;
  let toastTimer = 0;
  let pendingAnimDir = 0;

  let immSheetTab: 'shloka' | 'meaning' | 'chapter' = 'shloka';
  let immActiveLayer: 'A' | 'B' = 'A';
  let immCurrentArtSrc = '';
  const immPreloadSet = new Set<string>();
  let immChapterItems: HTMLButtonElement[] = [];
  let immWbwChipEls: HTMLButtonElement[] = [];

  const phraseTimelinesCache = new Map<string, TimedWord[]>();
  const rows: VerseRowRef[] = [];
  let currentWordEls: Array<{
    word: TimedWord;
    cardEl: HTMLSpanElement;
    miniEl: HTMLSpanElement;
    immFEl: HTMLSpanElement | null;
    immFullEl: HTMLSpanElement | null;
  }> = [];
  let wbwChipEls: HTMLButtonElement[] = [];
  let immFloatLinesMap = new Map<number, HTMLDivElement>();

  const HAS_ART = () => Boolean(CHAPTER_INFO.art && CHAPTER_INFO.art.length);
  const HAS_MEANING = () => Boolean(CHAPTER_INFO.meanings && CHAPTER_INFO.meanings.some((m) => m && (m.te || m.en)));
  const HAS_WBW = () => Boolean(chapter.words && chapter.words.length);

  const t = <K extends keyof (typeof I18N_BASE)['en']>(key: K) => I18N_BASE[uiLang][key] || I18N_BASE.en[key];

  function secTitle(sec: Section): string {
    const lbl = sec.label || '';
    if (uiLang === 'en') return lbl;
    if (lbl === 'Opening invocation and title') return 'ప్రారంభ ధ్యాన శ్లోక శిరోనామము';
    if (lbl === 'Opening title') return 'ప్రారంభ శిరోనామము';
    if (lbl === 'Closing recitation') return 'ముగింపు పఠనం';
    if (lbl === 'Dhyana Shlokas Title') return 'ధ్యాన శ్లోక ప్రారంభం';
    if (lbl === 'Gita Mahatmyam Closing') return 'గీతా మాహాత్మ్యము ముగింపు';
    if (lbl.endsWith('Introduction')) return `${CHAPTER_INFO.num}వ అధ్యాయం పరిచయం`;
    if (lbl.endsWith('Closing')) return `${CHAPTER_INFO.num}వ అధ్యాయం ముగింపు`;
    if (/^Sri Gita Arati/i.test(lbl)) return 'శ్రీ గీతా హారతి';
    if (/^Sri Gitasaram/i.test(lbl)) return 'శ్రీ గీతాసారం';
    return lbl
      .replace(/^Shloka\s+/, 'శ్లోకం ')
      .replace(/^Prayer\s+/, 'ధ్యాన శ్లోకం ')
      .replace(/^Verse\s+/, 'శ్లోకం ')
      .replace(/^Mahatmyam\s+/, 'మాహాత్మ్యం ');
  }

  function showToast(msg: string): void {
    toastEl.innerHTML = ICONS.check + ' <span></span>';
    toastEl.querySelector('span')!.textContent = msg;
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

  function sectionRef(i: number): string {
    const sec = sections[i] || sections[0];
    const m = CHAPTER_INFO.meanings?.[i];
    if (m?.ref) return m.ref;
    if (CHAPTER_INFO.num >= 1 && CHAPTER_INFO.num <= 18 && /^(Shloka|Verse)\s+/.test(sec?.label || '')) {
      return CHAPTER_INFO.num + '.' + sec.label.replace(/^(Shloka|Verse)\s+/, '');
    }
    return sec?.label || String(i + 1);
  }

  function makeBookmarkObject(i: number): BookmarkEntry {
    const sec = sections[i];
    const m = CHAPTER_INFO.meanings?.[i] || {};
    const gTe = groupSectionLines(sec, 'te');
    const gEn = groupSectionLines(sec, 'en');
    return {
      key: `${CHAPTER_INFO.num}:${i}`,
      ch: CHAPTER_INFO.num,
      idx: i,
      file: chapter.file,
      ref: sectionRef(i),
      label: sec.label,
      chName: uiLang === 'te' ? CHAPTER_INFO.cbNameTe : CHAPTER_INFO.cbNameEn,
      te: (gTe.speaker ? gTe.speaker + ' ' : '') + gTe.lines.join(' '),
      en: (gEn.speaker ? gEn.speaker + ' ' : '') + gEn.lines.join(' '),
      mTe: m.te || '',
      mEn: m.en || '',
    };
  }

  function syncBookmarkUI(): void {
    const key = `${CHAPTER_INFO.num}:${index}`;
    const bms = getBookmarks();
    const bm = bms.find((b) => b && b.key === key);
    const saved = Boolean(bm);
    for (const btn of [shlokaSaveBtn, immSaveBtn]) {
      if (!btn) continue;
      btn.innerHTML = saved ? ICONS.bmFill : ICONS.bm;
      btn.setAttribute('aria-pressed', String(saved));
      btn.title = t('saveLabel');
      btn.setAttribute('aria-label', t('saveLabel'));
    }
    for (const btn of [shlokaShareBtn, immShareBtn]) {
      if (!btn) continue;
      btn.innerHTML = ICONS.share;
      btn.title = t('shareLabel');
      btn.setAttribute('aria-label', t('shareLabel'));
    }
    if (shlokaNoteBtn) {
      shlokaNoteBtn.innerHTML = ICONS.note;
      shlokaNoteBtn.setAttribute('aria-pressed', String(noteEditorOpen || Boolean(bm?.note)));
      shlokaNoteBtn.title = t('noteBtn');
      shlokaNoteBtn.setAttribute('aria-label', t('noteBtn'));
    }
    if (shlokaNoteInput && !noteEditorOpen) {
      shlokaNoteInput.value = bm?.note || '';
    }
  }

  function toggleCurrentBookmark(): void {
    if (!sections[index]) return;
    const key = `${CHAPTER_INFO.num}:${index}`;
    const list = getBookmarks();
    const pos = list.findIndex((b) => b && b.key === key);
    if (pos >= 0) {
      list.splice(pos, 1);
      writeBookmarks(list);
      syncBookmarkUI();
      showToast(t('removedTip'));
    } else {
      list.unshift(makeBookmarkObject(index));
      writeBookmarks(list);
      syncBookmarkUI();
      showToast(t('savedTip'));
    }
  }

  function resolveMeaningEntry(i: number) {
    const m = CHAPTER_INFO.meanings?.[i];
    if (!m || (!m.te && !m.en)) return null;
    const hasTe = Boolean(m.te);
    const hasEn = Boolean(m.en);
    const activeLang: MeaningLang = meaningLang === 'en' && hasEn ? 'en' : hasTe ? 'te' : 'en';
    return {
      lang: activeLang,
      text: activeLang === 'en' ? m.en || '' : m.te || '',
      ref: m.ref || '',
      note: formatMeaningNote(m.note || '', activeLang),
      hasBoth: hasTe && hasEn,
    };
  }

  async function shareCurrentVerse(): Promise<void> {
    const sec = sections[index];
    if (!sec) return;
    const sk = resolveActiveScriptKey(displayScript, lastSingleScript);
    const g = groupSectionLines(sec, sk);
    const vText = (g.speaker ? g.speaker + '\n' : '') + g.lines.join('\n');
    const me = resolveMeaningEntry(index);
    const shareUrl = new URL(`${chapter.file}?shloka=${index}`, location.href).href;
    const title = `${uiLang === 'te' ? CHAPTER_INFO.cbNameTe : CHAPTER_INFO.cbNameEn} (${sectionRef(index)})`;
    const text = [title, vText, me ? me.text : '', shareUrl].filter(Boolean).join('\n\n');
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
    showToast(t('copiedTip'));
  }

  function saveLastPos(): void {
    persistLastPos({
      ch: CHAPTER_INFO.num,
      file: chapter.file,
      idx: index,
      ref: sectionRef(index),
      mode: bookReadMode ? 'read' : 'listen',
      ts: Date.now(),
    });
  }

  // Sleep Timer
  let sleepMode: 0 | 10 | 15 | 30 = 0;
  let sleepDeadline = 0;
  let sleepTicker = 0;
  function resetSleepTimer(): void {
    sleepMode = 0;
    sleepDeadline = 0;
    clearInterval(sleepTicker);
    sleepTicker = 0;
    syncSleepUI();
  }
  function syncSleepUI(): void {
    if (!sleepBtn) return;
    const active = sleepMode !== 0;
    sleepBtn.setAttribute('aria-pressed', String(active));
    let lbl = t('sleepOff');
    if (sleepMode > 0) {
      const remSec = Math.max(0, Math.ceil((sleepDeadline - Date.now()) / 1000));
      const mm = Math.floor(remSec / 60);
      const ss = String(remSec % 60).padStart(2, '0');
      lbl = remSec > 0 ? (uiLang === 'te' ? `టైమర్: ${mm}:${ss}` : `Sleep: ${mm}:${ss}`) : t('sleepMins')(sleepMode);
    }
    sleepBtn.title = t('sleepTitle');
    sleepBtn.innerHTML = ICONS.sleep + ' <span>' + lbl + '</span>';
  }
  function cycleSleepTimer(): void {
    const order: Array<0 | 10 | 15 | 30> = [0, 10, 15, 30];
    sleepMode = order[(order.indexOf(sleepMode) + 1) % order.length];
    clearInterval(sleepTicker);
    sleepTicker = 0;
    sleepDeadline = 0;
    if (sleepMode > 0) {
      sleepDeadline = Date.now() + sleepMode * 60000;
      sleepTicker = window.setInterval(() => {
        if (Date.now() >= sleepDeadline) {
          player.pause();
          resetSleepTimer();
          showToast(t('sleepDone'));
          return;
        }
        syncSleepUI();
      }, 1000);
    }
    syncSleepUI();
  }

  function sectionArtSrc(i: number): string {
    if (!HAS_ART()) return './icons/gita-medallion.png';
    return CHAPTER_INFO.art[i] || CHAPTER_INFO.art[0] || './icons/gita-medallion.png';
  }

  let mediaSessionBound = false;
  function syncMediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    const sec = sections[index];
    if (!sec) return;
    try {
      const artSrc = new URL(sectionArtSrc(index), location.href).href;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: secTitle(sec),
        artist: uiLang === 'te' ? CHAPTER_INFO.cbNameTe : CHAPTER_INFO.cbNameEn,
        album: `${t('brandTitle')} · ${uiLang === 'te' ? CHAPTER_INFO.cbNumTe : CHAPTER_INFO.cbNumEn}`,
        artwork: [
          { src: artSrc, sizes: '512x512', type: 'image/jpeg' },
          { src: new URL('./icons/icon-192.png', location.href).href, sizes: '192x192', type: 'image/png' },
        ],
      });
      navigator.mediaSession.playbackState = !player.paused && !player.ended ? 'playing' : 'paused';
      if (!mediaSessionBound) {
        mediaSessionBound = true;
        navigator.mediaSession.setActionHandler('play', () => {
          if (player.paused) toggleActivePlayback();
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          if (!player.paused) player.pause();
        });
        navigator.mediaSession.setActionHandler('previoustrack', () => stepShloka(-1));
        navigator.mediaSession.setActionHandler('nexttrack', () => void goNextOrChapter());
        navigator.mediaSession.setActionHandler('seekto', (d) => {
          if (d && typeof d.seekTime === 'number') seekToOffset(d.seekTime);
        });
      }
      const dur = Math.max(0.2, sec.end - sec.time);
      const pos = Math.max(0, Math.min(dur, getElapsedOffset()));
      if (typeof navigator.mediaSession.setPositionState === 'function') {
        navigator.mediaSession.setPositionState({ duration: dur, playbackRate: player.playbackRate || 1, position: pos });
      }
    } catch {}
  }

  function getWordTimings(secIdx: number, scriptKey: 'te' | 'en' | 'sa'): TimedWord[] {
    const key = `${chapter.slug}:${secIdx}:${scriptKey}`;
    const hit = phraseTimelinesCache.get(key);
    if (hit) return hit;
    const res = computeWordTimings(sections[secIdx], waveLevels, scriptKey);
    phraseTimelinesCache.set(key, res);
    return res;
  }

  const isScopedClipMode = (): boolean => focus || repeatCount > 1 || repeatUnit === 'line';

  function getElapsedOffset(): number {
    const sec = sections[index];
    if (!sec) return 0;
    if (currentClip && !usingDirectRangeFallback) {
      return clipBaseOffset + (player.currentTime || 0);
    }
    return Math.max(0, (player.currentTime || 0) - sec.time);
  }

  // Distinct line groups `[tStart, tEnd]` within current section for A-B Line Loop mode.
  // Any intro speaker announcement (* uvāca / ఉవాచ) at the start attaches to Line 1,
  // and any mid-verse speaker announcement between Line 1 and Line 2 attaches to Line 2.
  const UVACHA_END_RE = /(?:uv[āa]ca|ūcuḥ|ucuh|ఉవాచ|ఊచుః|उवाच|ऊचुः)\s*:?\s*$/i;
  function isUvachaOnlyGroup(line: number, grpWords: TimedWord[]): boolean {
    if (line < 0) return true;
    const nonPunct = grpWords.filter((w) => !w.isPunct);
    if (!nonPunct.length || nonPunct.length > 4) return false;
    const joined = grpWords.map((w) => w.text).join(' ').trim();
    return UVACHA_END_RE.test(joined);
  }

  function getLineRanges(secIdx: number): Array<{ line: number; lines: number[]; start: number; end: number }> {
    const sec = sections[secIdx];
    const dur = sec ? Math.max(0.2, sec.end - sec.time) : 999;
    const words = getWordTimings(secIdx, 'te');
    const byLine = new Map<number, { start: number; end: number; words: TimedWord[] }>();
    for (const w of words) {
      const cur = byLine.get(w.line);
      if (!cur) {
        byLine.set(w.line, {
          start: w.isPunct ? dur : w.tStart,
          end: w.isPunct ? 0 : w.tEnd,
          words: [w],
        });
      } else {
        cur.words.push(w);
        if (!w.isPunct) {
          cur.start = Math.min(cur.start, w.tStart);
          cur.end = Math.max(cur.end, w.tEnd);
        }
      }
    }
    const rawGroups = Array.from(byLine.entries())
      .filter(([, g]) => g.start <= g.end)
      .sort((a, b) => a[0] - b[0]);

    const merged: Array<{ line: number; lines: number[]; start: number; end: number }> = [];
    let pending: { lines: number[]; start: number; end: number } | null = null;
    for (const [ln, g] of rawGroups) {
      if (isUvachaOnlyGroup(ln, g.words)) {
        if (!pending) pending = { lines: [ln], start: g.start, end: g.end };
        else {
          pending.lines.push(ln);
          pending.start = Math.min(pending.start, g.start);
          pending.end = Math.max(pending.end, g.end);
        }
        continue;
      }
      if (pending) {
        merged.push({
          line: ln,
          lines: [...pending.lines, ln],
          start: Math.min(pending.start, g.start),
          end: Math.max(pending.end, g.end),
        });
        pending = null;
      } else {
        merged.push({ line: ln, lines: [ln], start: g.start, end: g.end });
      }
    }
    if (pending) {
      if (merged.length) {
        const last = merged[merged.length - 1];
        last.lines.push(...pending.lines);
        last.start = Math.min(last.start, pending.start);
        last.end = Math.max(last.end, pending.end);
      } else {
        merged.push({ line: pending.lines[0], lines: pending.lines, start: pending.start, end: pending.end });
      }
    }

    return merged.map((r, idx) => {
      const prevEnd = idx > 0 ? merged[idx - 1].end : 0;
      const nextStart = idx + 1 < merged.length ? merged[idx + 1].start : dur;
      const gapPrev = Math.max(0, r.start - prevEnd);
      const gapNext = Math.max(0, nextStart - r.end);
      // Cap pre-padding inside the second quarter of any inter-line gap so Line N-1 tail never leaks into Line N
      const prePad = idx === 0 ? Math.min(0.08, r.start) : Math.min(0.025, gapPrev * 0.25);
      const postPad = idx === merged.length - 1 ? 0.14 : Math.min(0.08, Math.max(0.015, gapNext * 0.38));
      return { line: r.line, lines: r.lines, start: Math.max(0, r.start - prePad), end: Math.min(dur, r.end + postPad) };
    });
  }

  // Locate the quietest trough separating two lines inside the decoded PCM buffer and snap cut edges into silence
  function analyzePcmBoundary(
    pcm: Float32Array,
    rate: number,
    winStartSec: number,
    winEndSec: number,
  ): { silStart: number; silEnd: number; silMid: number; minSec: number; hasSilence: boolean } | null {
    if (winEndSec <= winStartSec + 0.04) return null;
    const hopSec = 0.005;
    const halfWin = Math.max(1, Math.round(rate * 0.005));
    const vals: Array<{ t: number; rms: number }> = [];
    for (let t = winStartSec; t <= winEndSec; t += hopSec) {
      const center = Math.round(t * rate);
      const a = Math.max(0, center - halfWin);
      const b = Math.min(pcm.length, center + halfWin);
      if (b <= a) continue;
      let sum = 0;
      for (let k = a; k < b; k++) sum += pcm[k] * pcm[k];
      vals.push({ t, rms: Math.sqrt(sum / (b - a)) });
    }
    if (vals.length < 6) return null;
    const sortedRms = vals.map((v) => v.rms).sort((a, b) => a - b);
    const minPt = vals.reduce((best, cur) => (cur.rms < best.rms ? cur : best), vals[0]);
    const p90 = sortedRms[Math.floor(sortedRms.length * 0.90)] || 0.05;
    const silThr = Math.max(minPt.rms * 2.2, Math.min(0.03, p90 * 0.14), 0.004);
    let bestRun: { start: number; end: number; len: number } | null = null;
    let rs = -1;
    for (let idx = 0; idx <= vals.length; idx++) {
      if (idx < vals.length && vals[idx].rms <= silThr) {
        if (rs < 0) rs = idx;
      } else if (rs >= 0) {
        const len = idx - rs;
        if (!bestRun || len > bestRun.len) {
          bestRun = { start: vals[rs].t, end: vals[idx - 1].t, len };
        }
        rs = -1;
      }
    }
    if (!bestRun) return { silStart: minPt.t, silEnd: minPt.t, silMid: minPt.t, minSec: minPt.t, hasSilence: false };
    return {
      silStart: bestRun.start,
      silEnd: bestRun.end,
      silMid: (bestRun.start + bestRun.end) / 2,
      minSec: minPt.t,
      hasSilence: bestRun.len >= 3,
    };
  }

  function refineLineClipRange(
    buffer: AudioBuffer,
    secTime: number,
    secDur: number,
    rStart: number,
    rEnd: number,
    prevEnd: number | null,
    nextStart: number | null,
  ): { start: number; end: number } {
    const pcm = buffer.getChannelData(0);
    const rate = buffer.sampleRate;
    let cleanStart = rStart;
    let cleanEnd = rEnd;
    if (prevEnd !== null) {
      const w0 = secTime + Math.max(0, prevEnd - 0.14);
      const w1 = secTime + Math.min(rEnd - 0.25, rStart + 0.18);
      const b = analyzePcmBoundary(pcm, rate, w0, w1);
      if (b) {
        cleanStart = (b.hasSilence ? Math.max(b.silMid, b.silEnd - 0.024) : b.minSec + 0.008) - secTime;
      }
    }
    if (nextStart !== null) {
      const w0 = secTime + Math.max(rStart + 0.25, rEnd - 0.18);
      const w1 = secTime + Math.min(secDur, nextStart + 0.14);
      const b = analyzePcmBoundary(pcm, rate, w0, w1);
      if (b) {
        cleanEnd = (b.hasSilence ? Math.min(b.silMid, b.silStart + 0.045) : b.minSec - 0.008) - secTime;
      }
    }
    cleanStart = Math.max(0, Math.min(secDur - 0.35, cleanStart));
    cleanEnd = Math.min(secDur, Math.max(cleanStart + 0.35, cleanEnd));
    if (!Number.isFinite(cleanStart) || !Number.isFinite(cleanEnd) || cleanEnd - cleanStart < 0.35) {
      return { start: rStart, end: rEnd };
    }
    return { start: cleanStart, end: cleanEnd };
  }

  function refineShlokaClipRange(
    buffer: AudioBuffer,
    secTime: number,
    secDur: number,
    hasPrev: boolean,
    hasNext: boolean,
  ): { start: number; end: number } {
    const pcm = buffer.getChannelData(0);
    const rate = buffer.sampleRate;
    let cleanStart = 0;
    let cleanEnd = secDur;
    if (hasPrev) {
      const b = analyzePcmBoundary(
        pcm,
        rate,
        Math.max(0, secTime - 0.16),
        Math.min(secTime + secDur - 0.25, secTime + 0.16),
      );
      if (b) {
        cleanStart = (b.hasSilence ? Math.max(b.silMid, b.silEnd - 0.03) : b.minSec + 0.008) - secTime;
      }
    }
    if (hasNext) {
      const b = analyzePcmBoundary(
        pcm,
        rate,
        Math.max(secTime + 0.25, secTime + secDur - 0.16),
        Math.min(buffer.duration, secTime + secDur + 0.16),
      );
      if (b) {
        cleanEnd = (b.hasSilence ? Math.min(b.silMid, b.silStart + 0.05) : b.minSec - 0.008) - secTime;
      }
    }
    cleanStart = Math.max(-0.14, Math.min(secDur - 0.35, cleanStart));
    cleanEnd = Math.min(secDur + 0.14, Math.max(cleanStart + 0.35, cleanEnd));
    if (!Number.isFinite(cleanStart) || !Number.isFinite(cleanEnd) || cleanEnd - cleanStart < 0.35) {
      return { start: 0, end: secDur };
    }
    return { start: cleanStart, end: cleanEnd };
  }

  function syncPlayerTransport(): void {
    const sec = sections[index];
    if (!sec) return;
    const dur = Math.max(0.2, sec.end - sec.time);
    const elapsed = Math.max(0, Math.min(dur, getElapsedOffset()));
    const pct = Math.max(0, Math.min(100, (elapsed / dur) * 100));
    const curStr = formatTime(elapsed);
    const durStr = formatTime(dur);
    seekFill.style.width = pct.toFixed(2) + '%';
    seekThumb.style.left = pct.toFixed(2) + '%';
    seekBar.setAttribute('aria-valuenow', String(Math.round(pct)));
    curTimeEl.textContent = curStr;
    durTimeEl.textContent = durStr;
    miniProgressEl.style.width = pct.toFixed(2) + '%';
    immSeekFill.style.width = pct.toFixed(2) + '%';
    immSeekThumb.style.left = pct.toFixed(2) + '%';
    immSeekBar.setAttribute('aria-valuenow', String(Math.round(pct)));
    immCurTime.textContent = curStr;
    immDurTime.textContent = durStr;
  }

  function seekToOffset(offsetSec: number): void {
    const sec = sections[index];
    if (!sec) return;
    const clamped = Math.max(0, Math.min(offsetSec, sec.end - sec.time - 0.05));
    if (!player.src && !currentClip) {
      void activate(index, true, clamped);
      return;
    }
    if (currentClip && !usingDirectRangeFallback) {
      if (clamped < rangeStartRel || clamped > rangeEndRel) {
        // User tapped outside active line clip -> switch to full-section range seamlessly
        clipBaseOffset = 0;
        rangeStartRel = 0;
        rangeEndRel = sec.end - sec.time;
        void activate(index, true, clamped, true);
        return;
      }
      player.currentTime = Math.max(0, clamped - clipBaseOffset);
    } else {
      player.currentTime = sec.time + clamped;
    }
    if (player.paused) player.play().catch(() => {});
    syncWordAlignment();
  }

  function toggleActivePlayback(): void {
    if (!player.src && !currentClip) {
      void activate(index, true, 0);
      return;
    }
    if (player.paused || player.ended) {
      player.play().catch((err: Error) => {
        statusEl.textContent = err.name === 'NotAllowedError' ? t('statusPressPlay') : t('statusErrResume');
      });
    } else {
      player.pause();
    }
  }

  function bindScrubTarget(el: HTMLElement | null): void {
    if (!el) return;
    let dragging = false;
    let touchState: { id: number; x: number; y: number; active: boolean; cancelled: boolean } | null = null;
    const scrubAt = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      const sec = sections[index];
      seekToOffset(frac * Math.max(0.2, sec.end - sec.time));
    };
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') {
        if (e.button !== 0) return;
        dragging = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
        scrubAt(e.clientX);
        return;
      }
      // On touch/pen, defer seek so vertical scrolling doesn't accidentally jump audio
      touchState = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false, cancelled: false };
    });
    el.addEventListener('pointermove', (e) => {
      if (dragging && e.pointerType === 'mouse') {
        scrubAt(e.clientX);
        return;
      }
      if (!touchState || e.pointerId !== touchState.id || touchState.cancelled) return;
      const dx = Math.abs(e.clientX - touchState.x);
      const dy = Math.abs(e.clientY - touchState.y);
      if (!touchState.active) {
        if (dy > 8 && dy > dx) {
          touchState.cancelled = true;
          return;
        }
        if (dx > 8 && dx > dy * 1.3) {
          touchState.active = true;
          try {
            el.setPointerCapture(e.pointerId);
          } catch {}
          scrubAt(e.clientX);
        }
      } else {
        scrubAt(e.clientX);
      }
    });
    const endPointer = (e: PointerEvent, isCancel: boolean) => {
      if (e.pointerType === 'mouse') {
        dragging = false;
        return;
      }
      if (!touchState || e.pointerId !== touchState.id) return;
      const st = touchState;
      touchState = null;
      if (!isCancel && !st.cancelled && !st.active) {
        const dx = Math.abs(e.clientX - st.x);
        const dy = Math.abs(e.clientY - st.y);
        if (dx < 8 && dy < 8) scrubAt(e.clientX);
      }
    };
    el.addEventListener('pointerup', (e) => endPointer(e, false));
    el.addEventListener('pointercancel', (e) => endPointer(e, true));
  }
  bindScrubTarget(seekBar);
  bindScrubTarget(immSeekBar);

  seekBar.addEventListener('keydown', (e) => {
    const sec = sections[index];
    const dur = Math.max(0.2, sec.end - sec.time);
    const cur = getElapsedOffset();
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      seekToOffset(cur + Math.min(3, dur * 0.1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      seekToOffset(cur - Math.min(3, dur * 0.1));
    }
  });

  playHeroBtn.onclick = toggleActivePlayback;
  muteBtn.onclick = () => {
    player.muted = !player.muted;
    muteBtn.setAttribute('aria-pressed', String(player.muted));
    muteBtn.innerHTML = player.muted ? ICONS.volOff : ICONS.volOn;
  };

  function drawWaveform(): void {
    if (!waveCanvasEl) return;
    const ctx = waveCanvasEl.getContext('2d');
    if (!ctx || !waveLevels.length) return;
    const w = waveCanvasEl.clientWidth || 440;
    const h = waveCanvasEl.clientHeight || 50;
    const sc = Math.min(window.devicePixelRatio || 1, 2);
    waveCanvasEl.width = Math.round(w * sc);
    waveCanvasEl.height = Math.round(h * sc);
    ctx.setTransform(sc, 0, 0, sc, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const sec = sections[index];
    if (!sec) return;
    const i0 = Math.floor(sec.time * 100);
    const i1 = Math.min(waveLevels.length - 1, Math.ceil(sec.end * 100));
    const bars = Math.max(24, Math.floor(w / 4));
    const span = Math.max(1, i1 - i0);
    const dur = Math.max(0.2, sec.end - sec.time);
    const playedFrac = Math.max(0, Math.min(1, getElapsedOffset() / dur));
    const isDark = document.documentElement.dataset.theme === 'dark';

    for (let b = 0; b < bars; b++) {
      const k = Math.min(waveLevels.length - 1, i0 + Math.floor((b / bars) * span));
      const amp = Math.max(0.08, (waveLevels[k] || 0) / 255);
      const bh = amp * (h - 8);
      const x = (b / bars) * w;
      const bw = Math.max(2, w / bars - 1.5);
      const played = b / bars <= playedFrac;
      ctx.fillStyle = played
        ? isDark
          ? '#e59247'
          : '#733c4e'
        : isDark
          ? 'rgba(239,230,215,0.22)'
          : 'rgba(115,60,78,0.2)';
      ctx.fillRect(x, (h - bh) / 2, bw, bh);
    }
  }

  function renderVerseGridRows(): void {
    list.replaceChildren();
    rows.length = 0;
    sections.forEach((section, i) => {
      const row = document.createElement('div');
      row.className = 'verse';
      row.innerHTML =
        '<button type="button" class="verse-main">' +
        '<span class="num"></span>' +
        '<span class="vtext"><span class="vtitle"></span><span class="vsub"></span></span>' +
        '</button>' +
        '<span class="vtime"></span>' +
        '<button type="button" class="verse-play"></button>' +
        '<div class="vread-body" hidden></div>';

      const mainBtn = row.querySelector<HTMLButtonElement>('.verse-main')!;
      const playBtn = row.querySelector<HTMLButtonElement>('.verse-play')!;
      const numEl = row.querySelector<HTMLElement>('.num')!;
      const numLabel = String(i).padStart(2, '0');
      const vtitleEl = row.querySelector<HTMLElement>('.vtitle')!;
      const vsubEl = row.querySelector<HTMLElement>('.vsub')!;
      const vtimeEl = row.querySelector<HTMLElement>('.vtime')!;
      const vreadBody = row.querySelector<HTMLDivElement>('.vread-body')!;

      vtimeEl.textContent = formatTime(section.time);
      mainBtn.onclick = () => {
        if (bookReadMode) return;
        const auto = !player.paused || focus;
        void activate(i, auto, 0);
      };
      playBtn.onclick = (e) => {
        e.stopPropagation();
        if (bookReadMode) return;
        if (i === index) toggleActivePlayback();
        else void activate(i, true, 0);
      };

      list.appendChild(row);
      rows.push({ row, mainBtn, playBtn, numEl, numLabel, vtitleEl, vsubEl, vtimeEl, vreadBody });
    });
  }

  function syncMemorizationUI(): void {
    for (const b of repBtns) {
      const val = parseInt(b.dataset.rep || '3', 10);
      b.disabled = false;
      b.setAttribute('aria-pressed', String(val === repeatCount));
      b.title = '';
    }
    if (repIncBtn) {
      const isCustom = repeatCount > 1 && repeatCount !== 3 && repeatCount !== 5 && repeatCount !== 10;
      repIncBtn.disabled = false;
      repIncBtn.setAttribute('aria-pressed', String(isCustom));
      repIncBtn.textContent = isCustom ? `${repeatCount}× +` : '+';
      repIncBtn.title = uiLang === 'te' ? 'పునరావృత్తి సంఖ్యను పెంచండి' : 'Increase repeat count';
    }
    if (repLineBtn) {
      repLineBtn.setAttribute('aria-pressed', String(repeatUnit === 'line'));
      repLineBtn.textContent = t('lineLoopLabel');
    }
    if (autoChBtn) {
      autoChBtn.disabled = focus;
      autoChBtn.setAttribute('aria-pressed', String(!focus && autoNextCh));
      autoChBtn.setAttribute('aria-disabled', String(focus));
      autoChBtn.title = t(focus ? 'autoNextNeedFocusOff' : autoNextCh ? 'autoNextOnTip' : 'autoNextOffTip');
      autoChBtn.textContent = t('autoChLabel');
    }
    if (repBadge) {
      if (repeatCount > 1 || repeatUnit === 'line') {
        if (repeatUnit === 'line') {
          const totalLines = Math.max(1, getLineRanges(index).length);
          const lineLbl =
            uiLang === 'te'
              ? `పాదం ${activeLineCursor + 1}/${totalLines}`
              : `Line ${activeLineCursor + 1} of ${totalLines}`;
          repBadge.textContent = repeatCount > 1 ? `${repeatIteration}/${repeatCount} · ${lineLbl}` : lineLbl;
        } else {
          repBadge.textContent = `${repeatIteration}/${repeatCount}`;
        }
      } else {
        repBadge.textContent = '';
      }
    }
  }

  function renderReadView(): void {
    const sk = resolveActiveScriptKey(displayScript, lastSingleScript);
    const isBoth = displayScript === 'both';
    list.classList.toggle('read-mode', bookReadMode);
    for (const b of rscriptBtns) b.setAttribute('aria-pressed', String(b.dataset.script === displayScript));
    const studyOn = showReadMeanings || showWbw;
    for (const b of rmoptBtns) {
      b.disabled = !studyOn;
      b.setAttribute('aria-pressed', String(studyOn && b.dataset.mopt === meaningLang));
    }
    const rtLangPill = document.getElementById('rtLangPill');
    if (rtLangPill) rtLangPill.style.opacity = studyOn ? '1' : '0.6';
    if (rtMeanGroup) rtMeanGroup.hidden = !HAS_MEANING() && !HAS_WBW();
    for (const b of rtStudyBtns) {
      const mode = b.dataset.rstudy;
      if (mode === 'meaning') {
        b.hidden = !HAS_MEANING();
        b.innerHTML = ICONS.book + ' <span>' + t('meaningPill') + '</span>';
        b.setAttribute('aria-pressed', String(showReadMeanings && !showWbw));
      } else if (mode === 'words') {
        b.hidden = !HAS_WBW();
        b.innerHTML = ICONS.words + ' <span>' + t('wbwPill') + '</span>';
        b.setAttribute('aria-pressed', String(!showReadMeanings && showWbw));
      } else if (mode === 'both') {
        b.hidden = !(HAS_MEANING() && HAS_WBW());
        b.innerHTML = ICONS.both + ' <span>' + t('bothBtn') + '</span>';
        b.setAttribute('aria-pressed', String(showReadMeanings && showWbw));
      } else if (mode === 'off') {
        b.innerHTML = '<span>' + t('rtMOffBtn') + '</span>';
        b.setAttribute('aria-pressed', String(!showReadMeanings && !showWbw));
      }
    }

    rows.forEach(({ vreadBody }, i) => {
      vreadBody.hidden = !bookReadMode;
      if (!bookReadMode) return;
      const sec = sections[i];
      const g = groupSectionLines(sec, sk);
      const frag = document.createDocumentFragment();

      if (g.speaker) {
        const sp = document.createElement('div');
        sp.className = 'vread-speaker' + (sk === 'en' ? ' roman' : sk === 'sa' ? ' deva' : '');
        sp.textContent = g.speaker;
        frag.append(sp);
      }

      const linesWrap = document.createElement('div');
      linesWrap.className = 'vread-lines' + (sk === 'en' ? ' roman' : sk === 'sa' ? ' deva' : '');
      for (const l of g.lines) {
        const d = document.createElement('div');
        d.className = 'vread-line';
        d.textContent = l;
        linesWrap.append(d);
      }
      frag.append(linesWrap);

      if (isBoth && g.saLines.length) {
        const saWrap = document.createElement('div');
        saWrap.className = 'vread-sa';
        for (const sl of g.saLines) {
          const d = document.createElement('div');
          d.textContent = sl;
          saWrap.append(d);
        }
        frag.append(saWrap);
      }

      const m = CHAPTER_INFO.meanings?.[i];
      const useEn = meaningLang === 'en' ? Boolean(m?.en) : !m?.te && Boolean(m?.en);
      const mTxt = showReadMeanings && HAS_MEANING() ? (useEn ? m?.en : m?.te) : '';
      const tuples = chapter.words?.[i];
      const hasWbw = showWbw && Array.isArray(tuples) && tuples.length > 0;

      if (mTxt || hasWbw) {
        const mBox = document.createElement('div');
        mBox.className = 'vread-meaning';
        if (mTxt) {
          mBox.innerHTML = `<span class="vread-meaning-lbl">${t(useEn ? 'meanPrefixEn' : 'meanPrefixTe')}</span><span class="vread-meaning-text${useEn ? ' en' : ''}"></span>`;
          mBox.querySelector('.vread-meaning-text')!.textContent = mTxt;
        }
        if (hasWbw && tuples) {
          const wSec = document.createElement('div');
          wSec.className = 'wbw-section' + (mTxt ? '' : ' alone');
          const wHead = document.createElement('div');
          wHead.className = 'wbw-head';
          const wTitle = document.createElement('span');
          wTitle.className = 'wbw-title';
          wTitle.textContent = t('wbwTitleRead');
          wHead.append(wTitle);
          const wGrid = document.createElement('div');
          wGrid.className = 'wbw-grid';
          renderWbwChips(wGrid, tuples, meaningLang, sk);
          wSec.append(wHead, wGrid);
          mBox.append(wSec);
        }
        frag.append(mBox);
      }

      vreadBody.replaceChildren(frag);
    });
  }

  function refreshVerseRows(): void {
    const pk = displayScript === 'en' || displayScript === 'sa' ? displayScript : lastSingleScript === 'en' ? 'en' : 'te';
    rows.forEach(({ vtitleEl, vsubEl }, i) => {
      const sec = sections[i];
      vtitleEl.textContent = secTitle(sec);
      const subParts = (sec.phrases || [])
        .map((ph) => (pk === 'sa' ? ph.sa : pk === 'en' ? ph.en : ph.te) || ph.te || '')
        .filter(Boolean);
      vsubEl.textContent = subParts.join(' ');
      vsubEl.classList.toggle('roman', pk === 'en');
      vsubEl.classList.toggle('deva', pk === 'sa');
    });
    renderReadView();
    if (immSheetTab === 'chapter') renderImmChapterList();
  }

  function syncMeaningContent(): void {
    const m = HAS_MEANING() ? CHAPTER_INFO.meanings[index] || {} : {};
    const hasTe = Boolean(m.te);
    const hasEn = Boolean(m.en);
    const tuples = chapter.words?.[index];
    const hasWbw = Array.isArray(tuples) && tuples.length > 0;
    const activeLang: MeaningLang =
      hasTe || hasEn ? (meaningLang === 'en' && hasEn ? 'en' : hasTe ? 'te' : 'en') : meaningLang;
    const mText = activeLang === 'en' ? m.en || '' : m.te || '';
    const baseSrc = t(activeLang === 'en' ? 'meaningSrcEn' : 'meaningSrcTe');
    const srcText = mText ? (m.ref ? `${baseSrc} · ${m.ref}` : baseSrc) : hasWbw ? t('wbwTitle') : '';
    const noteStr = mText ? formatMeaningNote(m.note || '', activeLang) : '';
    shlokaMeaningSrc.textContent = srcText;
    shlokaMeaningNote.textContent = noteStr;
    shlokaMeaningText.textContent = mText;
    shlokaMeaningText.classList.toggle('en', activeLang === 'en');
    immMeaningSrc.textContent = srcText;
    immMeaningNote.textContent = noteStr;
    immMeaningText.textContent = mText;
    immMeaningText.hidden = !mText;
    immMeaningText.classList.toggle('en', activeLang === 'en');
    const hasBoth = hasTe && hasEn;
    shlokaMeaningLang.hidden = !hasBoth;
    immMeaningLang.hidden = !(hasBoth || hasWbw);
    for (const b of mlangBtns) {
      b.setAttribute('aria-pressed', String(b.dataset.mlang === activeLang));
    }

    immWbwChipEls = [];
    if (immWbwSection && immWbwGrid) {
      immWbwSection.hidden = !hasWbw;
      immWbwSection.classList.toggle('alone', !mText);
      const immWbwHead = immWbwSection.querySelector<HTMLElement>('.imm-wbw-head');
      if (immWbwHead) immWbwHead.hidden = !mText;
      if (hasWbw && tuples) {
        if (immWbwTitle) immWbwTitle.textContent = t('wbwTitle');
        const sk = resolveActiveScriptKey(displayScript, lastSingleScript);
        const timed = getWordTimings(index, sk);
        immWbwChipEls = renderWbwChips(immWbwGrid, tuples, activeLang, sk, timed, (tSec) => seekToOffset(tSec));
      } else {
        immWbwGrid.replaceChildren();
      }
    }
    if (immSheetTab === 'meaning') immLyricsBody.scrollTop = 0;
  }

  function syncStudyDrawer(): void {
    const m = CHAPTER_INFO.meanings?.[index];
    const canMeaning = HAS_MEANING() && Boolean(m && (m.te || m.en));
    const tuples = chapter.words?.[index];
    const canWbw = Array.isArray(tuples) && tuples.length > 0;
    const showM = showMeaning && canMeaning;
    const showW = showWbw && canWbw;

    meaningToggleBtn.hidden = !canMeaning;
    meaningToggleBtn.innerHTML = ICONS.book + ' <span>' + t('meaningPill') + '</span>';
    meaningToggleBtn.setAttribute('aria-pressed', String(showM && !showW));
    meaningToggleBtn.setAttribute('aria-expanded', String(showM));

    if (wbwToggleBtn) {
      wbwToggleBtn.hidden = !canWbw;
      wbwToggleBtn.innerHTML = ICONS.words + ' <span>' + t('wbwPill') + '</span>';
      wbwToggleBtn.setAttribute('aria-pressed', String(!showM && showW));
      wbwToggleBtn.setAttribute('aria-expanded', String(showW));
    }
    if (studyBothBtn) {
      studyBothBtn.hidden = !(canMeaning && canWbw);
      studyBothBtn.innerHTML = ICONS.both + ' <span>' + t('bothBtn') + '</span>';
      studyBothBtn.setAttribute('aria-pressed', String(showM && showW));
    }

    shlokaMeaningBox.hidden = !(showM || showW);
    shlokaMeaningText.hidden = !showM;
    if (!showM && showW) {
      shlokaMeaningSrc.textContent = t('wbwTitle');
      shlokaMeaningNote.textContent = '';
      shlokaMeaningLang.hidden = false;
      for (const b of mlangBtns) {
        b.setAttribute('aria-pressed', String(b.dataset.mlang === meaningLang));
      }
    }

    wbwChipEls = [];
    if (shlokaWbwSection && shlokaWbwGrid) {
      shlokaWbwSection.hidden = !showW;
      shlokaWbwSection.classList.toggle('alone', !showM);
      const wbwHeadEl = shlokaWbwSection.querySelector<HTMLElement>('.wbw-head');
      if (wbwHeadEl) wbwHeadEl.hidden = !showM;
      if (showW && tuples) {
        if (shlokaWbwTitle) shlokaWbwTitle.textContent = t('wbwTitle');
        const sk = resolveActiveScriptKey(displayScript, lastSingleScript);
        const timed = getWordTimings(index, sk);
        wbwChipEls = renderWbwChips(shlokaWbwGrid, tuples, meaningLang, sk, timed, (tSec) => seekToOffset(tSec));
      } else {
        shlokaWbwGrid.replaceChildren();
      }
    }
  }

  function syncMeaningVisibility(): void {
    syncStudyDrawer();
  }

  function syncWbwDrawer(): void {
    syncStudyDrawer();
  }

  function updateImmersiveArt(i: number): void {
    if (!HAS_ART()) return;
    const src = sectionArtSrc(i);
    immThumb.src = src;
    immAmbient.style.backgroundImage = `url("${src}")`;
    if (src !== immCurrentArtSrc) {
      immCurrentArtSrc = src;
      const incoming = immActiveLayer === 'A' ? immArtB : immArtA;
      const outgoing = immActiveLayer === 'A' ? immArtA : immArtB;
      incoming.onerror = () => {
        incoming.src = './icons/gita-medallion.png';
      };
      incoming.src = src;
      incoming.classList.add('show');
      outgoing.classList.remove('show');
      immActiveLayer = immActiveLayer === 'A' ? 'B' : 'A';
    }
    for (const offset of [1, -1, 2]) {
      const ni = i + offset;
      if (ni >= 0 && ni < sections.length) {
        const psrc = sectionArtSrc(ni);
        if (!immPreloadSet.has(psrc)) {
          immPreloadSet.add(psrc);
          const im = new Image();
          im.src = psrc;
        }
      }
    }
  }

  function renderImmChapterList(): void {
    if (!immChList) return;
    const sk = resolveActiveScriptKey(displayScript, lastSingleScript);
    const hasMean = HAS_MEANING();
    immChSub.textContent = t('immTabAllLabel');
    if (immChMeanBtn) {
      immChMeanBtn.hidden = !hasMean;
      immChMeanBtn.setAttribute('aria-pressed', String(showImmChMeanings));
      immChMeanBtn.textContent = t('immChMeanBtn');
    }
    const frag = document.createDocumentFragment();
    immChapterItems = sections.map((sec, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'imm-ch-item' + (i === index ? ' active' : '');

      const top = document.createElement('div');
      top.className = 'imm-ch-item-top';
      const title = document.createElement('span');
      title.className = 'imm-ch-item-title';
      title.textContent = `${String(i).padStart(2, '0')} · ${secTitle(sec)}`;
      const time = document.createElement('span');
      time.className = 'imm-ch-item-time';
      time.textContent = formatTime(sec.time);
      top.append(title, time);
      btn.append(top);

      const g = groupSectionLines(sec, sk);
      if (g.speaker) {
        const sp = document.createElement('div');
        sp.className = 'imm-ch-speaker' + (sk === 'en' ? ' roman' : sk === 'sa' ? ' deva' : '');
        sp.textContent = g.speaker;
        btn.append(sp);
      }

      const linesWrap = document.createElement('div');
      linesWrap.className = 'imm-ch-lines' + (sk === 'en' ? ' roman' : sk === 'sa' ? ' deva' : '');
      for (const lineText of g.lines) {
        const d = document.createElement('div');
        d.className = 'imm-ch-line';
        d.textContent = lineText;
        linesWrap.append(d);
      }
      btn.append(linesWrap);

      if (displayScript === 'both' && g.saLines.length) {
        const saDiv = document.createElement('div');
        saDiv.className = 'imm-ch-sa';
        saDiv.textContent = g.saLines.join(' ');
        btn.append(saDiv);
      }

      if (showImmChMeanings && hasMean) {
        const m = CHAPTER_INFO.meanings?.[i];
        const useEn = meaningLang === 'en' ? Boolean(m?.en) : !m?.te && Boolean(m?.en);
        const mTxt = useEn ? m?.en : m?.te;
        if (mTxt) {
          const mDiv = document.createElement('div');
          mDiv.className = 'imm-ch-meaning' + (useEn ? ' en' : '');
          mDiv.textContent = mTxt;
          btn.append(mDiv);
        }
      }

      btn.onclick = () => {
        void activate(i, true, 0);
        if (window.innerWidth < 860) {
          setImmSheetTab('shloka');
          toggleImmLyrics(false);
        }
      };
      frag.append(btn);
      return btn;
    });
    immChList.replaceChildren(frag);
  }

  function syncImmChapterActive(): void {
    immChapterItems.forEach((btn, i) => btn.classList.toggle('active', i === index));
  }

  function setImmSheetTab(tab: 'shloka' | 'meaning' | 'chapter'): void {
    if (tab === 'meaning' && !HAS_MEANING()) tab = 'shloka';
    immSheetTab = tab;
    const isMeaning = tab === 'meaning';
    const isChapter = tab === 'chapter';
    immTabShloka.setAttribute('aria-selected', String(tab === 'shloka'));
    immTabMeaning.setAttribute('aria-selected', String(isMeaning));
    immTabChapter.setAttribute('aria-selected', String(isChapter));
    immLyricsPane.hidden = tab !== 'shloka';
    immMeaningPane.hidden = !isMeaning;
    immChapterPane.hidden = !isChapter;
    if (isChapter) {
      renderImmChapterList();
      requestAnimationFrame(() => immChapterItems[index]?.scrollIntoView({ block: 'nearest' }));
    } else {
      immLyricsBody.scrollTop = 0;
    }
    syncImmListButtonState();
  }

  function syncImmListButtonState(): void {
    const isChapterOpen = immSheetTab === 'chapter' && immLyricsCard.classList.contains('expanded');
    immListToggleBtn.setAttribute('aria-pressed', String(isChapterOpen));
  }

  function toggleImmLyrics(forceExpand?: boolean): void {
    const exp =
      typeof forceExpand === 'boolean'
        ? (immLyricsCard.classList.toggle('expanded', forceExpand), forceExpand)
        : immLyricsCard.classList.toggle('expanded');
    immLyricsToggle.setAttribute('aria-expanded', String(exp));
    syncImmListButtonState();
  }

  function renderShloka(section: Section, animDir = 0): void {
    const mainKey = resolveActiveScriptKey(displayScript, lastSingleScript);
    const showBoth = displayScript === 'both';
    const words = getWordTimings(index, mainKey);

    shlokaSpeakerEl.classList.toggle('deva', mainKey === 'sa');
    shlokaSpeakerEl.classList.toggle('roman', mainKey === 'en');
    shlokaSpeakerEl.replaceChildren();
    shlokaLinesEl.classList.toggle('deva', mainKey === 'sa');
    shlokaLinesEl.classList.toggle('roman', mainKey === 'en');
    shlokaLinesEl.classList.remove('anim-next', 'anim-prev');
    if (animDir) {
      void shlokaLinesEl.offsetWidth;
      shlokaLinesEl.classList.add(animDir > 0 ? 'anim-next' : 'anim-prev');
    }
    shlokaLinesEl.replaceChildren();
    miniTrack.classList.toggle('deva', mainKey === 'sa');
    miniTrack.classList.toggle('roman', mainKey === 'en');
    miniTrack.replaceChildren();
    miniTrack.style.transform = 'translate3d(0,0,0)';

    immFloatSpeaker.classList.toggle('deva', mainKey === 'sa');
    immFloatSpeaker.classList.toggle('roman', mainKey === 'en');
    immFloatSpeaker.replaceChildren();
    immFloatLine.replaceChildren();
    immFullShloka.classList.toggle('deva', mainKey === 'sa');
    immFullShloka.classList.toggle('roman', mainKey === 'en');
    immFullShloka.replaceChildren();

    immFloatLinesMap = new Map();
    currentWordEls = [];

    const lineContainers = new Map<number, HTMLDivElement>();
    const immFullLineContainers = new Map<number, HTMLDivElement>();
    let lastLine: number | null = null;

    for (const w of words) {
      const cardEl = document.createElement('span');
      if (!w.isPunct) {
        cardEl.className = 'sword upcoming';
        cardEl.title = t('wordTitle');
        cardEl.onclick = (ev) => {
          const parentLine = cardEl.closest('.shloka-line');
          if (parentLine?.classList.contains('masked') && !parentLine.classList.contains('revealed')) {
            ev.stopPropagation();
            parentLine.classList.add('revealed');
            syncQuizBannerButton();
            return;
          }
          seekToOffset(w.tStart);
        };
      }
      cardEl.textContent = w.text;

      let immFEl: HTMLSpanElement | null = null;
      let immFullEl: HTMLSpanElement | null = null;
      if (HAS_ART()) {
        immFEl = document.createElement('span');
        immFullEl = document.createElement('span');
        immFEl.textContent = w.text;
        immFullEl.textContent = w.text;
        if (!w.isPunct) {
          immFEl.className = 'iword';
          immFEl.onclick = () => seekToOffset(w.tStart);
          immFullEl.className = 'iword';
          immFullEl.onclick = () => seekToOffset(w.tStart);
        }
      }

      if (w.line === -1) {
        if (shlokaSpeakerEl.childNodes.length) shlokaSpeakerEl.append(' ');
        shlokaSpeakerEl.append(cardEl);
        if (HAS_ART()) {
          if (immFloatSpeaker.childNodes.length) immFloatSpeaker.append(' ');
          if (immFEl) immFloatSpeaker.append(immFEl);
          let sp = immFullLineContainers.get(-1);
          if (!sp) {
            sp = document.createElement('div');
            sp.className = 'imm-full-line';
            sp.style.color = '#f0c67a';
            sp.style.fontSize = '0.84em';
            sp.style.fontWeight = '600';
            immFullLineContainers.set(-1, sp);
            immFullShloka.append(sp);
          }
          if (immFullEl) sp.append(immFullEl);
        }
      } else {
        let lc = lineContainers.get(w.line);
        if (!lc) {
          lc = document.createElement('div');
          lc.className = 'shloka-line' + (quizMode ? ' masked' : '');
          if (quizMode) {
            lc.onclick = () => {
              lc!.classList.add('revealed');
              syncQuizBannerButton();
            };
          }
          lineContainers.set(w.line, lc);
          shlokaLinesEl.append(lc);
        }
        lc.append(cardEl);

        if (HAS_ART()) {
          let fl = immFloatLinesMap.get(w.line);
          if (!fl) {
            fl = document.createElement('div');
            fl.className = 'imm-line-group' + (mainKey === 'sa' ? ' deva' : mainKey === 'en' ? ' roman' : '');
            immFloatLinesMap.set(w.line, fl);
            immFloatLine.append(fl);
          }
          if (immFEl) fl.append(immFEl);

          let ffl = immFullLineContainers.get(w.line);
          if (!ffl) {
            ffl = document.createElement('div');
            ffl.className = 'imm-full-line';
            immFullLineContainers.set(w.line, ffl);
            immFullShloka.append(ffl);
          }
          if (immFullEl) ffl.append(immFullEl);
        }
      }

      if (lastLine !== null && w.line !== lastLine && lastLine === -1) {
        const sep = document.createElement('span');
        sep.className = 'mword sep';
        sep.textContent = '·';
        miniTrack.append(sep);
      }
      lastLine = w.line;

      const miniEl = document.createElement('span');
      miniEl.className = w.isPunct ? 'mword sep' : 'mword';
      miniEl.textContent = w.text;
      if (!w.isPunct) {
        miniEl.title = t('wordTitle');
        miniEl.onclick = () => seekToOffset(w.tStart);
      }
      miniTrack.append(miniEl);

      if (!w.isPunct) {
        currentWordEls.push({ word: w, cardEl, miniEl, immFEl, immFullEl });
      }
    }

    shlokaSaSubEl.replaceChildren();
    shlokaSaSubEl.hidden = !showBoth;
    immFloatSa.replaceChildren();
    immFloatSa.hidden = !showBoth;
    immFullSa.replaceChildren();
    immFullSa.hidden = !showBoth;
    if (showBoth) {
      const byLine = new Map<number, string[]>();
      for (const ph of section.phrases || []) {
        const arr = byLine.get(ph.line) || [];
        arr.push(ph.sa);
        byLine.set(ph.line, arr);
      }
      for (const [ln, arr] of byLine.entries()) {
        const txt = ln === -1 ? arr.join(' ') + ':' : arr.join(' ');
        const d = document.createElement('div');
        d.textContent = txt;
        shlokaSaSubEl.append(d);
        if (HAS_ART()) {
          const d2 = document.createElement('div');
          d2.textContent = txt;
          immFullSa.append(d2);
        }
      }
    }

    if (quizToggleBtn) {
      quizToggleBtn.setAttribute('aria-pressed', String(quizMode));
      quizToggleBtn.innerHTML = ICONS.eye + ' <span>' + t('quizBtn') + '</span>';
    }
    if (quizBanner) {
      quizBanner.hidden = !quizMode;
      if (quizHintText) quizHintText.textContent = t('quizHint');
      if (quizRevealAllBtn) quizRevealAllBtn.textContent = t('quizRevealAll');
    }

    updateImmersiveArt(index);
    syncMeaningContent();
    syncMeaningVisibility();
    syncWbwDrawer();
    syncPlaybackUI();
    syncWordAlignment();
  }

  function syncWordAlignment(): void {
    syncPlayerTransport();
    drawWaveform();
    if (!currentWordEls.length) return;
    const elapsed = getElapsedOffset();
    const activeRun = !player.paused || elapsed > 0.15;

    let activeIdx = -1;
    if (activeRun) {
      for (let k = 0; k < currentWordEls.length; k++) {
        const { tStart, tEnd } = currentWordEls[k].word;
        if (elapsed >= tStart && elapsed <= tEnd) {
          activeIdx = k;
          break;
        }
        if (elapsed > tEnd) activeIdx = k;
      }
    }

    for (let k = 0; k < currentWordEls.length; k++) {
      const { cardEl, miniEl, immFEl, immFullEl } = currentWordEls[k];
      const isActive = activeRun && k === activeIdx;
      const isPast = activeRun && k < activeIdx;
      cardEl.classList.toggle('active', isActive);
      cardEl.classList.toggle('past', isPast);
      cardEl.classList.toggle('upcoming', !isActive && !isPast);
      miniEl.classList.toggle('active', isActive);
      miniEl.classList.toggle('past', isPast);
      immFEl?.classList.toggle('active', isActive);
      immFEl?.classList.toggle('past', isPast);
      immFullEl?.classList.toggle('active', isActive);
      immFullEl?.classList.toggle('past', isPast);
    }

    const syncWbwHighlight = (els: HTMLButtonElement[]) => {
      if (!els.length) return;
      const mapped =
        activeIdx >= 0
          ? Math.min(els.length - 1, Math.round((activeIdx / Math.max(1, currentWordEls.length - 1)) * (els.length - 1)))
          : -1;
      els.forEach((chip, ci) => chip.classList.toggle('active', activeRun && ci === mapped));
    };
    if (currentWordEls.length) {
      syncWbwHighlight(wbwChipEls);
      syncWbwHighlight(immWbwChipEls);
    }

    if (HAS_ART() && immFloatLinesMap.size) {
      let targetLine: number | null = null;
      if (activeIdx >= 0) {
        const activeLn = currentWordEls[activeIdx].word.line;
        if (activeLn >= 0) {
          targetLine = activeLn;
        }
      }
      if (targetLine === null) {
        for (const ln of immFloatLinesMap.keys()) {
          if (ln >= 0) {
            targetLine = ln;
            break;
          }
        }
      }
      const activeLineGroup =
        targetLine !== null
          ? getLineRanges(index).find((lr) => lr.lines.includes(targetLine!))?.lines || [targetLine]
          : [];
      for (const [ln, el] of immFloatLinesMap.entries()) {
        el.classList.toggle('is-active-line', activeLineGroup.includes(ln));
      }
      if (!immFloatSa.hidden && targetLine !== null) {
        immFloatSa.textContent = (sections[index].phrases || [])
          .filter((p) => p.line === targetLine)
          .map((p) => p.sa)
          .join(' ');
      }
    }

    const viewW = miniLine.clientWidth;
    const trackW = miniTrack.scrollWidth;
    if (viewW > 0 && trackW > viewW) {
      let targetX = 0;
      if (activeIdx >= 0) {
        const item = currentWordEls[activeIdx];
        const w = item.word;
        const frac = Math.max(0, Math.min(1, (elapsed - w.tStart) / Math.max(0.08, w.tEnd - w.tStart)));
        const anchor = item.miniEl.offsetLeft + item.miniEl.offsetWidth * (0.2 + 0.6 * frac);
        targetX = anchor - viewW * 0.42;
      }
      const maxScroll = Math.max(0, trackW - viewW);
      miniTrack.style.transform = `translate3d(${-Math.max(0, Math.min(maxScroll, targetX)).toFixed(1)}px, 0, 0)`;
    } else {
      miniTrack.style.transform = 'translate3d(0, 0, 0)';
    }
  }

  let wordRaf = 0;
  function wordLoop(): void {
    cancelAnimationFrame(wordRaf);
    syncWordAlignment();
    checkDirectRangeBoundary();
    if (!player.paused && !player.ended && !document.hidden) {
      wordRaf = requestAnimationFrame(wordLoop);
    }
  }

  function syncPlaybackUI(): void {
    const playing = !player.paused && !player.ended;
    const sec = sections[index];
    if (!sec) return;
    const secLbl = secTitle(sec);
    const offset = getElapsedOffset();
    const pausedMid = player.paused && !player.ended && offset > 0.35 && offset < sec.end - sec.time - 0.25;
    const atStart = index === 0;
    const atEnd = index === sections.length - 1;

    soundCard.classList.toggle('playing', playing);
    playHeroBtn.innerHTML = playing ? ICONS.pause : ICONS.play;
    playHeroBtn.setAttribute('aria-label', playing ? t('actPause') : t('actPlay'));
    playHeroBtn.setAttribute('aria-pressed', String(playing));
    muteBtn.innerHTML = player.muted ? ICONS.volOff : ICONS.volOn;
    muteBtn.setAttribute('aria-pressed', String(player.muted));

    rows.forEach(({ row, playBtn, numEl, numLabel }, n) => {
      const isSel = n === index;
      const isPlay = isSel && playing;
      const isPausedMid = isSel && pausedMid;
      const rowLbl = secTitle(sections[n]);
      row.classList.toggle('selected', isSel);
      row.classList.toggle('playing', isPlay);
      row.classList.toggle('paused-mid', isPausedMid);
      numEl.innerHTML = isPlay ? ICONS.eqBars : numLabel;
      playBtn.innerHTML = isPlay ? ICONS.pauseSm : ICONS.playSm;
      playBtn.setAttribute('aria-pressed', String(isPlay));
      if (isPlay) {
        playBtn.setAttribute('aria-label', `${t('actPause')} ${rowLbl}`);
        playBtn.title = t('actPause');
      } else if (isPausedMid) {
        playBtn.setAttribute('aria-label', `${t('actContinue')} ${rowLbl}`);
        playBtn.title = t('actContinue');
      } else {
        playBtn.setAttribute('aria-label', `${t('actPlay')} ${rowLbl}`);
        playBtn.title = t('actPlay');
      }
    });

    prevShlokaBtn.disabled = atStart;
    prevShlokaBtn.title = t('prevShlokaTitle');
    prevShlokaBtn.setAttribute('aria-label', t('prevShlokaTitle'));
    nextShlokaBtn.disabled = atEnd;
    nextShlokaBtn.title = t('nextShlokaTitle');
    nextShlokaBtn.setAttribute('aria-label', t('nextShlokaTitle'));

    document.getElementById('trackTitle')!.textContent = secLbl;
    document.getElementById('stepCount')!.textContent = `${index + 1} / ${sections.length}`;
    nextBtn.disabled = false;
    const nextLabel = atEnd
      ? uiLang === 'te'
        ? CHAPTER_INFO.nextBtnTe
        : CHAPTER_INFO.nextBtnEn
      : window.innerWidth <= 520
        ? t('nextVerseShort')
        : t('nextVerse');
    nextBtn.innerHTML = nextLabel + ICONS.nextArrow;
    miniTitle.textContent = secLbl;
    miniState.textContent = playing ? t('statePlaying') : pausedMid ? t('statePaused') : '';
    miniPlayBtn.innerHTML = playing ? t('miniPauseHtml') : pausedMid ? t('miniContinueHtml') : t('miniPlayHtml');
    miniPrevBtn.disabled = atStart;
    miniPrevBtn.innerHTML = ICONS.chevL;
    miniRestartBtn.innerHTML = ICONS.replay;
    miniNextBtn.disabled = false;
    miniNextBtn.innerHTML = atEnd
      ? `${ICONS.chevR} <span>${uiLang === 'te' ? CHAPTER_INFO.miniNextChTe : CHAPTER_INFO.miniNextChEn}</span>`
      : t('miniNextHtml');
    miniTopBtn.innerHTML = t('miniTopHtml');

    if (HAS_ART()) {
      const stepStr = `${index + 1} / ${sections.length}`;
      immTopKicker.textContent = uiLang === 'te' ? CHAPTER_INFO.cbNumTe : CHAPTER_INFO.cbNumEn;
      immTopSub.textContent = uiLang === 'te' ? CHAPTER_INFO.cbNameTe : CHAPTER_INFO.cbNameEn;
      immTitle.textContent = secLbl;
      immSub.textContent = `${uiLang === 'te' ? CHAPTER_INFO.cbNameTe : CHAPTER_INFO.cbNameEn} · ${stepStr}`;
      immLyricsStep.textContent = stepStr;
      immPlayBtn.innerHTML = playing
        ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>'
        : '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.5 4.8v14.4a1 1 0 0 0 1.5.86l11.5-7.2a1 1 0 0 0 0-1.72L8 3.94a1 1 0 0 0-1.5.86Z"/></svg>';
      immPrevBtn.disabled = atStart;
      immPrevBtn.innerHTML = ICONS.prevTrack;
      immNextBtn.innerHTML = ICONS.nextTrack;
      immLoopBtn.innerHTML = ICONS.loop;
      immLoopBtn.setAttribute('aria-pressed', String(focus));
      immSpeedBtn.textContent = `${Number(player.playbackRate || 1)}×`;
      if (immVoiceBtn) {
        const hasMale = hasVoiceVariant(chapter.slug);
        immVoiceBtn.disabled = !hasMale;
        immVoiceBtn.setAttribute('aria-disabled', String(!hasMale));
        immVoiceBtn.innerHTML = hasMale
          ? `<span>${t(voice === 'female' ? 'voiceFemale' : 'voiceMale')}</span> ${ICONS.refresh}`
          : `<span>${t('voiceFemale')}</span>`;
      }
      immScriptBtn.innerHTML =
        `<span>${displayScript === 'te' ? 'తెలుగు' : displayScript === 'en' ? 'English' : displayScript === 'sa' ? 'संस्कृतम्' : t('bothBtn')}</span> ${ICONS.refresh}`;
      if (immSheetTab === 'chapter') syncImmChapterActive();
    }
    syncMemorizationUI();
    syncPlayerTransport();
  }

  function select(i: number): void {
    index = Math.max(0, Math.min(sections.length - 1, i));
    rows.forEach(({ mainBtn }, n) => mainBtn.setAttribute('aria-current', String(n === index)));
    document.getElementById('trackTitle')!.textContent = secTitle(sections[index]);
    document.getElementById('trackSub')!.textContent = '';
    const dir = pendingAnimDir;
    pendingAnimDir = 0;
    renderShloka(sections[index], dir);
    saveLastPos();
    syncArtPreviews(index);
    syncBookmarkUI();
    syncMediaSession();
    practice.onSectionChange(index);
  }
  window.select = select;

  async function decodeRecording(url = chapterURL): Promise<AudioBuffer> {
    if (decodedBuffers.has(url)) return decodedBuffers.get(url)!;
    if (decodedCache.has(url)) return decodedCache.get(url)!;
    const p = (async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const AC = window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
      const context = new AC(2, 1, 24000);
      const buf = await context.decodeAudioData(await response.arrayBuffer());
      decodedBuffers.set(url, buf);
      return buf;
    })();
    decodedCache.set(url, p);
    try {
      return await p;
    } catch (e) {
      decodedCache.delete(url);
      throw e;
    }
  }

  async function warmDecodedBuffer(url: string): Promise<void> {
    if (location.protocol === 'file:' || decodedBuffers.has(url) || decodedCache.has(url)) return;
    let isCachedLocally = false;
    if ('caches' in window) {
      try {
        isCachedLocally = Boolean(await caches.match(new URL(url, location.href).href, { ignoreSearch: true }));
      } catch {}
    }
    // Decode locally cached audio immediately (both Male & offline Female), while avoiding duplicate full download of uncached streaming Female MP3s
    if (!isCachedLocally && url.includes('/audio/female/') && hasVoiceVariant(chapter.slug)) return;
    void decodeRecording(url).catch(() => {});
  }

  function seekPlayerSafely(targetTime: number, reqId: number): void {
    const safeT = Math.max(0, targetTime);
    let settled = false;
    const apply = () => {
      if (reqId !== revision || settled) return;
      try {
        player.currentTime = safeT;
        if (player.readyState >= 1) settled = true;
      } catch {}
    };
    apply();
    if (!settled) {
      const onMeta = () => {
        if (reqId !== revision) return;
        try {
          if (Math.abs(player.currentTime - safeT) > 0.25) player.currentTime = safeT;
        } catch {}
      };
      player.addEventListener('loadedmetadata', onMeta, { once: true });
    }
  }

  async function activate(i: number, autoplay: boolean, offset: number, preserveRep = false): Promise<void> {
    const request = ++revision;
    if (!preserveRep) {
      repeatIteration = 1;
      activeLineCursor = 0;
    }
    isActivatingPlay = Boolean(autoplay);
    player.pause();
    select(i);
    const sec = sections[index];
    const secDur = Math.max(0.2, sec.end - sec.time);

    const scoped = isScopedClipMode();
    // Determine active [rangeStartRel, rangeEndRel] (whole shloka or active line)
    let rStart = 0;
    let rEnd = secDur;
    let prevLineEnd: number | null = null;
    let nextLineStart: number | null = null;
    if (scoped && repeatUnit === 'line') {
      const lr = getLineRanges(index);
      if (lr.length) {
        const lineIdx = Math.min(activeLineCursor, lr.length - 1);
        const activeR = lr[lineIdx];
        rStart = activeR.start;
        rEnd = activeR.end;
        if (lineIdx > 0) prevLineEnd = lr[lineIdx - 1].end;
        if (lineIdx + 1 < lr.length) nextLineStart = lr[lineIdx + 1].start;
      }
    }
    rangeStartRel = rStart;
    rangeEndRel = rEnd;
    clipBaseOffset = rStart;
    let position = Math.max(0, Math.min(offset, secDur - 0.001));

    try {
      let clip: string | null = null;
      usingDirectRangeFallback = false;
      if (scoped) {
        const readyBuf = decodedBuffers.get(chapterURL);
        if (readyBuf) {
          decodedChapter = Promise.resolve(readyBuf);
          if (repeatUnit === 'line') {
            const wasAtLineStart = Math.abs(offset - rStart) < 0.05;
            const refined = refineLineClipRange(readyBuf, sec.time, secDur, rStart, rEnd, prevLineEnd, nextLineStart);
            rStart = refined.start;
            rEnd = refined.end;
            rangeStartRel = rStart;
            rangeEndRel = rEnd;
            clipBaseOffset = rStart;
            if (wasAtLineStart) position = rStart;
          } else {
            const refined = refineShlokaClipRange(readyBuf, sec.time, secDur, index > 0, index + 1 < sections.length);
            rStart = refined.start;
            rEnd = refined.end;
            rangeStartRel = rStart;
            rangeEndRel = rEnd;
            clipBaseOffset = rStart;
            if (Math.abs(offset) < 0.05) position = rStart;
          }
          clip = makeClip(readyBuf, sec.time + rStart, sec.time + rEnd);
        } else {
          // Stream immediately without waiting 20-60s for full-MP3 network download + decodeAudioData()
          usingDirectRangeFallback = true;
          clipBaseOffset = 0;
          void warmDecodedBuffer(chapterURL);
        }
      }
      const oldClip = currentClip;
      currentClip = clip;
      // Native loop ONLY when focus && repeatCount === 1 && whole-shloka mode && not direct range fallback
      player.loop = focus && !usingDirectRangeFallback && repeatCount === 1 && repeatUnit === 'shloka';
      const targetSrc = clip || chapterURL;
      if (clip || player.getAttribute('src') !== chapterURL) {
        player.src = targetSrc;
      }
      if (oldClip) URL.revokeObjectURL(oldClip);

      if (currentClip && !usingDirectRangeFallback) {
        player.currentTime = Math.max(0, Math.min(rEnd - rStart - 0.05, position - rStart));
      } else {
        const directOff = scoped && repeatUnit === 'line' && position < rStart ? rStart : position;
        seekPlayerSafely(sec.time + directOff, request);
      }

      statusEl.textContent = focus ? t('statusFocus') : t(autoNextCh ? 'statusContNext' : 'statusCont');
      scheduleDirectBoundaryTimer();
      if (autoplay && request === revision && !bookReadMode) await player.play();
    } catch (err) {
      if (request === revision) {
        const offlineFemale = voice === 'female' && hasVoiceVariant(chapter.slug) && !navigator.onLine;
        statusEl.textContent = offlineFemale
          ? t('statusFemaleOffline')
          : (err as Error).name === 'NotAllowedError'
            ? t('statusPressPlay')
            : t('statusErrLoad');
      }
    } finally {
      if (request === revision) isActivatingPlay = false;
      syncPlaybackUI();
      syncWordAlignment();
    }
  }

  function handleRangeCycleComplete(): void {
    const lr = repeatUnit === 'line' ? getLineRanges(index) : [];
    if (repeatIteration < repeatCount) {
      repeatIteration++;
      syncMemorizationUI();
      if (usingDirectRangeFallback) {
        player.currentTime = sections[index].time + rangeStartRel;
      } else {
        player.currentTime = 0;
      }
      player.play().catch(() => {});
      return;
    }

    if (repeatUnit === 'line' && activeLineCursor + 1 < lr.length) {
      activeLineCursor++;
      repeatIteration = 1;
      void activate(index, true, lr[activeLineCursor].start, true);
      return;
    }

    if (repeatUnit === 'line' && repeatCount === 1) {
      if (focus) {
        activeLineCursor = 0;
        repeatIteration = 1;
        void activate(index, true, lr[0]?.start ?? 0, true);
        return;
      }
      if (index + 1 < sections.length) {
        pendingAnimDir = 1;
        void activate(index + 1, true, 0);
      } else if (autoNextCh && CHAPTER_INFO.nextHref && CHAPTER_INFO.nextHref !== 'index.html') {
        void goNextChapter(true);
      } else {
        void activate(0, true, 0);
      }
      return;
    }

    if (repeatUnit === 'line' && repeatCount > 1) {
      // Finished repeating each line N× on THIS shloka -> deselect Line loop, keep current shloka when Focus On
      repeatUnit = 'shloka';
      setRepeatUnit('shloka');
      repeatCount = 1;
      setRepeatCount(1);
      activeLineCursor = 0;
      repeatIteration = 1;
      syncMemorizationUI();
      if (focus) {
        void activate(index, true, 0);
      } else if (index + 1 < sections.length) {
        pendingAnimDir = 1;
        void activate(index + 1, true, 0);
      } else if (autoNextCh && CHAPTER_INFO.nextHref && CHAPTER_INFO.nextHref !== 'index.html') {
        void goNextChapter(true);
      } else {
        void activate(0, true, 0);
      }
      return;
    }

    // Completed all repetitions for this shloka (when repeatUnit === 'shloka')
    if (repeatCount > 1) {
      if (index + 1 < sections.length) {
        pendingAnimDir = 1;
        void activate(index + 1, true, 0);
      } else if (!focus && autoNextCh && CHAPTER_INFO.nextHref && CHAPTER_INFO.nextHref !== 'index.html') {
        void goNextChapter(true);
      } else if (!focus) {
        void activate(0, true, 0);
      } else {
        if (usingDirectRangeFallback) {
          player.pause();
          player.currentTime = sections[index].time + rangeStartRel;
        }
        repeatIteration = 1;
        syncMemorizationUI();
        syncPlaybackUI();
      }
      return;
    }

    if (usingDirectRangeFallback && focus) {
      if (decodedBuffers.has(chapterURL)) {
        void activate(index, true, 0, true);
      } else {
        player.currentTime = sections[index].time + rangeStartRel;
        scheduleDirectBoundaryTimer();
        player.play().catch(() => {});
      }
    }
  }

  async function goNextChapter(autoplayNext = true): Promise<void> {
    const nextHref = CHAPTER_INFO.nextHref || 'index.html';
    if (location.protocol === 'file:' || nextHref === 'index.html') {
      if (autoplayNext && nextHref !== 'index.html') {
        try {
          sessionStorage.setItem('gita_autoplay_next', '1');
        } catch {}
      }
      window.location.href = nextHref;
      return;
    }

    // Seamless Single-Audio-Element SPA Handoff on http:/https: (preserves mobile/lockscreen playback!)
    try {
      const res = await fetch(nextHref);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const dataEl = doc.getElementById('gita-chapter-data');
      if (!dataEl?.textContent) throw new Error('Missing chapter payload');
      const nextChapter = JSON.parse(dataEl.textContent) as ChapterData;

      chapter = nextChapter;
      sections = chapter.sections;
      CHAPTER_INFO = chapter.info;
      waveLevels = decodeWaveInk(chapter.waveInk);
      chapterURL = getAudioUrlForVoice(chapter.slug, chapter.audio, voice);
      decodedChapter = null;
      syncVoiceUI();
      if (!HAS_ART() && immOverlay.classList.contains('open')) closeImmersive();
      phraseTimelinesCache.clear();
      immCurrentArtSrc = '';
      renderVerseGridRows();
      populateMenus();
      history.pushState(
        { file: chapter.file, immOpen: immOverlay.classList.contains('open') },
        '',
        nextHref,
      );
      applyUIMode(uiMode, false);
      await activate(0, autoplayNext, 0);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      if (autoplayNext) {
        try {
          sessionStorage.setItem('gita_autoplay_next', '1');
        } catch {}
      }
      window.location.href = nextHref;
    }
  }

  function goNextOrChapter(): void {
    if (index + 1 < sections.length) void activate(index + 1, true, 0);
    else void goNextChapter(!player.paused || autoNextCh);
  }

  function stepShloka(delta: number, forcePlay: boolean | null = null): void {
    const nextIdx = index + delta;
    if (nextIdx < 0) {
      statusEl.textContent = uiLang === 'te' ? CHAPTER_INFO.toastStartTe : CHAPTER_INFO.toastStartEn;
      return;
    }
    if (nextIdx >= sections.length) {
      statusEl.textContent = uiLang === 'te' ? CHAPTER_INFO.toastEndTe : CHAPTER_INFO.toastEndEn;
      return;
    }
    const keepPlaying = forcePlay !== null ? forcePlay : !player.paused && !player.ended;
    pendingAnimDir = delta;
    void activate(nextIdx, keepPlaying, 0);
  }

  function populateMenus(): void {
    const buildMenu = (menuEl: HTMLElement, cls: string, forReader: boolean) => {
      menuEl.replaceChildren();
      ALL_CHAPTERS.forEach((ch, idx) => {
        if (idx === 1 || idx === 19) {
          const sep = document.createElement('div');
          sep.className = 'top-ch-sep';
          menuEl.appendChild(sep);
        }
        const a = document.createElement('a');
        a.className = cls;
        a.href = forReader ? `${ch.file}?view=read` : ch.file;
        a.setAttribute('role', 'menuitem');
        a.setAttribute('aria-current', String(ch.n === CHAPTER_INFO.num));
        const tag = ch.n === 0 || ch.n === 19 ? ICONS.sparkle : String(ch.n).padStart(2, '0');
        a.innerHTML = `<b>${tag}</b><span>${uiLang === 'te' ? ch.teTitle : ch.enTitle}</span>`;
        menuEl.appendChild(a);
      });
      if (!forReader) {
        const sep = document.createElement('div');
        sep.className = 'top-ch-sep';
        menuEl.appendChild(sep);
        const homeA = document.createElement('a');
        homeA.className = cls;
        homeA.href = 'index.html';
        homeA.setAttribute('role', 'menuitem');
        homeA.innerHTML = `<b>${ICONS.back}</b><span>${t('navHome')}</span>`;
        const fullA = document.createElement('a');
        fullA.className = cls;
        fullA.href = 'reader.html';
        fullA.setAttribute('role', 'menuitem');
        fullA.innerHTML = `<b>${ICONS.book}</b><span>${t('navFullBook')}</span>`;
        menuEl.append(homeA, fullA);
      }
    };

    buildMenu(topChMenu, 'top-ch-opt', false);
    buildMenu(readerChMenu, 'rt-pick-opt', true);

    function railChLabel(ch: (typeof ALL_CHAPTERS)[number], full: boolean): string {
      if (ch.n === 0) return uiLang === 'te' ? (full ? 'గీతా ధ్యాన శ్లోకాలు' : 'ధ్యానం') : full ? 'Dhyana Shlokas' : 'Dhyana';
      if (ch.n === 19) return uiLang === 'te' ? (full ? 'గీతా మాహాత్మ్యము' : 'మాహాత్మ్యం') : full ? 'Gita Mahatmyam' : 'Mahatmyam';
      return uiLang === 'te' ? (full ? `${ch.n}. ${ch.teTitle}` : `అ. ${ch.n}`) : full ? `Ch ${ch.n} · ${ch.enTitle}` : `Ch ${ch.n}`;
    }

    const curPos = ALL_CHAPTERS.findIndex((c) => c.n === CHAPTER_INFO.num);
    const fullNav = window.innerWidth > 680;
    const curCh = ALL_CHAPTERS[curPos];
    if (curCh) topChBtn.innerHTML = '<span>' + railChLabel(curCh, fullNav) + '</span> ' + ICONS.chevD;

    if (railPrevBtn) {
      if (curPos > 0) {
        const pCh = ALL_CHAPTERS[curPos - 1];
        railPrevBtn.hidden = false;
        railPrevBtn.href = bookReadMode ? `${pCh.file}?view=read` : pCh.file;
        railPrevBtn.innerHTML = ICONS.chevL + ' <span>' + railChLabel(pCh, fullNav) + '</span>';
      } else {
        railPrevBtn.hidden = true;
      }
    }
    if (railNextBtn) {
      if (curPos >= 0 && curPos + 1 < ALL_CHAPTERS.length) {
        const nCh = ALL_CHAPTERS[curPos + 1];
        railNextBtn.hidden = false;
        railNextBtn.href = bookReadMode ? `${nCh.file}?view=read` : nCh.file;
        railNextBtn.innerHTML = '<span>' + railChLabel(nCh, fullNav) + '</span> ' + ICONS.chevR;
      } else {
        railNextBtn.hidden = true;
      }
    }

    const rLabel =
      CHAPTER_INFO.num === 0
        ? uiLang === 'te'
          ? CHAPTER_INFO.cbNameTe
          : 'Dhyana Shlokas'
        : CHAPTER_INFO.num === 19
          ? uiLang === 'te'
            ? CHAPTER_INFO.cbNameTe
            : 'Gita Mahatmyam'
          : uiLang === 'te'
            ? `${CHAPTER_INFO.num}. ${CHAPTER_INFO.cbNameTe}`
            : `Ch ${CHAPTER_INFO.num} · ${CHAPTER_INFO.cbNameEn}`;
    readerChBtn.innerHTML = '<span>' + rLabel + '</span> ' + ICONS.chevD;

    // Book Prev/Next chapter footer buttons
    if (curPos > 0) {
      const pCh = ALL_CHAPTERS[curPos - 1];
      bookPrevBtn.hidden = false;
      bookPrevBtn.href = `${pCh.file}?view=read`;
      bookPrevBtn.innerHTML = ICONS.chevL + ' <span>' + (uiLang === 'te' ? pCh.teTitle : pCh.enTitle) + '</span>';
    } else {
      bookPrevBtn.hidden = true;
    }
    if (curPos >= 0 && curPos + 1 < ALL_CHAPTERS.length) {
      const nCh = ALL_CHAPTERS[curPos + 1];
      bookNextBtn.href = bookReadMode ? `${nCh.file}?view=read` : nCh.file;
      bookNextBtn.innerHTML = '<span>' + (uiLang === 'te' ? nCh.teTitle : nCh.enTitle) + '</span> ' + ICONS.chevR;
    } else {
      bookNextBtn.href = 'index.html';
      bookNextBtn.innerHTML = '<span>' + t('bookLibraryLabel') + '</span> ' + ICONS.chevR;
    }
    bookTopBtn.innerHTML = ICONS.up + ' <span>' + t('bookTopLabel') + '</span>';
    rtPrintBtn.innerHTML = ICONS.print + ' <span>' + t('printPdf') + '</span>';
  }

  function setScriptButtonsUI(): void {
    for (const b of scriptBtns) b.setAttribute('aria-pressed', String(b.dataset.script === displayScript));
    for (const b of rscriptBtns) b.setAttribute('aria-pressed', String(b.dataset.script === displayScript));
  }

  function setReadScale(s: number, persist = true): void {
    readScale = Math.max(0.8, Math.min(1.45, Math.round(s * 20) / 20));
    document.documentElement.style.setProperty('--read-scale', readScale.toFixed(2));
    rtFontVal.textContent = Math.round(readScale * 100) + '%';
    if (persist) setSavedReadScale(readScale);
  }

  function syncArtPreviews(i: number): void {
    const hasArt = HAS_ART();
    const src = hasArt ? sectionArtSrc(i) : '';
    const applyFallback = (img: HTMLImageElement) => {
      if (!img.dataset.artFallback) {
        img.dataset.artFallback = '1';
        img.src = './art/ch12/s00.jpg';
      }
    };
    if (pageArtBg) pageArtBg.hidden = !hasArt;
    if (pageArtImg && src) {
      pageArtImg.onerror = () => applyFallback(pageArtImg);
      if (pageArtImg.getAttribute('src') !== src) {
        delete pageArtImg.dataset.artFallback;
        pageArtImg.src = src;
      }
    }
    if (miniThumb) {
      miniThumb.hidden = !hasArt;
      miniThumb.onerror = () => applyFallback(miniThumb);
      if (src && miniThumb.getAttribute('src') !== src) {
        delete miniThumb.dataset.artFallback;
        miniThumb.src = src;
      }
    }
  }

  function syncModeTabsPressed(): void {
    const immActive = immOverlay.classList.contains('open');
    chModeListenBtn.setAttribute('aria-pressed', String(!bookReadMode && !immActive));
    if (chModeArtBtn) {
      chModeArtBtn.hidden = !HAS_ART();
      chModeArtBtn.setAttribute('aria-pressed', String(immActive));
    }
    chModeReadBtn.setAttribute('aria-pressed', String(bookReadMode && !immActive));
  }

  function setBookReadMode(enabled: boolean): void {
    const wasMode = bookReadMode;
    bookReadMode = Boolean(enabled);
    document.body.classList.toggle('book-read-mode', bookReadMode);
    if (bookReadMode && !wasMode) {
      wasPlayingBeforeRead = !player.paused && !player.ended;
      if (wasPlayingBeforeRead) player.pause();
    }
    syncModeTabsPressed();
    readerToolbar.hidden = !bookReadMode;
    bookChapterNav.hidden = false;
    document.getElementById('listHeading')!.textContent = t(bookReadMode ? 'listHeadingRead' : 'listHeading');
    document.getElementById('listSub')!.textContent = t(bookReadMode ? 'listSubRead' : 'listSub');
    renderReadView();
    updateMiniBarVisibility();
    populateMenus();
    saveLastPos();
    if (!bookReadMode && wasMode && wasPlayingBeforeRead) {
      wasPlayingBeforeRead = false;
      toggleActivePlayback();
      requestAnimationFrame(updateMiniBarVisibility);
    }
  }

  function applyUIMode(mode: UiMode, persist = true): void {
    if (!MODES[mode]) mode = 'en-te';
    uiMode = mode;
    uiLang = MODES[mode].ui;
    displayScript = MODES[mode].script;
    lastSingleScript = displayScript === 'en' ? 'en' : 'te';
    meaningLang = mode === 'en-en' ? 'en' : 'te';
    if (persist) setSavedUiMode(mode);

    document.documentElement.lang = uiLang === 'te' ? 'te' : 'en';
    document.title = uiLang === 'te' ? CHAPTER_INFO.docTitleTe : CHAPTER_INFO.docTitleEn;
    document.getElementById('brandTitle')!.textContent = t('brandTitle');
    document.getElementById('brandSub')!.textContent = uiLang === 'te' ? CHAPTER_INFO.brandSubTe : CHAPTER_INFO.brandSubEn;
    const backEl = document.getElementById('backLink')!;
    backEl.innerHTML = ICONS.back + ' <span>' + (window.innerWidth <= 600 ? t('backLinkShort') : t('backLink')) + '</span>';
    langBtnLabel.textContent = MODES[mode].pill;
    document.getElementById('langMenuHead')!.textContent = t('langMenuHead');
    for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
      const k = el.getAttribute('data-i18n') as keyof (typeof I18N_BASE)['en'];
      const val = k ? I18N_BASE[uiLang][k] : '';
      if (typeof val === 'string') el.textContent = val;
    }
    for (const opt of langOpts) opt.setAttribute('aria-checked', String(opt.dataset.mode === mode));

    document.getElementById('cbNum')!.textContent = uiLang === 'te' ? CHAPTER_INFO.cbNumTe : CHAPTER_INFO.cbNumEn;
    document.getElementById('cbName')!.textContent = uiLang === 'te' ? CHAPTER_INFO.cbNameTe : CHAPTER_INFO.cbNameEn;
    document.getElementById('heroTitle')!.innerHTML = uiLang === 'te' ? CHAPTER_INFO.heroHtmlTe : CHAPTER_INFO.heroHtmlEn;
    document.getElementById('heroDesc')!.textContent = uiLang === 'te' ? CHAPTER_INFO.heroDescTe : CHAPTER_INFO.heroDescEn;
    document.getElementById('heroVerses')!.innerHTML =
      ICONS.book + ' <b>' + (uiLang === 'te' ? CHAPTER_INFO.versesTextTe : CHAPTER_INFO.versesTextEn) + '</b>';
    document.getElementById('heroDur')!.innerHTML =
      ICONS.clock + ' ' + (uiLang === 'te' ? CHAPTER_INFO.durTextTe : CHAPTER_INFO.durTextEn);
    document.getElementById('cardKicker')!.textContent = uiLang === 'te' ? CHAPTER_INFO.kickerTe : CHAPTER_INFO.kickerEn;
    document.getElementById('scriptBothBtn')!.textContent = t('bothBtn');
    const rBoth = document.getElementById('rScriptBothBtn');
    if (rBoth) rBoth.textContent = t('bothBtn');
    document.getElementById('shlokaHint')!.innerHTML = t('shlokaHintHtml');
    document.getElementById('speedLabel')!.textContent = t('speedLabel');
    syncVoiceUI();
    const memLbl = document.getElementById('repeatLabel');
    if (memLbl) memLbl.textContent = t('repeatLabel');
    loopBtn.innerHTML = focus ? t('loopOnHtml') : t('loopOffHtml');
    statusEl.textContent = focus ? t('statusFocus') : t(autoNextCh ? 'statusContNext' : 'statusCont');

    document.getElementById('practiceKicker')!.textContent = t('practiceKicker');
    document.getElementById('practiceHint')!.textContent = t('practiceHint');
    document.getElementById('uploadLabelText')!.textContent = t('uploadLabel');
    document.getElementById('mCadenceLbl')!.textContent = t('mCadence');
    document.getElementById('mAcousticLbl')!.textContent = t('mAcoustic');
    document.getElementById('mMelodyLbl')!.textContent = t('mMelody');
    document.getElementById('legRef')!.innerHTML = '<i style="background:#36473c"></i>' + t('legRef');
    document.getElementById('legUsr')!.innerHTML = '<i style="background:#bf6b28"></i>' + t('legUsr');
    document.getElementById('legPitch')!.innerHTML = '<i style="background:#733c4e"></i>' + t('legPitch');
    document.getElementById('playRefBtn')!.innerHTML = t('playRefHtml');
    document.getElementById('playMineBtn')!.innerHTML = t('playMineHtml');
    document.getElementById('playBothBtn')!.innerHTML = t('playBothHtml');
    practice.updateLanguage(uiLang);

    chModeListenBtn.innerHTML = ICONS.headphones + ' <span>' + t('modeListenBtn') + '</span>';
    if (chModeArtBtn) {
      chModeArtBtn.hidden = !HAS_ART();
      chModeArtBtn.innerHTML = ICONS.image + ' <span>' + t('modeArtBtn') + '</span>';
    }
    chModeReadBtn.innerHTML = ICONS.book + ' <span>' + t('modeReadBtn') + '</span>';
    document.getElementById('listHeading')!.textContent = t(bookReadMode ? 'listHeadingRead' : 'listHeading');
    document.getElementById('listSub')!.textContent = t(bookReadMode ? 'listSubRead' : 'listSub');
    document.getElementById('listYogaTag')!.textContent =
      uiLang === 'te' ? CHAPTER_INFO.brandSubTe : CHAPTER_INFO.brandSubEn;
    document.getElementById('footerLeft')!.textContent =
      uiLang === 'te' ? CHAPTER_INFO.footerTe : CHAPTER_INFO.footerEn;
    document.getElementById('footerRight')!.textContent = t('footerRight');

    miniBar.classList.toggle('has-art', HAS_ART());
    syncArtPreviews(index);
    syncModeTabsPressed();
    if (miniExpandChip) miniExpandChip.textContent = HAS_ART() ? t('miniExpandText') : '';
    if (!immCloseBtn.innerHTML) immCloseBtn.innerHTML = ICONS.chevD;
    if (!immListToggleBtn.innerHTML) immListToggleBtn.innerHTML = ICONS.lyrics;
    if (!immLyricsChev.innerHTML) immLyricsChev.innerHTML = ICONS.chevU;
    immLyricsLabel.textContent = t('immLyricsLabel');
    immHintBar.textContent = t('immHint');
    immTabBar.hidden = false;
    immLyricsLabel.hidden = true;
    immTabShloka.textContent = t('immTabShloka');
    immTabMeaning.hidden = !(HAS_MEANING() || HAS_WBW());
    immTabMeaning.textContent = t('immTabMeaning');
    immTabChapter.textContent = t('immTabAll');
    immTabChapter.setAttribute('aria-label', t('immTabAllLabel'));
    immTabChapter.title = t('immTabAllLabel');

    document.getElementById('rtScriptLbl')!.textContent = t('rtScriptLbl');
    document.getElementById('rtMeanLbl')!.textContent = t('rtMeanLbl');
    const rtLangLblEl = document.getElementById('rtLangLbl');
    if (rtLangLblEl) rtLangLblEl.textContent = t('rtLangLbl');
    if (shlokaNoteInput) shlokaNoteInput.placeholder = t('notePlaceholder');
    if (shlokaNoteSaveBtn) shlokaNoteSaveBtn.textContent = t('noteSave');

    populateMenus();
    setScriptButtonsUI();
    refreshVerseRows();
    applyTheme(document.documentElement.dataset.theme === 'dark', false);
    syncSleepUI();
    syncBookmarkUI();
    renderShloka(sections[index]);
    syncMediaSession();
  }
  window.applyUIMode = applyUIMode;

  function updateMiniBarVisibility(): void {
    if (!shlokaBox || bookReadMode) {
      miniBar.classList.remove('visible');
      return;
    }
    const playing = !player.paused && !player.ended;
    const rect = shlokaBox.getBoundingClientRect();
    const scrolledPastTop = rect.bottom < 12;
    const offBottomWhilePlaying = playing && rect.top > window.innerHeight - 24;
    const show = scrolledPastTop || offBottomWhilePlaying;
    miniBar.classList.toggle('visible', show);
    if (show) syncWordAlignment();
  }
  window.updateMiniBarVisibility = updateMiniBarVisibility;

  let immPushedHistory = false;
  function openImmersive(): void {
    if (!HAS_ART()) return;
    if (!immOverlay.classList.contains('open') && !immPushedHistory) {
      try {
        history.pushState({ ...(history.state || {}), immOpen: true }, '', location.href);
        immPushedHistory = true;
      } catch {}
    }
    updateImmersiveArt(index);
    syncPlaybackUI();
    syncWordAlignment();
    setImmSheetTab('shloka');
    toggleImmLyrics(false);
    immOverlay.hidden = false;
    immOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('imm-open');
    void immOverlay.offsetWidth;
    immOverlay.classList.add('open');
    syncModeTabsPressed();
  }

  function closeImmersiveDom(): void {
    immOverlay.classList.remove('open');
    immOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('imm-open');
    syncModeTabsPressed();
    window.setTimeout(() => {
      if (!immOverlay.classList.contains('open')) immOverlay.hidden = true;
    }, 240);
  }

  function closeImmersive(): void {
    if (immPushedHistory) {
      immPushedHistory = false;
      try {
        history.back();
        // Fallback in case browser/file:// skips popstate
        window.setTimeout(() => {
          if (immOverlay.classList.contains('open')) closeImmersiveDom();
        }, 120);
        return;
      } catch {}
    }
    closeImmersiveDom();
  }

  window.addEventListener('popstate', (e) => {
    const st = e.state as { immOpen?: boolean } | null;
    if (immOverlay.classList.contains('open') && !st?.immOpen) {
      immPushedHistory = false;
      closeImmersiveDom();
    }
  });

  function closeAllMenus(): void {
    langMenu.classList.remove('open');
    langBtn.setAttribute('aria-expanded', 'false');
    topChMenu.classList.remove('open');
    topChBtn.setAttribute('aria-expanded', 'false');
    readerChMenu.classList.remove('open');
    readerChBtn.setAttribute('aria-expanded', 'false');
  }

  // Practice Studio instance
  const practice: PracticeController = initPracticeStudio({
    player,
    getSection: () => sections[index],
    getDecodedChapter: () => {
      decodedChapter ??= decodeRecording(chapterURL);
      return decodedChapter;
    },
    getActiveRange: () => {
      const sec = sections[index];
      if (repeatUnit === 'line') {
        const lr = getLineRanges(index);
        if (lr.length) {
          const lineIdx = Math.min(activeLineCursor, lr.length - 1);
          const r = lr[lineIdx];
          return { startSec: sec.time + r.start, endSec: sec.time + r.end, label: `${sec.label} · Line ${lineIdx + 1}`, isLine: true };
        }
      }
      return { startSec: sec.time, endSec: sec.end, label: sec.label, isLine: false };
    },
    getVerseOnlyStart: () => {
      const sec = sections[index];
      if (!sec || !(sec.phrases || []).some((p) => p.line === -1)) return null;
      const firstNonNeg = getWordTimings(index, 'te').find((w) => !w.isPunct && w.line >= 0);
      return firstNonNeg ? sec.time + Math.max(0, firstNonNeg.tStart - 0.04) : null;
    },
    getUiLang: () => uiLang,
    getLabels: () => ({
      recIdle: t('recIdle'),
      recStop: t('recStop'),
      practiceReady: t('practiceReady'),
    }),
    formatTime,
  });

  // Wire UI Events
  for (const btn of scriptBtns) {
    btn.onclick = () => {
      displayScript = (btn.dataset.script || 'te') as DisplayScript;
      if (displayScript === 'te' || displayScript === 'en') lastSingleScript = displayScript;
      setScriptButtonsUI();
      refreshVerseRows();
      renderShloka(sections[index]);
    };
  }
  for (const btn of rscriptBtns) {
    btn.onclick = () => {
      displayScript = (btn.dataset.script || 'te') as DisplayScript;
      if (displayScript === 'te' || displayScript === 'en') lastSingleScript = displayScript;
      setScriptButtonsUI();
      refreshVerseRows();
      renderShloka(sections[index]);
    };
  }
  function syncVoiceUI(): void {
    const hasMale = hasVoiceVariant(chapter.slug);
    if (voiceLabelEl) voiceLabelEl.textContent = t('voiceLabel');
    for (const b of voiceBtns) {
      const v = b.dataset.voice === 'female' ? 'female' : 'male';
      b.textContent = t(v === 'female' ? 'voiceFemale' : 'voiceMale');
      if (!hasMale && v === 'male') {
        b.disabled = true;
        b.setAttribute('aria-disabled', 'true');
        b.setAttribute('aria-pressed', 'false');
        b.title = t('voiceMaleUnavailable');
      } else {
        b.disabled = false;
        b.removeAttribute('aria-disabled');
        b.removeAttribute('title');
        b.setAttribute('aria-pressed', String(!hasMale ? v === 'female' : v === voice));
      }
    }
    if (voiceNoteEl) {
      voiceNoteEl.textContent = !hasMale ? t('voiceCompanionNote') : '';
      voiceNoteEl.title = !hasMale ? t('voiceMaleUnavailable') : '';
    }
    if (immVoiceBtn) {
      immVoiceBtn.disabled = !hasMale;
      immVoiceBtn.setAttribute('aria-disabled', String(!hasMale));
      immVoiceBtn.innerHTML = hasMale
        ? `<span>${t(voice === 'female' ? 'voiceFemale' : 'voiceMale')}</span> ${ICONS.refresh}`
        : `<span>${t('voiceFemale')}</span>`;
    }
  }

  function applyVoiceChoice(nextVoice: VoiceGender): void {
    if (!hasVoiceVariant(chapter.slug)) return;
    const nextUrl = getAudioUrlForVoice(chapter.slug, chapter.audio, nextVoice);
    voice = nextVoice;
    setSavedVoice(voice);
    syncVoiceUI();
    if (nextUrl !== chapterURL) {
      const wasPlaying = !player.paused && !player.ended;
      const curOffset = getElapsedOffset();
      player.pause();
      if (currentClip) {
        URL.revokeObjectURL(currentClip);
        currentClip = null;
      }
      decodedChapter = null;
      chapterURL = nextUrl;
      usingDirectRangeFallback = false;
      player.src = nextUrl;
      showToast(t(voice === 'female' ? 'voiceToastFemale' : 'voiceToastMale'));
      void activate(index, wasPlaying, curOffset, true);
    } else {
      showToast(t(voice === 'female' ? 'voicePrefSavedFemale' : 'voicePrefSavedMale'));
    }
  }

  for (const btn of voiceBtns) {
    btn.onclick = () => applyVoiceChoice(btn.dataset.voice === 'female' ? 'female' : 'male');
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.speed-choice')) {
    btn.onclick = () => {
      const val = parseFloat(btn.value || '1');
      player.defaultPlaybackRate = val;
      player.playbackRate = val;
      for (const sb of document.querySelectorAll<HTMLButtonElement>('.speed-choice')) {
        sb.setAttribute('aria-pressed', String(sb === btn));
      }
      syncPlaybackUI();
    };
  }
  function applyListenStudyMode(target: 'meaning' | 'words' | 'both'): void {
    const m = CHAPTER_INFO.meanings?.[index];
    const canM = HAS_MEANING() && Boolean(m && (m.te || m.en));
    const tuples = chapter.words?.[index];
    const canW = Array.isArray(tuples) && tuples.length > 0;
    const curM = showMeaning && canM;
    const curW = showWbw && canW;
    if (target === 'meaning') {
      if (!canM) return;
      if (curM && !curW) {
        showMeaning = false;
        showWbw = false;
      } else {
        showMeaning = true;
        showWbw = false;
      }
    } else if (target === 'words') {
      if (!canW) return;
      if (!curM && curW) {
        showMeaning = false;
        showWbw = false;
      } else {
        showMeaning = false;
        showWbw = true;
      }
    } else {
      if (curM && curW) {
        showMeaning = false;
        showWbw = false;
      } else {
        showMeaning = canM;
        showWbw = canW;
      }
    }
    setSavedShowMeaning(showMeaning);
    setSavedShowWbw(showWbw);
    syncMeaningContent();
    syncStudyDrawer();
  }

  for (const b of repBtns) {
    b.onclick = () => {
      if (b.disabled) return;
      const clicked = (parseInt(b.dataset.rep || '3', 10) || 3) as RepeatCount;
      const val = (repeatCount === clicked ? 1 : clicked) as RepeatCount;
      repeatCount = val;
      setRepeatCount(val);
      if (repeatUnit === 'line') {
        activeLineCursor = 0;
        repeatIteration = 1;
      }
      const playing = !player.paused;
      void activate(index, playing, repeatUnit === 'line' ? 0 : getElapsedOffset());
    };
  }
  if (repIncBtn) {
    repIncBtn.onclick = () => {
      const val = (repeatCount < 3 ? 3 : Math.min(99, repeatCount + 1)) as RepeatCount;
      repeatCount = val;
      setRepeatCount(val);
      if (repeatUnit === 'line') {
        activeLineCursor = 0;
        repeatIteration = 1;
      }
      const playing = !player.paused;
      void activate(index, playing, repeatUnit === 'line' ? 0 : getElapsedOffset());
    };
  }
  if (repLineBtn) {
    repLineBtn.onclick = () => {
      repeatUnit = repeatUnit === 'line' ? 'shloka' : 'line';
      setRepeatUnit(repeatUnit);
      activeLineCursor = 0;
      repeatIteration = 1;
      if (repeatUnit === 'line' && repeatCount < 3) {
        repeatCount = 3;
        setRepeatCount(3);
      } else if (repeatUnit === 'shloka') {
        repeatCount = 1;
        setRepeatCount(1);
      }
      const playing = !player.paused;
      void activate(index, playing, 0);
    };
  }
  if (autoChBtn) {
    autoChBtn.onclick = () => {
      if (focus) {
        showToast(t('autoNextNeedFocusOff'));
        return;
      }
      autoNextCh = !autoNextCh;
      setAutoNextChapter(autoNextCh);
      syncMemorizationUI();
      statusEl.textContent = t(autoNextCh ? 'statusContNext' : 'statusCont');
      showToast(t(autoNextCh ? 'autoNextOnTip' : 'autoNextOffTip'));
    };
  }

  meaningToggleBtn.onclick = () => applyListenStudyMode('meaning');
  if (wbwToggleBtn) {
    wbwToggleBtn.onclick = () => applyListenStudyMode('words');
  }
  if (studyBothBtn) {
    studyBothBtn.onclick = () => applyListenStudyMode('both');
  }
  for (const b of rtStudyBtns) {
    b.onclick = () => {
      const mode = b.dataset.rstudy;
      if (mode === 'off') {
        showReadMeanings = false;
        showWbw = false;
      } else if (mode === 'meaning') {
        showReadMeanings = true;
        showWbw = false;
      } else if (mode === 'words') {
        showReadMeanings = false;
        showWbw = true;
      } else if (mode === 'both') {
        showReadMeanings = true;
        showWbw = true;
      }
      setSavedReadMeanings(showReadMeanings);
      setSavedShowWbw(showWbw);
      syncMeaningContent();
      syncStudyDrawer();
      renderReadView();
    };
  }
  if (quizToggleBtn) {
    quizToggleBtn.onclick = () => {
      quizMode = !quizMode;
      renderShloka(sections[index]);
    };
  }
  function syncQuizBannerButton(): void {
    if (!quizRevealAllBtn || !quizMode) return;
    const masked = [...shlokaLinesEl.querySelectorAll('.shloka-line.masked')];
    const anyHidden = masked.some((ln) => !ln.classList.contains('revealed'));
    quizRevealAllBtn.textContent = t(anyHidden ? 'quizRevealAll' : 'quizHideAll');
  }

  if (quizRevealAllBtn) {
    quizRevealAllBtn.onclick = () => {
      const masked = [...shlokaLinesEl.querySelectorAll('.shloka-line.masked')];
      const anyHidden = masked.some((ln) => !ln.classList.contains('revealed'));
      for (const ln of masked) {
        ln.classList.toggle('revealed', anyHidden);
      }
      syncQuizBannerButton();
    };
  }

  for (const b of mlangBtns) {
    b.onclick = (e) => {
      e.stopPropagation();
      meaningLang = b.dataset.mlang === 'en' ? 'en' : 'te';
      syncMeaningContent();
      syncStudyDrawer();
      if (bookReadMode && (showReadMeanings || showWbw)) renderReadView();
      if (immSheetTab === 'chapter' && showImmChMeanings) renderImmChapterList();
    };
  }
  chModeListenBtn.onclick = () => setBookReadMode(false);
  if (chModeArtBtn) {
    chModeArtBtn.onclick = () => {
      if (bookReadMode) setBookReadMode(false);
      openImmersive();
    };
  }
  chModeReadBtn.onclick = () => setBookReadMode(true);
  for (const b of rmoptBtns) {
    b.onclick = () => {
      if (!showReadMeanings && !showWbw) return;
      meaningLang = b.dataset.mopt === 'en' ? 'en' : 'te';
      syncMeaningContent();
      syncStudyDrawer();
      renderReadView();
    };
  }

  topChBtn.onclick = (e) => {
    e.stopPropagation();
    const isOpen = topChMenu.classList.toggle('open');
    topChBtn.setAttribute('aria-expanded', String(isOpen));
    langMenu.classList.remove('open');
    langBtn.setAttribute('aria-expanded', 'false');
    readerChMenu.classList.remove('open');
    readerChBtn.setAttribute('aria-expanded', 'false');
  };
  readerChBtn.onclick = (e) => {
    e.stopPropagation();
    const isOpen = readerChMenu.classList.toggle('open');
    readerChBtn.setAttribute('aria-expanded', String(isOpen));
    langMenu.classList.remove('open');
    langBtn.setAttribute('aria-expanded', 'false');
    topChMenu.classList.remove('open');
    topChBtn.setAttribute('aria-expanded', 'false');
  };
  themeBtn.onclick = () => applyTheme(document.documentElement.dataset.theme !== 'dark', true);
  shlokaSaveBtn.onclick = toggleCurrentBookmark;
  immSaveBtn.onclick = toggleCurrentBookmark;
  shlokaShareBtn.onclick = () => void shareCurrentVerse();
  immShareBtn.onclick = () => void shareCurrentVerse();
  if (shlokaNoteBtn && shlokaNoteBox && shlokaNoteInput && shlokaNoteSaveBtn) {
    shlokaNoteBtn.onclick = () => {
      noteEditorOpen = !noteEditorOpen;
      shlokaNoteBox.hidden = !noteEditorOpen;
      if (noteEditorOpen) {
        const key = `${CHAPTER_INFO.num}:${index}`;
        const bm = getBookmarks().find((b) => b && b.key === key);
        shlokaNoteInput.value = bm?.note || '';
        shlokaNoteInput.focus();
      }
      syncBookmarkUI();
    };
    shlokaNoteSaveBtn.onclick = () => {
      upsertBookmarkWithNote(makeBookmarkObject(index), shlokaNoteInput.value);
      noteEditorOpen = false;
      shlokaNoteBox.hidden = true;
      syncBookmarkUI();
      showToast(t('noteSaved'));
    };
  }
  sleepBtn.onclick = cycleSleepTimer;

  langBtn.onclick = (e) => {
    e.stopPropagation();
    const isOpen = langMenu.classList.toggle('open');
    langBtn.setAttribute('aria-expanded', String(isOpen));
    topChMenu.classList.remove('open');
    topChBtn.setAttribute('aria-expanded', 'false');
    readerChMenu.classList.remove('open');
    readerChBtn.setAttribute('aria-expanded', 'false');
  };
  for (const opt of langOpts) {
    opt.onclick = (e) => {
      e.stopPropagation();
      const chosen = (opt.dataset.mode || 'en-te') as UiMode;
      applyUIMode(chosen, true);
      closeAllMenus();
      showToast(t('toastSaved')(MODES[chosen].pill));
    };
  }

  document.addEventListener('click', (e) => {
    const tgt = e.target as Node | null;
    if (
      tgt &&
      !langMenu.contains(tgt) &&
      tgt !== langBtn &&
      !topChMenu.contains(tgt) &&
      !topChBtn.contains(tgt) &&
      !readerChMenu.contains(tgt) &&
      !readerChBtn.contains(tgt)
    ) {
      closeAllMenus();
    }
  });

  rtFontDownBtn.onclick = () => setReadScale(readScale - 0.1);
  rtFontUpBtn.onclick = () => setReadScale(readScale + 0.1);
  rtPrintBtn.onclick = () => window.print();
  bookTopBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  prevShlokaBtn.onclick = () => stepShloka(-1);
  nextShlokaBtn.onclick = () => stepShloka(1);
  miniPrevBtn.onclick = () => stepShloka(-1);
  miniNextBtn.onclick = goNextOrChapter;
  miniPlayBtn.onclick = toggleActivePlayback;
  miniRestartBtn.onclick = () => void activate(index, true, 0);
  miniTopBtn.onclick = () => soundCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  nextBtn.onclick = goNextOrChapter;
  loopBtn.onclick = () => {
    const offset = getElapsedOffset();
    const playing = !player.paused;
    focus = !focus;
    if (!focus) {
      repeatUnit = 'shloka';
      setRepeatUnit('shloka');
      repeatCount = 1;
      setRepeatCount(1);
      activeLineCursor = 0;
      repeatIteration = 1;
    }
    loopBtn.setAttribute('aria-pressed', String(focus));
    loopBtn.innerHTML = focus ? t('loopOnHtml') : t('loopOffHtml');
    syncMemorizationUI();
    void activate(index, playing, offset);
  };

  miniInfoEl.onclick = () => {
    if (HAS_ART()) openImmersive();
  };
  immCloseBtn.onclick = closeImmersive;
  immPlayBtn.onclick = toggleActivePlayback;
  immPrevBtn.onclick = () => stepShloka(-1);
  immNextBtn.onclick = goNextOrChapter;
  immLoopBtn.onclick = () => loopBtn.click();
  immLyricsToggle.onclick = () => toggleImmLyrics();
  immListToggleBtn.onclick = () => {
    const isChapterOpen = immSheetTab === 'chapter' && immLyricsCard.classList.contains('expanded');
    if (isChapterOpen) {
      setImmSheetTab('shloka');
      toggleImmLyrics(false);
    } else {
      setImmSheetTab('chapter');
      toggleImmLyrics(true);
    }
  };
  immTabShloka.onclick = () => setImmSheetTab('shloka');
  immTabMeaning.onclick = () => {
    setImmSheetTab('meaning');
    toggleImmLyrics(true);
  };
  immTabChapter.onclick = () => {
    setImmSheetTab('chapter');
    toggleImmLyrics(true);
  };
  immChMeanBtn.onclick = () => {
    showImmChMeanings = !showImmChMeanings;
    setSavedImmChMeanings(showImmChMeanings);
    renderImmChapterList();
  };
  if (immVoiceBtn) {
    immVoiceBtn.onclick = () => applyVoiceChoice(voice === 'female' ? 'male' : 'female');
  }
  immSpeedBtn.onclick = () => {
    const rates = [0.75, 1, 1.25];
    const cur = Number(player.playbackRate || 1);
    const nxt = rates[(rates.findIndex((r) => Math.abs(r - cur) < 0.05) + 1) % rates.length];
    player.defaultPlaybackRate = nxt;
    player.playbackRate = nxt;
    syncPlaybackUI();
  };
  immScriptBtn.onclick = () => {
    const order: DisplayScript[] = ['te', 'en', 'sa', 'both'];
    const nxt = order[(order.indexOf(displayScript) + 1) % order.length];
    document.querySelector<HTMLButtonElement>(`.script-btn[data-script="${nxt}"]`)?.click();
  };

  // Swipe gestures on Shloka card & Immersive zone
  let swipeTouch: { x: number; y: number; t: number } | null = null;
  shlokaBox.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || (e.target as HTMLElement).closest('button, .script-toggle, .meaning-box, .wbw-panel, .note-box')) {
        swipeTouch = null;
        return;
      }
      swipeTouch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
    },
    { passive: true },
  );
  shlokaBox.addEventListener(
    'touchend',
    (e) => {
      if (!swipeTouch || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - swipeTouch.x;
      const dy = e.changedTouches[0].clientY - swipeTouch.y;
      const dt = Date.now() - swipeTouch.t;
      swipeTouch = null;
      if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.55 && dt < 750) stepShloka(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
  shlokaBox.addEventListener('touchcancel', () => { swipeTouch = null; }, { passive: true });
  shlokaBox.addEventListener('dblclick', (e) => {
    if ((e.target as HTMLElement).closest('.sword, .mword, button, .script-toggle, .meaning-box, .wbw-panel, .note-box')) return;
    const rect = shlokaBox.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.35) stepShloka(-1);
    else if (relX > 0.65) stepShloka(1);
  });

  let immSwipe: { x: number; y: number; t: number; via: 'touch' | 'ptr'; id?: number } | null = null;
  const finishImmSwipe = (endX: number, endY: number) => {
    if (!immSwipe) return;
    const dx = endX - immSwipe.x;
    const dy = endY - immSwipe.y;
    const dt = Date.now() - immSwipe.t;
    immSwipe = null;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.35 && dt < 900) {
      stepShloka(dx < 0 ? 1 : -1);
    }
  };
  immOverlay.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1 || (e.target as HTMLElement).closest('button, a, input, .imm-seek, .imm-tab-bar, .mlang-toggle')) {
        immSwipe = null;
        return;
      }
      immSwipe = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), via: 'touch' };
    },
    { passive: true },
  );
  window.addEventListener(
    'touchend',
    (e) => {
      if (!immSwipe || immSwipe.via !== 'touch' || !e.changedTouches.length) return;
      finishImmSwipe(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    },
    { passive: true },
  );
  window.addEventListener('touchcancel', () => {
    if (immSwipe?.via === 'touch') immSwipe = null;
  }, { passive: true });
  immOverlay.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || (e.target as HTMLElement).closest('button, a, input, .imm-seek, .imm-tab-bar, .mlang-toggle')) {
      return;
    }
    immSwipe = { x: e.clientX, y: e.clientY, t: Date.now(), via: 'ptr', id: e.pointerId };
  });
  window.addEventListener('pointerup', (e) => {
    if (!immSwipe || immSwipe.via !== 'ptr' || (immSwipe.id !== undefined && e.pointerId !== immSwipe.id)) return;
    finishImmSwipe(e.clientX, e.clientY);
  });
  window.addEventListener('pointercancel', () => {
    if (immSwipe?.via === 'ptr') immSwipe = null;
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllMenus();
      if (immOverlay.classList.contains('open')) closeImmersive();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (/INPUT|TEXTAREA|SELECT|AUDIO/.test(tag)) return;
    if (e.key === ' ' && immOverlay.classList.contains('open')) {
      e.preventDefault();
      toggleActivePlayback();
      return;
    }
    if (e.key === 'ArrowLeft') stepShloka(-1);
    else if (e.key === 'ArrowRight') stepShloka(1);
  });

  // Scroll + Playback listeners
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(updateMiniBarVisibility, { threshold: [0, 0.1] }).observe(shlokaBox);
  }
  window.addEventListener('scroll', updateMiniBarVisibility, { passive: true });
  for (const ev of ['play', 'pause', 'ended']) player.addEventListener(ev, updateMiniBarVisibility);
  for (const ev of ['play', 'pause', 'ended', 'seeked', 'loadedmetadata', 'ratechange']) {
    player.addEventListener(ev, () => {
      syncPlaybackUI();
      syncMediaSession();
      scheduleDirectBoundaryTimer();
      wordLoop();
    });
  }
  player.addEventListener('error', () => {
    if (voice === 'female' && hasVoiceVariant(chapter.slug) && !navigator.onLine) {
      statusEl.textContent = t('statusFemaleOffline');
    } else {
      statusEl.textContent = t('statusErrLoad');
    }
    syncPlaybackUI();
  });

  let rangeCooldownUntil = 0;
  let rangeBoundaryTimer = 0;
  function getDirectBoundaryCutSec(): number {
    const lead = repeatUnit === 'shloka' && index + 1 < sections.length ? 0.08 : 0.04;
    return sections[index].time + Math.max(0.15, rangeEndRel - lead);
  }
  function checkDirectRangeBoundary(): void {
    if (!isScopedClipMode() || !usingDirectRangeFallback || player.readyState < 1 || player.paused || player.seeking || isActivatingPlay) return;
    const cutSec = getDirectBoundaryCutSec();
    if (Date.now() > rangeCooldownUntil && player.currentTime >= cutSec) {
      rangeCooldownUntil = Date.now() + 250;
      handleRangeCycleComplete();
    }
  }
  function scheduleDirectBoundaryTimer(): void {
    clearTimeout(rangeBoundaryTimer);
    rangeBoundaryTimer = 0;
    if (!isScopedClipMode() || !usingDirectRangeFallback || player.paused || player.ended || player.readyState < 1) return;
    const remSec = getDirectBoundaryCutSec() - player.currentTime;
    if (remSec <= 0) {
      checkDirectRangeBoundary();
      return;
    }
    const rate = Math.max(0.5, player.playbackRate || 1);
    const delayMs = Math.max(15, Math.min(2000, (remSec / rate) * 1000));
    rangeBoundaryTimer = window.setTimeout(() => {
      checkDirectRangeBoundary();
      scheduleDirectBoundaryTimer();
    }, delayMs);
  }
  player.addEventListener('timeupdate', () => {
    const scoped = isScopedClipMode();
    if (!scoped && !player.seeking && player.readyState >= 1) {
      let i = 0;
      while (i + 1 < sections.length && sections[i + 1].time <= player.currentTime) i++;
      if (i !== index) select(i);
    } else {
      checkDirectRangeBoundary();
    }
    syncWordAlignment();
  });

  player.addEventListener('ended', () => {
    if (isScopedClipMode()) {
      handleRangeCycleComplete();
      return;
    }
    if (!focus) {
      if (autoNextCh && CHAPTER_INFO.nextHref && CHAPTER_INFO.nextHref !== 'index.html') {
        statusEl.textContent = uiLang === 'te' ? CHAPTER_INFO.statusEndTe : CHAPTER_INFO.statusEndEn;
        void goNextChapter(true);
        return;
      }
      // Focus loop is Off and Auto-next Ch is Off -> loop back to start of current chapter continuously
      void activate(0, true, 0);
      return;
    }
    syncPlaybackUI();
    syncMediaSession();
    syncWordAlignment();
  });

  document.addEventListener('visibilitychange', wordLoop);
  window.addEventListener('pageshow', () => {
    applyTheme(getSavedTheme() === 'dark', false);
    const savedV = getSavedVoice();
    if (savedV !== voice) applyVoiceChoice(savedV);
    syncBookmarkUI();
  });
  window.addEventListener('resize', () => {
    const backEl = document.getElementById('backLink');
    if (backEl) backEl.innerHTML = ICONS.back + ' <span>' + (window.innerWidth <= 600 ? t('backLinkShort') : t('backLink')) + '</span>';
    populateMenus();
    syncPlaybackUI();
    syncWordAlignment();
  });

  // Boot
  renderVerseGridRows();
  setReadScale(readScale, false);
  applyUIMode(uiMode, false);
  setBookReadMode(bookReadMode);

  const initIdx = (() => {
    try {
      const p = new URLSearchParams(location.search).get('shloka');
      if (p !== null && Number.isFinite(parseInt(p, 10))) {
        return Math.max(0, Math.min(sections.length - 1, parseInt(p, 10)));
      }
    } catch {}
    return 0;
  })();

  let shouldAutoplayOnLoad = false;
  try {
    if (sessionStorage.getItem('gita_autoplay_next') === '1') {
      sessionStorage.removeItem('gita_autoplay_next');
      shouldAutoplayOnLoad = true;
    }
  } catch {}

  void activate(initIdx, shouldAutoplayOnLoad, 0);
  if (bookReadMode && initIdx > 0 && rows[initIdx]) {
    requestAnimationFrame(() => rows[initIdx].row.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior }));
  }
  requestAnimationFrame(updateMiniBarVisibility);
  setupServiceWorkerAutoUpdate();
}

initChapterPage();
