/**
 * Everything personal about this game lives here, so it can be changed
 * without touching any code. Edit the text below and rebuild.
 *
 * Nothing in this file is real personal information. The dedication is a
 * placeholder written to suit anyone who loves a good adventure; replace it
 * with your own words.
 */
export const GIFT = {
  /** Shown after the chapter, and in the Developer's Room. One string per line. */
  dedication: [
    'Made with love,',
    'for someone who knows that the best adventures',
    'are the ones worth getting lost in.',
  ],
  /** An optional "For ..." line under the dedication. Leave empty to hide it. */
  forLine: '',
  /** Optional "From ..." line. Leave empty to hide it. */
  fromLine: '',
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
} as const;

/** The dedication as plain lines, including the optional For and From lines. */
export function dedicationLines(): string[] {
  const out: string[] = [...GIFT.dedication];
  if (GIFT.forLine) out.push('', GIFT.forLine);
  if (GIFT.fromLine) out.push(GIFT.fromLine);
  return out;
}
