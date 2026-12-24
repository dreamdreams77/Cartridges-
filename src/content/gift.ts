export interface Gift {
  dedication: readonly string[];
  forLine: string;
  fromLine: string;
  credits: ReadonlyArray<{ heading: string; lines: readonly string[] }>;
  nextChapter: string;
  /** The name on the seventh chair in the Guild Hall. */
  chairName: string;
}

/**
 * Everything personal about this game lives here, so it can be changed
 * without touching any code. Edit the text below and rebuild.
 *
 * The dedication shows after the chapter, on the TV in the Developer's Room, and on the
 * tag of the present in the Guild Hall.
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
  /** Whose chair turns up in the Guild Hall once the present is open. Leave empty and it simply says it is yours. */
  chairName: 'APC',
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

/** The tag on the present in the Guild Hall: the dedication, or a line that fits anyone if there is none. */
export function tagLines(dedication: readonly string[] = dedicationLines()): string[] {
  const said = dedication.filter((l) => l !== '');
  return said.length > 0 ? ['You turn the tag over.', ...said] : ['The tag has no name on it. It is for whoever made it this far.'];
}

/** What is written on the seventh chair. */
export function chairLine(name: string = GIFT.chairName): string {
  return name === '' ? 'Seven chairs. The new one is gold, and somehow you know that it is yours.' : `Seven chairs. The new one is gold, and the name on the back is ${name}.`;
}
