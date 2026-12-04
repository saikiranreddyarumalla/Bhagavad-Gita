export type UiMode = 'en-te' | 'te-te' | 'en-en';
export type UiLang = 'en' | 'te';
export type Theme = 'light' | 'dark';
export type DisplayScript = 'te' | 'en' | 'sa' | 'both';
export type MeaningLang = 'te' | 'en';
export type StudyMode = 'off' | 'meaning' | 'words' | 'both';
export type RepeatCount = 1 | 3 | 5 | 10;
export type RepeatUnit = 'shloka' | 'line';
export type VoiceGender = 'male' | 'female';

export interface Phrase {
  line: number;
  te: string;
  sa: string;
  en: string;
}

export interface Section {
  time: number;
  end: number;
  label: string;
  speaker?: string;
  ref?: string;
  mEn?: string;
  mTe?: string;
  phrases: Phrase[];
}

export interface ChapterMeaningEntry {
  ref?: string;
  note?: string;
  te?: string;
  en?: string;
}

export interface ChapterInfo {
  num: number;
  docTitleEn: string;
  docTitleTe: string;
  brandSubEn: string;
  brandSubTe: string;
  cbNumEn: string;
  cbNumTe: string;
  cbNameEn: string;
  cbNameTe: string;
  heroHtmlEn: string;
  heroHtmlTe: string;
  heroDescEn: string;
  heroDescTe: string;
  versesTextEn: string;
  versesTextTe: string;
  durTextEn: string;
  durTextTe: string;
  kickerEn: string;
  kickerTe: string;
  nextHref: string;
  nextBtnEn: string;
  nextBtnTe: string;
  miniNextChEn: string;
  miniNextChTe: string;
  statusEndEn: string;
  statusEndTe: string;
  footerEn: string;
  footerTe: string;
  toastStartEn: string;
  toastStartTe: string;
  toastEndEn: string;
  toastEndTe: string;
  art: string[];
  meanings: ChapterMeaningEntry[];
}

/** Word-by-word gloss tuple: [teWord, enWord, enGloss, teGloss] */
export type WordGloss = [string, string, string, string];

export interface ChapterData {
  slug: string;
  file: string;
  audio: string;
  waveInk: string;
  info: ChapterInfo;
  sections: Section[];
  words?: WordGloss[][];
}

export interface BookChapterEntry {
  n: number;
  slug: string;
  file: string;
  audio: string;
  cbNumEn: string;
  cbNumTe: string;
  cbNameEn: string;
  cbNameTe: string;
  descEn: string;
  descTe: string;
  versesEn?: string;
  versesTe?: string;
  sections: Section[];
  words?: WordGloss[][];
}

export interface BookmarkEntry {
  key: string;
  ch: number;
  idx: number;
  file: string;
  ref: string;
  label: string;
  chName: string;
  te: string;
  en: string;
  mTe: string;
  mEn: string;
  note?: string;
  ts?: number;
}

export interface LastPos {
  ch: number;
  file: string;
  idx: number;
  ref: string;
  mode: 'listen' | 'read';
  ts: number;
}

export interface ChapterMeta {
  n: number;
  slug: string;
  file: string;
  audio: string;
  verses: number;
  durEn: string;
  durTe: string;
  enTitle: string;
  enSub: string;
  teTitle: string;
  teSub: string;
  kindEn?: string;
  kindTe?: string;
  countEn?: string;
  countTe?: string;
}

export interface TopicVerseRef {
  ch: number;
  idx: number;
  ref: string;
  titleEn: string;
  titleTe: string;
}

export interface CuratedTopic {
  id: string;
  titleEn: string;
  titleTe: string;
  subEn: string;
  subTe: string;
  verses: TopicVerseRef[];
}
