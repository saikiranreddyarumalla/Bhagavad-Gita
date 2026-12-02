import type { WordGloss } from './types';
import type { TimedWord } from './word-align';

export function renderWbwChips(
  gridEl: HTMLElement,
  tuples: WordGloss[],
  meaningLang: 'te' | 'en',
  displayScriptKey: 'te' | 'en' | 'sa',
  timedWords?: TimedWord[],
  onWordSeek?: (offsetSec: number) => void,
): HTMLButtonElement[] {
  gridEl.replaceChildren();
  const nonPunctTimes = (timedWords || []).filter((w) => !w.isPunct);
  const chips: HTMLButtonElement[] = [];

  tuples.forEach((tuple, i) => {
    const [teW, enW, enG, teG] = tuple;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = onWordSeek ? 'wbw-chip' : 'wbw-chip static';

    const wSpan = document.createElement('span');
    wSpan.className = 'wbw-word' + (displayScriptKey === 'en' ? ' roman' : '');
    wSpan.textContent = displayScriptKey === 'en' ? enW : teW;

    const gSpan = document.createElement('span');
    gSpan.className = 'wbw-gloss';
    gSpan.textContent = meaningLang === 'en' ? enG : teG;

    chip.append(wSpan, gSpan);

    // Map each Pada-Artha word to approximate spoken offset when timedWords is supplied
    if (onWordSeek && nonPunctTimes.length > 0) {
      const mappedIdx = Math.min(
        nonPunctTimes.length - 1,
        Math.round((i / Math.max(1, tuples.length - 1)) * Math.max(0, nonPunctTimes.length - 1)),
      );
      const tStart = nonPunctTimes[mappedIdx]?.tStart ?? 0;
      chip.onclick = () => onWordSeek(tStart);
    }

    gridEl.append(chip);
    chips.push(chip);
  });

  return chips;
}
