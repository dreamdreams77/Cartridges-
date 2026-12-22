/**
 * Everything the game says about buttons, for whichever device is in the player's hands.
 * Pure data and string picking: no DOM, and nothing here is read by the simulation, so what
 * device you use can never change how a fight or a replay plays out.
 */
export type Device = 'keys' | 'touch' | 'pad';

/** Choose the wording for a device. The keyboard wording is always present and is the fallback. */
export function pick(device: Device, keys: string, touch?: string, pad?: string): string {
  return (device === 'touch' ? touch : device === 'pad' ? pad : undefined) ?? keys;
}

/** Text that names a button can carry a version for each device. */
export interface DeviceText {
  text: string;
  touch?: string;
  pad?: string;
}

export const lineFor = (l: DeviceText, device: Device): string => pick(device, l.text, l.touch, l.pad);

/**
 * How many characters of `line` to show when the simulation has revealed `shown` of the keyboard text.
 * The typewriter always runs on the keyboard text, so its timing is the same on every device.
 */
export function revealFor(l: DeviceText, device: Device, shown: number): number {
  const line = lineFor(l, device);
  if (shown >= l.text.length) return line.length;
  return Math.floor((shown / l.text.length) * line.length);
}

/** The small button letters in the HUD and menus. */
export const BUTTONS: Record<Device, { confirm: string; swap: string; chip: string; menuFooter: string; optionsFooter: string }> = {
  keys: { confirm: 'Z', swap: 'Q/R', chip: 'E', menuFooter: 'Z change   Q/R tabs   X close', optionsFooter: 'Left/Right change   Z select   X close' },
  touch: { confirm: 'Tap', swap: '< >', chip: 'C', menuFooter: 'Tap a row, tap again to change it.', optionsFooter: 'Tap a row, tap again to change it.' },
  pad: { confirm: 'A', swap: 'LB/RB', chip: 'Y', menuFooter: 'A change   LB/RB tabs   B close', optionsFooter: 'Left/Right change   A select   B close' },
};

/** "Press Z to keep exploring", "Tap to keep exploring", "Press A to keep exploring". */
export const pressTo = (device: Device, what: string): string => (device === 'touch' ? `Tap to ${what}` : `Press ${BUTTONS[device].confirm} to ${what}`);
