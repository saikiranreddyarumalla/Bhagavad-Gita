export interface VerseCardOptions {
  artUrl: string;
  refLabel: string;
  chapterTitle: string;
  speaker?: string;
  lines: string[];
  meaningText?: string;
  isTeluguText?: boolean;
  isTeluguMeaning?: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const out: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      line = test;
    } else {
      if (line) out.push(line);
      line = w;
      if (out.length >= maxLines) break;
    }
  }
  if (line && out.length < maxLines) out.push(line);
  if (out.length === maxLines && words.length > 0) {
    const joined = out.join(' ');
    if (joined.length < clean.length) {
      out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, '') + '…';
    }
  }
  return out;
}

export async function renderVerseCardBlob(opts: VerseCardOptions): Promise<Blob | null> {
  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base sacred burgundy gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a121a');
  bg.addColorStop(0.5, '#1b0d12');
  bg.addColorStop(1, '#12080b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Sacred artwork layer (cover-cropped into top/upper body with gentle fade)
  const art = (await loadImage(opts.artUrl)) || (await loadImage('./icons/gita-medallion.png'));
  if (art && art.naturalWidth > 0) {
    const ar = art.naturalWidth / art.naturalHeight;
    const cr = W / H;
    let dw = W;
    let dh = H;
    let dx = 0;
    let dy = 0;
    if (ar > cr) {
      dw = H * ar;
      dx = (W - dw) / 2;
    } else {
      dh = W / ar;
      dy = Math.min(0, (H - dh) * 0.25);
    }
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(art, dx, dy, dw, dh);
    ctx.restore();
  }

  // Editorial scrim for crystal-clear typography legibility
  const topScrim = ctx.createLinearGradient(0, 0, 0, 320);
  topScrim.addColorStop(0, 'rgba(20, 9, 13, 0.84)');
  topScrim.addColorStop(1, 'rgba(20, 9, 13, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, W, 320);

  const botScrim = ctx.createLinearGradient(0, 440, 0, H);
  botScrim.addColorStop(0, 'rgba(18, 8, 12, 0)');
  botScrim.addColorStop(0.32, 'rgba(18, 8, 12, 0.72)');
  botScrim.addColorStop(0.65, 'rgba(18, 8, 12, 0.93)');
  botScrim.addColorStop(1, 'rgba(14, 6, 9, 0.98)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, 440, W, H - 440);

  // Subtle gold frame border
  ctx.strokeStyle = 'rgba(240, 198, 122, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Header
  ctx.fillStyle = '#f0c67a';
  ctx.font = '700 20px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(`BHAGAVAD GITA · ${opts.refLabel}`.toUpperCase(), 54, 78);

  ctx.fillStyle = 'rgba(255, 246, 232, 0.82)';
  ctx.font = '500 22px "Noto Sans Telugu", Georgia, serif';
  ctx.fillText(opts.chapterTitle, 54, 112);

  // Bottom text column (anchored upwards from bottom margin so spacing always breathes)
  const padX = 56;
  const maxTextW = W - padX * 2;
  const meaningFont = opts.isTeluguMeaning
    ? '400 22px "Noto Sans Telugu", system-ui, sans-serif'
    : '400 21px Georgia, "Times New Roman", serif';
  ctx.font = meaningFont;
  const meaningLines = opts.meaningText ? wrapLines(ctx, opts.meaningText, maxTextW, 6) : [];
  const meaningHeight = meaningLines.length * 32;

  const verseFont = opts.isTeluguText
    ? '600 31px "Noto Sans Telugu", system-ui, sans-serif'
    : '500 29px Georgia, "Times New Roman", serif';
  ctx.font = verseFont;
  const wrappedVerse: string[] = [];
  for (const ln of opts.lines) {
    wrappedVerse.push(...wrapLines(ctx, ln, maxTextW, 3));
    if (wrappedVerse.length >= 6) break;
  }
  const verseLineH = opts.isTeluguText ? 48 : 42;
  const verseHeight = wrappedVerse.slice(0, 6).length * verseLineH;
  const speakerH = opts.speaker ? 34 : 0;

  let cursorY = H - 96 - meaningHeight - (meaningLines.length ? 26 : 0) - verseHeight - speakerH;
  cursorY = Math.max(540, cursorY);

  // Golden divider accent
  ctx.fillStyle = '#e59247';
  ctx.fillRect(padX, cursorY - 22, 56, 3);

  if (opts.speaker) {
    ctx.fillStyle = '#f0c67a';
    ctx.font = opts.isTeluguText
      ? '600 22px "Noto Sans Telugu", system-ui, sans-serif'
      : 'italic 600 22px Georgia, serif';
    ctx.fillText(opts.speaker, padX, cursorY + 4);
    cursorY += speakerH;
  }

  ctx.fillStyle = '#fff9f0';
  ctx.font = verseFont;
  for (const ln of wrappedVerse.slice(0, 6)) {
    ctx.fillText(ln, padX, cursorY + 18);
    cursorY += verseLineH;
  }

  if (meaningLines.length) {
    cursorY += 16;
    ctx.fillStyle = 'rgba(246, 232, 211, 0.88)';
    ctx.font = meaningFont;
    for (const ml of meaningLines) {
      ctx.fillText(ml, padX, cursorY + 12);
      cursorY += 32;
    }
  }

  // Footer badge
  ctx.fillStyle = 'rgba(240, 198, 122, 0.72)';
  ctx.font = '600 16px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('Listening & Chanting Library · saikiranreddyarumalla.github.io/Bhagavad-Gita', padX, H - 52);

  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export async function exportOrShareVerseCard(
  opts: VerseCardOptions,
  fileBaseName: string,
  onStatus: (msg: string) => void,
  msgs: { shared: string; downloaded: string; failed: string },
): Promise<boolean> {
  const blob = await renderVerseCardBlob(opts);
  if (!blob) {
    onStatus(msgs.failed);
    return false;
  }
  const safeName = `${fileBaseName.replace(/[^a-zA-Z0-9._-]+/g, '-')}.png`;
  try {
    if (typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      const file = new File([blob], safeName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: `Bhagavad Gita ${opts.refLabel}` });
        onStatus(msgs.shared);
        return true;
      }
    }
  } catch {
    // Fall through to clean direct download
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    onStatus(msgs.downloaded);
    return true;
  } catch {
    onStatus(msgs.failed);
    return false;
  }
}
