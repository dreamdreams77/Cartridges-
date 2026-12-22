export interface Gift {
  dedication: readonly string[];
  forLine: string;
  fromLine: string;
  credits: ReadonlyArray<{ heading: string; lines: readonly string[] }>;
  nextChapter: string;
}

/**
 * Everything personal about this game lives here, so it can be changed
 * without touching any code. Edit the text below and rebuild.
 *
 * The dedication shows after the chapter and on the TV in the Developer's Room.
 * Any part left empty is simply not shown. This file is public, so keep it to
 * things you are happy for anyone to read.
 */
export const GIFT: Gift = {
  /** One string per line, for example ['Made with love,', 'for a good friend.']. Leave empty for none. */
  dedication: [],
  /** An optional "For ..." line under the dedication. Leave empty to hide it. */
  forLine: 'For APC the coolest Cat',
  /** Optional "From ..." line. Leave empty to hide it. */
  fromLine: 'From LMJ the doggy dog',
  /** Credits roll. Each entry is a heading and the lines under it. */
  credits: [
    { heading: 'CARTRIDGE ZERO', lines: ['The Lost Game That Never Existed'] },
    { heading: 'A GAME MADE AS A GIFT', lines: ['Chapter One: The Green Memory'] },
    { heading: 'STORY, DESIGN, WRITING', lines: ['Built together with Claude Code'] },
    { heading: 'PIXEL ART', lines: ['Drawn by hand, one pixel at a time,', 'in a single shared palette'] },
    { heading: 'ENGINE', lines: ['Custom, in TypeScript on a canvas', 'No runtime dependencies'] },
    { heading: 'TOOLS', lines: ['Vite, Vitest, TypeScript, Playwright'] },
    { heading: 'WITH THANKS TO', lines: ['Everyone who ever got lost in a game', 'and was glad about it'] },
  ],
  /** What the chapter-end card says is coming. */
  nextChapter: 'Chapter Two: Past the Clockwork',
};

/** The dedication as plain lines, including the optional For and From lines. Empty when there is none. */
export function dedicationLines(gift: Pick<Gift, 'dedication' | 'forLine' | 'fromLine'> = GIFT): string[] {
  const signed = [gift.forLine, gift.fromLine].filter((l) => l !== '');
  const gap = gift.dedication.length > 0 && signed.length > 0 ? [''] : [];
  return [...gift.dedication, ...gap, ...signed];
}

/** What the TV in the Developer's Room says: the dedication, or just a TV if there is none. */
export function tvLines(dedication: readonly string[] = dedicationLines()): string[] {
  const said = dedication.filter((l) => l !== '');
  return said.length > 0 ? said : ['The television is on with the sound down. It is showing the title screen, waiting for someone to press start.'];
}
