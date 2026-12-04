import type {
  BookmarkEntry,
  ChapterMeta,
  LastPos,
  RepeatCount,
  RepeatUnit,
  StudyMode,
  Theme,
  UiMode,
  VoiceGender,
} from './types';

const LS_KEYS = {
  theme: 'gita_theme',
  uiMode: 'gita_ui_mode',
  homeView: 'gita_home_view',
  lastPos: 'gita_last_pos',
  bookmarks: 'gita_bookmarks',
  readScale: 'gita_read_scale',
  showMeaning: 'gita_show_meaning',
  readMeanings: 'gita_read_meanings',
  immChMeanings: 'gita_imm_ch_meanings',
  readerBookPos: 'gita_reader_book_pos',
  autoOffline: 'gita_auto_offline',
  repeatCount: 'gita_repeat_count',
  repeatUnit: 'gita_repeat_unit',
  autoNextCh: 'gita_auto_next_ch',
  showWbw: 'gita_show_wbw',
  voice: 'gita_voice',
} as const;

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}

export function getSavedTheme(): Theme {
  return safeGet(LS_KEYS.theme) === 'dark' ? 'dark' : 'light';
}

export function setSavedTheme(theme: Theme): void {
  safeSet(LS_KEYS.theme, theme);
}

export function getSavedUiMode(): UiMode {
  const m = safeGet(LS_KEYS.uiMode);
  if (m === 'en-te' || m === 'te-te' || m === 'en-en') return m;
  return 'en-te';
}

export function setSavedUiMode(mode: UiMode): void {
  safeSet(LS_KEYS.uiMode, mode);
}

export function getSavedHomeView(): 'listen' | 'read' {
  return safeGet(LS_KEYS.homeView) === 'read' ? 'read' : 'listen';
}

export function setSavedHomeView(view: 'listen' | 'read'): void {
  safeSet(LS_KEYS.homeView, view);
}

export function getLastPos(): LastPos | null {
  try {
    const p = JSON.parse(safeGet(LS_KEYS.lastPos) || 'null');
    return p && p.file && Number.isFinite(p.ch) ? (p as LastPos) : null;
  } catch {
    return null;
  }
}

export function saveLastPos(pos: LastPos): void {
  safeSet(LS_KEYS.lastPos, JSON.stringify(pos));
}

export function getBookmarks(): BookmarkEntry[] {
  try {
    const a = JSON.parse(safeGet(LS_KEYS.bookmarks) || '[]');
    return Array.isArray(a) ? (a as BookmarkEntry[]) : [];
  } catch {
    return [];
  }
}

export function writeBookmarks(list: BookmarkEntry[]): void {
  safeSet(LS_KEYS.bookmarks, JSON.stringify(list));
}

export function setBookmarkNote(key: string, note: string): BookmarkEntry[] {
  const list = getBookmarks();
  const item = list.find((b) => b && b.key === key);
  if (item) {
    const clean = note.trim();
    if (clean) item.note = clean;
    else delete item.note;
    writeBookmarks(list);
  }
  return list;
}

export function upsertBookmarkWithNote(entry: BookmarkEntry, note: string): BookmarkEntry[] {
  const list = getBookmarks();
  const idx = list.findIndex((b) => b && b.key === entry.key);
  const clean = note.trim();
  const next: BookmarkEntry = { ...entry };
  if (clean) next.note = clean;
  else delete next.note;
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...next };
  } else {
    list.unshift(next);
  }
  writeBookmarks(list);
  return list;
}

export function exportBookmarksPayload(): string {
  return JSON.stringify(
    {
      app: 'bhagavad-gita-pwa',
      version: 1,
      exportedAt: new Date().toISOString(),
      bookmarks: getBookmarks(),
    },
    null,
    2,
  );
}

function sanitizeImportedBookmark(raw: unknown): BookmarkEntry | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const ch = Number(r.ch);
  const idx = Number(r.idx);
  if (!Number.isInteger(ch) || ch < 0 || ch > 19) return null;
  if (!Number.isInteger(idx) || idx < 0 || idx > 500) return null;
  const key = typeof r.key === 'string' && r.key.trim() ? r.key.trim().slice(0, 64) : `${ch}:${idx}`;
  const rawFile = typeof r.file === 'string' ? r.file.trim() : '';
  const safeFile = /^[A-Za-z0-9 ._-]+\.html$/.test(rawFile)
    ? rawFile
    : ch === 0
      ? 'Dhyana Shlokas.html'
      : ch === 19
        ? 'Gita Mahatmyam.html'
        : `Bhagavad Gita Chapter ${ch}.html`;
  const str = (v: unknown, max = 4000): string => (typeof v === 'string' ? v.slice(0, max) : '');
  const entry: BookmarkEntry = {
    key,
    ch,
    idx,
    file: safeFile,
    ref: str(r.ref, 120),
    label: str(r.label, 120),
    chName: str(r.chName, 160),
    te: str(r.te, 2000),
    en: str(r.en, 2000),
    mTe: str(r.mTe, 4000),
    mEn: str(r.mEn, 4000),
  };
  const note = str(r.note, 2000).trim();
  if (note) entry.note = note;
  if (typeof r.ts === 'number' && Number.isFinite(r.ts) && r.ts > 0) entry.ts = r.ts;
  return entry;
}

