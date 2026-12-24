import type { DialogueDef } from '../world/types';
import { tvLines } from './gift';
import { buildLines } from '../dev/build';

/**
 * Chapter 1 conversations: the new people, the quest hand-ins, the library,
 * the Stag. Same rules as the rest: short lines, plain words, a little dry
 * humour, nothing that needs a stage direction.
 */
const list: DialogueDef[] = [
  // ------------------------------------------------------------ Morrow
  {
    id: 'morrow_first',
    lines: [
      { speaker: 'Morrow', text: 'Do not come closer to the edge. I mean it. Actually, a little closer. I want to see if it flinches.' },
      { speaker: 'Morrow', text: 'Sorry. I am Morrow. I have been standing here for what feels like a week, taking notes on nothing.' },
      { speaker: 'Morrow', text: 'The strange part is that I know this forest. I know where every tree was supposed to go. But I was never in it.' },
      { speaker: 'Morrow', text: 'I think I was cut. A character they planned, drew, and then deleted, right around when the ending went missing.' },
      { speaker: 'Morrow', text: 'So you are looking for the ending, and I am looking for the reason I was never finished. Same direction, I would say.' },
      { speaker: 'Morrow', text: 'Mind if I come along? I fight better than I introduce myself.' },
      {
        text: 'Morrow joins you. Press Q or R to swap between you. Malachi hits things up close. Morrow shoots them from far away.',
        touch: 'Morrow joins you. Press < or > to swap between you. Malachi hits things up close. Morrow shoots them from far away.',
        pad: 'Morrow joins you. Press LB or RB to swap between you. Malachi hits things up close. Morrow shoots them from far away.',
      },
    ],
    onEnd: { setFlag: ['morrow.joined'], unlock: ['morrow'] },
  },

  // ------------------------------------------------------------ Wren
  {
    id: 'wren_first',
    lines: [
      { speaker: 'Wren', text: 'Stop. Do not step on that. It is a survey line. It took me an hour to lay out and it is already crooked.' },
      { speaker: 'Wren', text: 'I am Wren. I map things. Or I did, back when there were things worth mapping.' },
      { speaker: 'Wren', text: 'There are three trail markers in the deep forest, east of here. Old stone ones. Something knocked all three off true.' },
      { speaker: 'Wren', text: 'A marker that leans points the wrong way, and the wrong way is where the Seedspitters live. Could you set them straight?' },
      { speaker: 'Wren', text: 'Just put your shoulder to them and push. They do the rest. They are very good at being straight, once reminded.' },
    ],
    onEnd: { setFlag: ['met_wren'], startQuest: ['markers'] },
  },
  {
    id: 'wren_waiting',
    lines: [
      { speaker: 'Wren', text: 'Three markers, deep forest. One by the west trail, one on the library road, one by the east grove.' },
      { speaker: 'Wren', text: 'Push firmly. They respect firmness. They do not respect apologies.' },
    ],
  },
  {
    id: 'wren_turnin',
    lines: [
      { speaker: 'Wren', text: 'You did it. I can feel it from here, which is a ridiculous thing to say about a map.' },
      { speaker: 'Wren', text: 'Take this. A staff I carved from a hollow reed. It whistles in a storm. Annoying, but it hits like lightning.' },
    ],
    onEnd: { completeQuest: ['markers'] },
  },
  {
    id: 'wren_after',
    lines: [
      { speaker: 'Wren', text: 'A straight line is such a small kindness. People forget that.' },
    ],
  },
  {
    id: 'wren_after_stag',
    lines: [
      { speaker: 'Wren', text: 'The forest feels different since the quiet part ended. Rounder, somehow. Like a drawing that finally got its outline.' },
      { speaker: 'Wren', text: 'I am going to need a bigger sheet of paper.' },
    ],
  },

  // ------------------------------------------------------------ the town, after
  {
    id: 'pip_waiting',
    lines: [
      { speaker: 'Pip', text: 'Did you find it? Dented tin, red ribbon, extremely good lantern.' },
      { speaker: 'Pip', text: 'No pressure. I am not worried. I just keep looking at the road.' },
    ],
  },
  {
    id: 'pip_turnin',
    lines: [
      { speaker: 'Pip', text: 'My lantern! Look at it! It is even more dented. That is character.' },
      { speaker: 'Pip', text: 'Here. I found this a while ago and never knew what to do with it. It is called a Lantern Patch.' },
      { speaker: 'Pip', text: 'It sticks to your pack and keeps dark rooms lit around you. I think the town gave it to me so I would stop asking questions.' },
    ],
    onEnd: { completeQuest: ['lantern'] },
  },
  {
    id: 'pip_after_stag',
    lines: [
      { speaker: 'Pip', text: 'Everyone is saying you beat the thing in the woods. Is it true? Say it is true.' },
      { speaker: 'Pip', text: 'I knew it. I told everyone. I told them twice.' },
      { speaker: 'Pip', text: 'Oh! And the purple building has a door now. A real one. You should knock. I would, but I am very busy.' },
    ],
  },
  {
    id: 'mabel_waiting',
    lines: [
      { speaker: 'Mabel Quill', text: 'Three scraps of lettering. Forest, mostly. One of them feels like it is hiding somewhere with a lot of books.' },
    ],
  },
  {
    id: 'mabel_turnin',
    lines: [
      { speaker: 'Mabel Quill', text: 'Oh. There they are. Hello again, little ones.' },
      { speaker: 'Mabel Quill', text: 'A Gilda. A Ferris Oake. And someone who only ever signed with a star. I remember her laugh.' },
      { speaker: 'Mabel Quill', text: 'Thank you. Take this. It is the quill I wrote them with. I put a word on it, but it will not stay still.' },
    ],
    onEnd: { completeQuest: ['names'] },
  },
  {
    id: 'mabel_after_stag',
    lines: [
      { speaker: 'Mabel Quill', text: 'The pages are not blank any more. Not all of them. Just the last one.' },
      { speaker: 'Mabel Quill', text: 'There is a line at the very bottom, in my handwriting, that I did not write. It says: the ending is still out there.' },
      { speaker: 'Mabel Quill', text: 'And under that: thank you for starting it. I think I will leave it exactly as it is.' },
    ],
    onEnd: { setFlag: ['heard.mabel.stag'] },
  },
  {
    id: 'tobias_waiting',
    lines: [
      { speaker: 'Tobias', text: 'Five Mosslings. They like the moss by the forest path. I would do it myself, but someone has to stay and look disapproving.' },
    ],
  },
  {
    id: 'tobias_turnin',
    lines: [
      { speaker: 'Tobias', text: 'Quiet. Beautiful. I can hear the gate hinges again.' },
      { speaker: 'Tobias', text: 'Take the Leafcutter. Pruning blade. It has trimmed a great many hedges and it will cope with moss.' },
    ],
    onEnd: { completeQuest: ['moss'] },
  },
  {
    id: 'tobias_after_stag',
    lines: [
      { speaker: 'Tobias', text: 'I heard the noise from the woods. I want you to know I did not leave my post.' },
      { speaker: 'Tobias', text: 'I also want you to know I thought about it. For quite a while.' },
    ],
  },

  // --------------------------------------------------------- the fountain
  {
    id: 'fountain_waiting',
    lines: [
      { text: 'Still dry. The three seed shaped hollows wait, patient as anything.' },
      { text: 'Seedspitters carry the seeds. They do not part with them politely.' },
    ],
  },
  {
    id: 'fountain_turnin',
    lines: [
      { text: 'You press the Sunseeds into the hollows, one after another. For a moment, nothing happens.' },
      { text: 'Then the stone under your hand goes warm. Water climbs the column, spills over the lip, and falls back as if it never stopped.' },
      { text: 'Somewhere nearby, someone laughs for the first time in a long while.' },
    ],
    onEnd: { completeQuest: ['fountain'] },
  },
  {
    id: 'fountain_done',
    lines: [
      { text: 'The fountain is running. The water is clear and a little too bright, like something freshly remembered.' },
      { text: 'At the bottom, the coins have faces on them now.' },
    ],
  },

  // --------------------------------------------------------- the forest
  { id: 'sign_east', lines: [{ text: 'EAST: THE DEEP GREEN. Seedspitters ahead. Wear a hat.' }] },
  { id: 'sign_clearing', lines: [{ text: 'SOUTH CLEARING. Someone has scratched underneath: lost a lantern? try here.' }] },
  {
    id: 'marker_dormant',
    lines: [{ text: 'A trail marker, leaning like it has lost an argument. Someone who maps things might care about this.' }],
  },
  {
    id: 'marker_1_fix',
    lines: [
      { text: 'You put your shoulder to the stone and push. It resists, then stops resisting, as if relieved.' },
      { text: 'It stands upright. A carved circle glows pale teal, a little proud of itself.' },
    ],
    onEnd: { setFlag: ['marker.1'] },
  },
  {
    id: 'marker_2_fix',
    lines: [
      { text: 'This one is worse than the first, leaning almost flat. You push, and it rights itself with a sound like a long exhale.' },
      { text: 'The carving lights up. Somewhere, a map gets a little more accurate.' },
    ],
    onEnd: { setFlag: ['marker.2'] },
  },
  {
    id: 'marker_3_fix',
    lines: [
      { text: 'The last marker is sunk deep in the moss. It takes a few good shoves.' },
      { text: 'It comes up straight and glows, and the whole trail seems to point somewhere sensible for once.' },
    ],
    onEnd: { setFlag: ['marker.3'] },
  },
  { id: 'marker_done', lines: [{ text: 'The marker stands straight and glows softly. It looks pleased with itself.' }] },

  // --------------------------------------------------------- the library
  {
    id: 'library_sign',
    lines: [
      { text: 'ROOTBOUND LIBRARY. Please return all books.' },
      { text: 'Underneath, in smaller writing: the roots are not responsible for books they have already returned to the soil.' },
    ],
  },
  {
    id: 'manual_1',
    lines: [
      { text: 'THE LOST MANUAL, PAGE 1: MOVING AND STRIKING.' },
      {
        text: 'Walk with the arrow keys or WASD. Strike with J. Z or Enter talks and reads. Hold J as Morrow to keep firing.',
        touch: 'Drag to walk. Tap people and things to go to them. A talks, reads and strikes. Hold A as Morrow to keep firing.',
        pad: 'Walk with the left stick. A talks, reads and strikes. Hold A as Morrow to keep firing.',
      },
      {
        text: 'Dodge with K or Shift. You cannot be hurt for a moment, so dodge through attacks, not away from them.',
        touch: 'Dodge with B. You cannot be hurt for a moment, so dodge through attacks, not away from them.',
        pad: 'Dodge with B. You cannot be hurt for a moment, so dodge through attacks, not away from them.',
      },
    ],
  },
  {
    id: 'manual_2',
    lines: [
      { text: 'THE LOST MANUAL, PAGE 2: GUARDING AND THE TEAM METER.' },
      {
        text: 'Hold L to guard. Raise it just before a hit lands and you parry: no damage, the attacker is stunned, and the Team Meter fills.',
        touch: 'Hold G to guard. Raise it just before a hit lands and you parry: no damage, the attacker is stunned, and the Team Meter fills.',
        pad: 'Hold X to guard. Raise it just before a hit lands and you parry: no damage, the attacker is stunned, and the Team Meter fills.',
      },
      {
        text: 'When the meter is full, press I for a team special. Malachi burns everything nearby. Morrow calls down stars.',
        touch: 'When the meter is full, press S for a team special. Malachi burns everything nearby. Morrow calls down stars.',
        pad: 'When the meter is full, pull a trigger for a team special. Malachi burns everything nearby. Morrow calls down stars.',
      },
    ],
  },
  {
    id: 'manual_3',
    lines: [
      { text: 'THE LOST MANUAL, PAGE 3: SWAPPING AND ELEMENTS.' },
      {
        text: 'Press Q or R to swap heroes. Malachi\'s third strike is ember and sets enemies burning. Morrow\'s bolts are spark and shock them.',
        touch: 'Press < or > to swap heroes. Malachi\'s third strike is ember and sets enemies burning. Morrow\'s bolts are spark and shock them.',
        pad: 'Press LB or RB to swap heroes. Malachi\'s third strike is ember and sets enemies burning. Morrow\'s bolts are spark and shock them.',
      },
      { text: 'A spark on something burning is an Overload. An ember on something shocked is a Short Circuit. Both hit harder.' },
    ],
  },
  {
    id: 'manual_4',
    lines: [
      { text: 'THE LOST MANUAL, PAGE 4: GAME CHANGER CHIPS.' },
      {
        text: 'Chips are small plug-ins for the world itself. World chips change what you can see. Combat chips change how you fight, and fire with E.',
        touch: 'Chips are small plug-ins for the world itself. World chips change what you can see. Combat chips change how you fight, and fire with C.',
        pad: 'Chips are small plug-ins for the world itself. World chips change what you can see. Combat chips change how you fight, and fire with Y.',
      },
      { text: 'Utility chips change what happens when things go wrong. Each kind has one slot, and finding a chip puts it on for you.' },
    ],
  },
  {
    id: 'gate_shut',
    lines: [{ text: 'Thorns knit across the doorway like they are listening. Something in this room is keeping them closed.' }],
  },
  {
    id: 'gate_open',
    lines: [{ text: 'The thorns have drawn back into the posts, a little embarrassed.' }],
  },
  {
    id: 'lib_gap',
    lines: [
      { text: 'Every game this world was ever meant to have is shelved here, spine out. Most of the spines are blank.' },
      { text: 'One gap is exactly book shaped, and a little larger than the others. The dust around it is outlined perfectly.' },
    ],
  },
  {
    id: 'lib_desk',
    lines: [
      { text: 'A reading desk. A page is still pinned under the lamp: CHAPTER LAST, with every line struck through.' },
      { text: 'In the margin, in a different hand: do not delete. hide. (someone has underlined hide twice)' },
    ],
  },
  {
    id: 'keydoor_locked',
    lines: [
      { text: 'A heavy double door. The keyhole is shaped like a closed book. It does not budge.' },
      { text: 'Whoever keeps the key has put it somewhere dark.' },
    ],
  },
  {
    id: 'keydoor_unlock',
    lines: [
      { text: 'The Stacks Key fits as if it never left. The doors swing open on their own, slowly.' },
      { text: 'A draft of cold, green air rolls out. Beyond, the forest is breathing.' },
    ],
    onEnd: { take: [{ item: 'stacks_key' }], setFlag: ['door.boss'] },
  },
  { id: 'keydoor_open', lines: [{ text: 'The doors stand open. The air beyond smells of rain on old paper.' }] },

  // --------------------------------------------------------- the annex


  // --------------------------------------------------------- the secret
  {
    id: 'lib_gap_secret',
    lines: [
      { text: 'You reach into the book-shaped gap, and your hand finds a small brass catch.' },
      { text: 'The whole shelf swings inward on a hinge, and warm lamplight spills out. It smells like coffee and old cartridges.' },
    ],
    onEnd: { goto: { map: 'developers_room', spawn: 'arrival' } },
  },
  {
    id: 'dev_desk',
    lines: [
      { text: 'A desk with a lit monitor. A note on it, in no particular handwriting:' },
      { text: 'This was made quickly, by hand, as a present. Every tile, every enemy, every line of the Stag.' },
      { text: 'If something is wrong, it is a bug and not the plan. The plan was always to make you smile.' },
      { text: 'Below the note, a build log is still scrolling:' },
      ...buildLines().map((text) => ({ text })),
    ],
  },
  { id: 'dev_dedication', lines: tvLines().map((text) => ({ text })) },
  {
    id: 'dev_credits',
    lines: [{ text: 'The arcade cabinet has one game on it. It is this one. The attract mode is the credits.' }],
    onEnd: { event: 'show_credits' },
  },
  {
    id: 'dev_boxes',
    lines: [
      { text: 'A box labelled CUT FOR TIME, and then, underneath, in a different pen, FOR NOW.' },
      { text: 'Inside: a clock tower, a salt flat, four more heroes, and a theme tune someone is still humming.' },
      { text: 'They are not lost. They are next chapter.' },
    ],
  },
  {
    id: 'dev_shelf',
    lines: [
      { text: 'Cartridges, dozens of them, every label blank. One slot in the middle is empty.' },
      { text: 'The dust around it is the exact shape of the game you are standing inside.' },
    ],
  },
  {
    id: 'dev_poster',
    lines: [
      { text: 'A poster of a deer with a flank of pink and black checks. Underneath: THE FORGOTTEN STAG. DO NOT FEED.' },
      { text: 'Somebody has added in marker: it was only ever trying to guard something.' },
    ],
  },
  { id: 'dev_plant', lines: [{ text: 'A plant that has been watered. Whoever works here, they did not forget this one.' }] },

  // --------------------------------------------------------- the Stag
  {
    id: 'stag_intro',
    lines: [
      { text: 'The clearing is quiet in a way that feels arranged.' },
      { text: 'Something large lifts its head at the far end. Bone pale antlers. A flank patched with pink and black checks, like a texture that never finished loading.' },
      { speaker: 'The Forgotten Stag', text: 'Halt. This is the end. Nobody gets to the end.' },
      { speaker: 'The Forgotten Stag', text: 'I was told to guard it. I was told. I was told to guard... what was it I was guarding?' },
      { text: 'It does not seem to know. That does not make it any gentler.' },
    ],
  },
  {
    id: 'stag_after',
    lines: [
      { text: 'The Stag sinks to its knees. The checks on its flank flicker, then settle into ordinary fur.' },
      { speaker: 'The Forgotten Stag', text: 'I remember now. There was a door. A bright one. They shut it and told me to forget where the key went.' },
      { speaker: 'The Forgotten Stag', text: 'They said it was for the best. That a story with no ending can never be spoiled.' },
      { speaker: 'The Forgotten Stag', text: 'It is not here. They moved it, east, past the Clockwork. Past where the road forgets itself.' },
      { text: 'The Stag fades into the green like a word being erased and rewritten at the same moment.' },
      { text: 'Where it lay, in the grass, there is a small antler charm, still warm.' },
      { text: 'Far away, in Continue Town, something new begins to hum.' },
    ],
    onEnd: { setFlag: ['chapter1.done'], heal: true, event: 'chapter1_end' },
  },
];

export const CH1_DIALOGUES: Record<string, DialogueDef> = Object.fromEntries(list.map((d) => [d.id, d]));
