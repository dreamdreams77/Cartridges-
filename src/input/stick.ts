/**
 * Virtual joystick maths, kept separate from the DOM so it can be tested.
 * `dx`,`dy` are the thumb offset from the stick centre in CSS pixels.
 */
export function stickVector(dx: number, dy: number, radius: number, deadzone = 0.18): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len === 0 || radius <= 0) return { x: 0, y: 0 };
  const mag = Math.min(1, len / radius);
  if (mag < deadzone) return { x: 0, y: 0 };
  // Re-scale so the output ramps smoothly from 0 at the deadzone edge to 1 at the rim.
  const scaled = (mag - deadzone) / (1 - deadzone);
  return { x: (dx / len) * scaled, y: (dy / len) * scaled };
}