export function importBookmarksPayload(raw: string): { added: number; updated: number; total: number } {
  const parsed = JSON.parse(raw);
  const incoming: unknown[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.bookmarks)
      ? parsed.bookmarks
      : [];
  const current = getBookmarks();
  const byKey = new Map<string, BookmarkEntry>();
  for (const item of current) {
    if (item && typeof item.key === 'string') byKey.set(item.key, item);
  }
  let added = 0;
  let updated = 0;
  for (const rawItem of incoming) {
    const item = sanitizeImportedBookmark(rawItem);
    if (!item) continue;
    const prev = byKey.get(item.key);
    if (!prev) {
      byKey.set(item.key, item);
      added++;
    } else {
      const mergedNote = item.note && (!prev.note || item.note !== prev.note) ? item.note : prev.note;
      byKey.set(item.key, { ...prev, ...item, ...(mergedNote ? { note: mergedNote } : {}) });
      updated++;
    }
  }
  const merged = Array.from(byKey.values());
  writeBookmarks(merged);
  return { added, updated, total: merged.length };
}

export function getSavedReadScale(): number {
  const s = parseFloat(safeGet(LS_KEYS.readScale) || '1');
  return Number.isFinite(s) ? Math.min(1.45, Math.max(0.8, s)) : 1;
}

export function setSavedReadScale(scale: number): void {
  safeSet(LS_KEYS.readScale, scale.toFixed(2));
}

export function getSavedShowMeaning(): boolean {
  return safeGet(LS_KEYS.showMeaning) === '1';
}

export function setSavedShowMeaning(v: boolean): void {
  safeSet(LS_KEYS.showMeaning, v ? '1' : '0');
}

export function getSavedReadMeanings(): boolean {
  return safeGet(LS_KEYS.readMeanings) !== '0';
}

export function setSavedReadMeanings(v: boolean): void {
  safeSet(LS_KEYS.readMeanings, v ? '1' : '0');
}

export function getSavedImmChMeanings(): boolean {
  return safeGet(LS_KEYS.immChMeanings) === '1';
}

export function setSavedImmChMeanings(v: boolean): void {
  safeSet(LS_KEYS.immChMeanings, v ? '1' : '0');
}

export function getSavedReaderBookPos(): { ch: number; idx: number; ts: number } | null {
  try {
    const p = JSON.parse(safeGet(LS_KEYS.readerBookPos) || 'null');
    return p && Number.isFinite(p.ch) ? p : null;
  } catch {
    return null;
  }
}

export function setSavedReaderBookPos(pos: { ch: number; idx: number; ts: number }): void {
  safeSet(LS_KEYS.readerBookPos, JSON.stringify(pos));
}

export function getAutoOfflineFlag(): boolean {
  return safeGet(LS_KEYS.autoOffline) === '1';
}

export function setAutoOfflineFlag(enabled: boolean): void {
  if (enabled) safeSet(LS_KEYS.autoOffline, '1');
  else safeRemove(LS_KEYS.autoOffline);
}

export function getRepeatCount(): RepeatCount {
  const n = parseInt(safeGet(LS_KEYS.repeatCount) || '1', 10);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(99, n);
}

export function setRepeatCount(count: RepeatCount): void {
  safeSet(LS_KEYS.repeatCount, String(count));
}

export function getRepeatUnit(): RepeatUnit {
  return safeGet(LS_KEYS.repeatUnit) === 'line' ? 'line' : 'shloka';
}

export function setRepeatUnit(unit: RepeatUnit): void {
  safeSet(LS_KEYS.repeatUnit, unit);
}

export function getAutoNextChapter(): boolean {
  return safeGet(LS_KEYS.autoNextCh) === '1';
}

export function setAutoNextChapter(enabled: boolean): void {
  safeSet(LS_KEYS.autoNextCh, enabled ? '1' : '0');
}

export function getSavedShowWbw(): boolean {
  return safeGet(LS_KEYS.showWbw) === '1';
}

export function setSavedShowWbw(v: boolean): void {
  safeSet(LS_KEYS.showWbw, v ? '1' : '0');
}

export function getSavedStudyMode(defaultMode: StudyMode = 'off'): StudyMode {
  const m = getSavedShowMeaning();
  const w = getSavedShowWbw();
  if (m && w) return 'both';
  if (w) return 'words';
  if (m) return 'meaning';
  return defaultMode;
}

export function setSavedStudyMode(mode: StudyMode): void {
  setSavedShowMeaning(mode === 'meaning' || mode === 'both');
  setSavedShowWbw(mode === 'words' || mode === 'both');
}

export function getChapterUrlForMeta(meta: ChapterMeta, idx?: number): string {
  return Number.isFinite(idx) && (idx as number) > 0 ? `${meta.file}?shloka=${idx}` : meta.file;
}

export function getSavedVoice(): VoiceGender {
  return safeGet(LS_KEYS.voice) === 'female' ? 'female' : 'male';
}

export function setSavedVoice(voice: VoiceGender): void {
  safeSet(LS_KEYS.voice, voice);
}
