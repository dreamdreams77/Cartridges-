import { describe, expect, it } from 'vitest';
import { GIFT, dedicationLines, tvLines } from '../src/content/gift';
import { endingCards } from '../src/scenes/ending';

const none = { dedication: [], forLine: '', fromLine: '' };

describe('the dedication', () => {
  it('has no card in the ending and no blank screen when it is empty', () => {
    const cards = endingCards(dedicationLines(none));
    expect(cards).toHaveLength(2);
    expect(cards[0]?.big).toBe('CHAPTER ONE');
    expect(cards[1]?.lines).toContain(GIFT.nextChapter);
  });

  it('leaves something to read on the TV when it is empty', () => {
    expect(tvLines(dedicationLines(none))).toHaveLength(1);
  });

  it('comes back by itself, in both places, once it is written', () => {
    const lines = dedicationLines({ dedication: ['First line,', 'second line.'], forLine: 'For someone', fromLine: 'From someone' });
    expect(lines).toEqual(['First line,', 'second line.', '', 'For someone', 'From someone']);
    expect(endingCards(lines)).toHaveLength(3);
    expect(endingCards(lines)[1]?.lines).toEqual(lines);
    expect(tvLines(lines)).toEqual(['First line,', 'second line.', 'For someone', 'From someone']);
  });

  it('can be only a For or From line, with no stray gap above it', () => {
    expect(dedicationLines({ ...none, forLine: 'For someone' })).toEqual(['For someone']);
  });

  it('says who the game is for and from, on one card and on the TV', () => {
    const lines = ['For APC the coolest Cat', 'From LMJ the doggy dog'];
    expect(endingCards()[1]?.lines).toEqual(lines);
    expect(tvLines()).toEqual(lines);
  });

  it('never leaves an ending card with nothing on it', () => {
    for (const c of endingCards()) expect(Boolean(c.big) || (c.lines ?? []).some((l) => l !== '')).toBe(true);
  });
});
