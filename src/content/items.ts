export type ItemKind = 'weapon' | 'charm' | 'chip' | 'key' | 'quest';
export type ChipSlot = 'world' | 'combat' | 'utility';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  blurb: string;
  /** The blurb for touch and gamepad players, only where it names a button. */
  blurbTouch?: string;
  blurbPad?: string;
  /** Gear: which hero can use it. */
  hero?: 'rook' | 'morrow';
  atk?: number;
  def?: number;
  hp?: number;
  slot?: ChipSlot;
}

export const ITEMS: Record<string, ItemDef> = {
  // Weapons
  rusty_blade: { id: 'rusty_blade', name: 'Rusty Blade', kind: 'weapon', hero: 'rook', atk: 0, blurb: 'Dull, dependable, and older than the town.' },
  leafcutter: { id: 'leafcutter', name: 'Leafcutter', kind: 'weapon', hero: 'rook', atk: 3, blurb: 'A pruning blade that remembers every hedge it ever trimmed.' },
  spark_wand: { id: 'spark_wand', name: 'Spark Wand', kind: 'weapon', hero: 'morrow', atk: 0, blurb: 'It crackles when it is nervous. It is nervous often.' },
  reed_staff: { id: 'reed_staff', name: 'Reed Staff', kind: 'weapon', hero: 'morrow', atk: 3, blurb: 'Hollow, light, and surprisingly loud in a storm.' },
  // Charms
  moss_charm: { id: 'moss_charm', name: 'Moss Charm', kind: 'charm', hp: 10, blurb: 'Soft and a little damp. Somehow it helps.' },
  quill_charm: { id: 'quill_charm', name: 'Quill Charm', kind: 'charm', def: 2, blurb: 'Mabel wrote a word on it. The word keeps changing.' },
  antler_charm: { id: 'antler_charm', name: 'Antler Charm', kind: 'charm', atk: 2, hp: 10, blurb: 'A splinter of the Forgotten Stag. It hums when you stand still.' },
  cool_cat_charm: { id: 'cool_cat_charm', name: 'Coolest Cat', kind: 'charm', atk: 1, def: 1, hp: 10, blurb: 'A tin cat in sunglasses. Eight lives left, and not worried about any of them.' },
  // Game Changer chips
  lantern_patch: { id: 'lantern_patch', name: 'Lantern Patch', kind: 'chip', slot: 'world', blurb: 'World chip. Dark rooms stay lit around you, and hidden things glint.' },
  overclock: {
    id: 'overclock',
    name: 'Overclock',
    kind: 'chip',
    slot: 'combat',
    blurb: 'Combat chip. Press E: attack faster for a few seconds, but take more damage. Recharges.',
    blurbTouch: 'Combat chip. Press C: attack faster for a few seconds, but take more damage. Recharges.',
    blurbPad: 'Combat chip. Press Y: attack faster for a few seconds, but take more damage. Recharges.',
  },
  second_save: { id: 'second_save', name: 'Second Save', kind: 'chip', slot: 'utility', blurb: 'Utility chip. Once per area, a hit that would knock you out leaves you standing.' },
  // Key and quest items
  stacks_key: { id: 'stacks_key', name: 'Stacks Key', kind: 'key', blurb: 'Brass, heavy, and shaped like a closed book.' },
  sunseed: { id: 'sunseed', name: 'Sunseed', kind: 'quest', blurb: 'Warm to the touch. It wants to be planted.' },
  name_fragment: { id: 'name_fragment', name: 'Name Fragment', kind: 'quest', blurb: 'A scrap of lettering that still knows whose name it was.' },
  pips_lantern: { id: 'pips_lantern', name: "Pip's Lantern", kind: 'quest', blurb: 'Dented tin. Pip is going to be insufferable about this.' },
};

export const START_GEAR = {
  rook: { weapon: 'rusty_blade', charm: null as string | null },
  morrow: { weapon: 'spark_wand', charm: null as string | null },
};
