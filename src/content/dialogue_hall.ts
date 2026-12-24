import type { DialogueDef } from '../world/types';
import { chairLine, tagLines } from './gift';

/**
 * The Guild Hall at Christmas. The words on the tag and on the chair come from
 * content/gift.ts, so they can be changed without touching anything here.
 */
const list: DialogueDef[] = [
  { id: 'sign_guild_open', lines: [{ text: 'GUILD HALL. The word FUTURE has been crossed out, twice, by somebody who enjoyed it.' }] },
  {
    id: 'town_guild_restored',
    lines: [
      { text: 'The door is a real door now, painted green, slightly crooked. Somebody has already hung a sign: GUILD HALL (OPENING SOON).' },
      { text: 'Through the window you can see a long table and six empty chairs. Two of them have names on.' },
      { text: 'You knock. The part of the sign that says OPENING SOON falls off. It was never locked.' },
    ],
    onEnd: { setFlag: ['hall.opened'], goto: { map: 'guild_hall', spawn: 'door' } },
  },

  // ------------------------------------------------------------ the switch
  {
    id: 'hall_light',
    lines: [
      { text: 'A very tall tree, with every light on it dark. A cable runs from the back of it to a switch on the wall.' },
      { text: 'The switch has two settings, 0 and 1. It has been left on 0.' },
      { text: 'You set it to 1.' },
    ],
    onEnd: { setFlag: ['hall.lit'], goto: { map: 'guild_hall', spawn: 'tree' } },
  },
  {
    id: 'hall_cheer',
    lines: [
      { text: 'Every light in the hall comes on at once, and from somewhere, a tune starts up.' },
      { text: 'The door bangs open and the cold comes in, and half the town with it, carrying far too much food.' },
      { text: 'There is a present under the tree. The tag is facing you.' },
    ],
  },
  {
    id: 'hall_tree',
    lines: [
      { text: 'It is wearing every light in town. Somewhere, a street is very dark, and nobody minds.' },
      { text: 'At the very top, where the star would go, there is a small grey cartridge with no label.' },
    ],
  },
  { id: 'hall_switch_on', lines: [{ text: 'The switch is on 1. A note has appeared under it: DO NOT TOUCH. IT WORKS. NOBODY KNOWS WHY.' }] },

  // ----------------------------------------------------------- the present
  { id: 'hall_present_dark', lines: [{ text: 'A present, wrapped in graph paper. It is too dark to read the tag. There must be a switch for that tree somewhere.' }] },
  {
    id: 'hall_present',
    lines: [
      { text: 'A present, wrapped in graph paper, with very neat corners.' },
      ...tagLines().map((text) => ({ text })),
      { text: 'Inside, in a nest of tissue paper, sits a small tin cat in sunglasses.' },
      { text: 'Behind you, a chair scrapes across the floor. You are quite sure there were six of them.' },
    ],
    onEnd: { setFlag: ['hall.gift'], give: [{ item: 'cool_cat_charm' }] },
  },
  { id: 'hall_present_open', lines: [...tagLines().map((text) => ({ text })), { text: 'You keep the tag, and the graph paper. It is good graph paper.' }] },
  { id: 'hall_pile', lines: [{ text: 'Presents for the rest of the town. One is lantern shaped. One is a box of moss, labelled MOSS, for Tobias.' }] },

  // ----------------------------------------------------------- the table
  {
    id: 'hall_table',
    lines: [
      { text: 'A long table, laid for six. Two of the chairs have names on them: MALACHI and MORROW.' },
      { text: 'The other four are blank, and polished, and waiting.' },
    ],
  },
  {
    id: 'hall_table_seven',
    lines: [
      { text: chairLine() },
      { text: 'There is no plate at that place. There is a controller, already plugged in. It says PLAYER ONE.' },
    ],
  },

  // ----------------------------------------------------------- by the fire
  {
    id: 'hall_cat',
    lines: [
      { text: 'A cat, asleep by the fire, in sunglasses. It may be the coolest cat there has ever been.' },
      { text: 'One ear turns toward you. It knows you are there. It is simply not getting up.' },
    ],
  },
  {
    id: 'hall_dog',
    lines: [
      { text: 'A doggy dog, fast asleep, with all four feet still running.' },
      { text: 'You scratch it behind one ear. The tail goes three times. Good dog.' },
    ],
  },
  { id: 'hall_hearth', lines: [{ text: 'A fire that nobody remembers lighting, and four stockings. One of them is cat shaped. One of them has been chewed.' }] },

  // ----------------------------------------------------------- the walls
  { id: 'hall_window', lines: [{ text: 'In the window, it is snowing. Outside, it is not. Nobody has reported this, because everybody likes it.' }] },
  {
    id: 'hall_board',
    lines: [
      { text: 'QUEST BOARD. Three notices, pinned up very straight.' },
      { text: 'MOSSLINGS TOO FAST. Fixed. Tobias would like it known that he was the one who reported it.' },
      { text: 'TREE LEANS. Closed. Works as intended.' },
      { text: 'ENDING IS MISSING. Open. Assigned to: you.' },
    ],
  },

  // ----------------------------------------------------------- the town
  {
    id: 'pip_hall',
    lines: [
      { speaker: 'Pip', text: 'It worked on the first try! Nothing ever works on the first try!' },
      { speaker: 'Pip', text: 'There is a present under the tree, and it is not for me. I checked. I checked twice.' },
    ],
  },
  {
    id: 'mabel_hall',
    lines: [
      { speaker: 'Mabel Quill', text: 'Merry Christmas, dear. I wrote it in the book this morning, so now it is official.' },
      { speaker: 'Mabel Quill', text: 'I left a whole page for tonight. I had forgotten what it was like to run out of room.' },
    ],
  },
  {
    id: 'tobias_hall',
    lines: [
      { speaker: 'Tobias', text: 'Yes, I left the gate. It is Christmas. The moss can have one night.' },
      { speaker: 'Tobias', text: 'I am watching this door instead. Somebody has to. It has a draught.' },
    ],
  },
  {
    id: 'wren_hall',
    lines: [
      { speaker: 'Wren', text: 'I measured the tree. It is four degrees off true.' },
      { speaker: 'Wren', text: 'I put it on the board, and somebody closed it. I have decided that this is what holidays are for.' },
    ],
  },
];

export const HALL_DIALOGUES: Record<string, DialogueDef> = Object.fromEntries(list.map((d) => [d.id, d]));
