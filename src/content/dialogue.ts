import type { DialogueDef } from '../world/types';

/**
 * All spoken and read text for the prototype. Plain sentences, a bit of dry
 * humour, no stage directions. Keep lines short enough to fit two lines of
 * the 9-row pixel font in the dialogue box (about 44 characters a line).
 */
const list: DialogueDef[] = [
  // ------------------------------------------------------------ the studio
  {
    id: 'office_desk',
    lines: [
      { text: 'A mug with the studio logo, long cold. Under it, a sticky note.' },
      { text: 'CUT THE ENDING?  Someone crossed out the question mark. Twice.' },
    ],
  },
  {
    id: 'office_shelf',
    lines: [
      { text: 'Rows of grey cartridges, each labelled in careful handwriting.' },
      { text: 'Every one is a game that actually shipped. Somebody was proud of these.' },
    ],
  },
  {
    id: 'office_shelf_gap',
    lines: [
      { text: 'One slot on this shelf is empty. The dust around it is outlined perfectly.' },
      { text: 'Whatever sat here was taken out on purpose, and not long ago.' },
    ],
  },
  {
    id: 'office_arcade',
    lines: [
      { text: 'The attract screen is still looping. HIGH SCORE: ???' },
      { text: 'Nobody ever beat it. Mostly because nobody could find the end.' },
    ],
  },
  {
    id: 'office_boxes',
    lines: [
      { text: 'Boxes marked FINAL, FINAL 2, and REALLY FINAL. All empty.' },
    ],
  },
  {
    id: 'office_plant',
    lines: [
      { text: 'Somehow, this plant is thriving. It is the only thing in the building that is.' },
    ],
  },
  {
    id: 'office_console',
    lines: [
      { text: 'A console on a trolley, one cartridge already in the slot.' },
      { text: 'No label. Just a strip of tape where a label should be.' },
      { text: 'You press the power button. The screen does not flicker on. It opens.' },
    ],
    onEnd: { setFlag: ['entered_cartridge'], goto: { map: 'continue_town', spawn: 'arrival' } },
  },

  // ------------------------------------------------------------- the town
  {
    id: 'pip_first',
    lines: [
      { speaker: 'Pip', text: 'Hey! You are real. I mean, you are moving by yourself. Nobody has done that here in ages.' },
      { speaker: 'Pip', text: 'I am Pip. This is Continue Town. Well, it was. Most of it forgot what it was supposed to be.' },
      { speaker: 'Pip', text: 'See the purple building? That is not broken. It is just not finished. Nobody can remember what goes inside.' },
      { speaker: 'Pip', text: 'Oh, and one small thing. I dropped my lantern somewhere in the deep forest. East of the Green Memory, then south at the fork.' },
      { speaker: 'Pip', text: 'I would go myself, but I am not scared. I am busy. Very busy. Could you look?' },
    ],
    onEnd: { setFlag: ['met_pip'], startQuest: ['lantern'] },
  },
  {
    id: 'pip_after',
    lines: [
      { speaker: 'Pip', text: 'Mabel keeps the old records. If anyone can remember this place, it is her.' },
      { speaker: 'Pip', text: 'She is by the fountain. The dry one. They are all the dry one, to be fair.' },
    ],
  },
  {
    id: 'mabel_first',
    lines: [
      { speaker: 'Mabel Quill', text: 'Oh. A visitor. Mind the step. The town does not always remember where its own steps are.' },
      { speaker: 'Mabel Quill', text: 'I used to keep a record of everyone who passed through. Names, scores, which door they came in by.' },
      { speaker: 'Mabel Quill', text: 'The pages are blank now. Not torn out. Blank, as if nothing was ever written on them.' },
      { speaker: 'Mabel Quill', text: 'Someone took the ending out of this world, dear. I cannot prove it. But a story does not just stop in the middle by itself.' },
      { speaker: 'Mabel Quill', text: 'If you want to look for it, start with the forest, north past Tobias. The Green Memory is still mostly intact.' },
      { speaker: 'Mabel Quill', text: 'While you are out there, would you keep an eye out for scraps of lettering? Bits of old names. Three, I think.' },
      { speaker: 'Mabel Quill', text: 'If I can read them, I can write the names back in. It is a small thing. I would like to do a small thing.' },
    ],
    onEnd: { setFlag: ['met_mabel'], startQuest: ['names'] },
  },
  {
    id: 'mabel_after',
    lines: [
      { speaker: 'Mabel Quill', text: 'Keep to the path out there, and write down anything that still has a name.' },
      { speaker: 'Mabel Quill', text: 'A name is a very small thing. It is also the first thing to go.' },
    ],
  },
  {
    id: 'tobias_first',
    lines: [
      { speaker: 'Tobias', text: 'Halt. Not because I am worried. I have not said it in so long, I wanted to see if I still could.' },
      { speaker: 'Tobias', text: 'This is the north gate. It leads to the Green Memory. Nothing out there has been friendly since the ending went missing.' },
      { speaker: 'Tobias', text: 'The gate is open, by the way. It is not going to stop you. That is rather the problem.' },
      { speaker: 'Tobias', text: 'Since you are going anyway. Mosslings keep wandering up to my gate and sitting there. Looking at me. Five of them, lately.' },
      { speaker: 'Tobias', text: 'Thin them out for me? Politely. I would hate to be rude to moss.' },
    ],
    onEnd: { setFlag: ['met_tobias'], startQuest: ['moss'] },
  },
  {
    id: 'tobias_after',
    lines: [
      { speaker: 'Tobias', text: 'If the trees start whispering, they are not trying to be nice.' },
    ],
  },
  { id: 'sign_town', lines: [{ text: 'CONTINUE TOWN. Population: it is complicated.' }] },
  { id: 'sign_guild', lines: [{ text: 'FUTURE GUILD HALL. Please pardon the paint. It is still being remembered.' }] },
  {
    id: 'town_fountain',
    lines: [
      { text: 'A dry fountain. At the bottom, a few coins. Both sides of every coin are blank.' },
      { text: 'Around the rim, three little hollows in the stone, each shaped like a seed.' },
      { text: 'Something used to grow here. Seedspitters in the deep forest carry Sunseeds. They are not generous about it.' },
    ],
    onEnd: { startQuest: ['fountain'] },
  },
  {
    id: 'town_guild',
    lines: [
      { text: 'The door is a rectangle of soft violet static. It hums, patiently, like it is waiting for something.' },
    ],
  },
  {
    id: 'town_guild_restored',
    lines: [
      { text: 'The door is a real door now, painted green, slightly crooked. Somebody has already hung a sign: GUILD HALL (OPENING SOON).' },
      { text: 'Through the window you can see a long table and six empty chairs. Two of them have names on.' },
    ],
  },

  // ------------------------------------------------------ inside the houses
  {
    id: 'mabels_desk',
    lines: [
      { text: 'An open record book. Every page is blank, and every page has been dusted.' },
      { text: 'The quill beside it is trimmed and ready. It looks like it has been ready for a long time.' },
    ],
  },
  {
    id: 'mabels_desk_names',
    lines: [
      { text: 'The record book is open to a fresh page. Gilda. Ferris Oake. And a small, careful star.' },
      { text: 'The ink is dry, but the book has been left open anyway, as if someone likes to look at it.' },
    ],
  },
  {
    id: 'mabels_hearth',
    lines: [{ text: 'A small fire, with the kettle on. There are two cups on the mantel. One is for visitors. It has been washed so often that the pattern has come off.' }],
  },
  {
    id: 'mabels_shelf',
    lines: [{ text: 'Years of record books in perfect order. The spines do not say which years. You can tell this bothers her.' }],
  },
  {
    id: 'mabels_bed',
    lines: [{ text: 'Neatly made. A note is pinned to the blanket, in tidy handwriting: MABEL. THIS ONE IS YOURS.' }],
  },
  {
    id: 'pips_hook',
    lines: [
      { text: 'An empty hook, at about Pip\'s height. The wall below it is darker, in the exact shape of a lantern.' },
    ],
  },
  {
    id: 'pips_hook_lit',
    lines: [{ text: 'The lantern is back on its hook, dents and ribbon and all. It is lit. It is also the middle of the day.' }],
  },
  {
    id: 'pips_drawings',
    lines: [
      { text: 'Crayon drawings, pinned to a string. A fountain with water in it. A forest that is smiling.' },
      { text: 'The third page is blank, with a crayon left ready beside it.' },
    ],
  },
  {
    id: 'pips_drawings_you',
    lines: [
      { text: 'Crayon drawings, pinned to a string. A fountain with water in it. A forest that is smiling.' },
      { text: 'The third one is new. It is somebody with a red scarf, walking all by themselves.' },
    ],
  },
  {
    id: 'pips_bed',
    lines: [{ text: 'Not made. Under the pillow there is one biscuit, saved for an emergency.' }],
  },
  {
    id: 'pips_boxes',
    lines: [{ text: 'A box marked IMPORTANT. Inside are nine bottle caps, one smooth rock, and a smaller box marked MORE IMPORTANT.' }],
  },

  // ----------------------------------------------------------- the forest
  { id: 'sign_forest', lines: [{ text: 'GREEN MEMORY. Please keep to the path. The path is the only part that remembers you.' }] },
  {
    id: 'sign_curtain',
    lines: [
      { text: 'The world stops here. It is not a wall. Nothing has been remembered past this point.' },
      { text: 'Underneath, in smaller writing: TO BE CONTINUED.' },
    ],
  },
  {
    id: 'forest_ruin',
    lines: [
      { text: 'A broken pillar, carved with a single word: PRESS.' },
      { text: 'The rest has been chipped away. Carefully, by someone with a chisel.' },
    ],
  },
  {
    id: 'forest_ruin_b',
    lines: [
      { text: 'Another pillar. This one reads: CONTINUE.' },
      { text: 'Between the two, there is just enough room to stand and wonder what they were part of.' },
    ],
  },
];

import { CH1_DIALOGUES } from './dialogue_ch1';

export const DIALOGUES: Record<string, DialogueDef> = { ...Object.fromEntries(list.map((d) => [d.id, d])), ...CH1_DIALOGUES };
