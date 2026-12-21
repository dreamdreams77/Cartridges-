import type { DialogueDef, DialogueLine } from './types';

/**
 * Plays a conversation one line at a time with a typewriter reveal. It is
 * driven by simulation ticks, so it is deterministic and testable.
 */
export class DialogueRunner {
  private lineIndex = 0;
  private shown = 0;
  private acc = 0;
  private closed = false;

  constructor(
    readonly def: DialogueDef,
    /** Characters revealed per tick. */
    private readonly speed = 0.5,
  ) {
    if (def.lines.length === 0) this.closed = true;
  }

  get line(): DialogueLine {
    return this.def.lines[Math.min(this.lineIndex, this.def.lines.length - 1)] as DialogueLine;
  }

  get index(): number {
    return this.lineIndex;
  }

  get isClosed(): boolean {
    return this.closed;
  }

  get lineComplete(): boolean {
    return this.shown >= this.line.text.length;
  }

  /** The part of the current line revealed so far. */
  get visible(): string {
    return this.line.text.slice(0, Math.floor(this.shown));
  }

  /** Advance one tick. `confirm` is true on the tick the player pressed the confirm button. */
  update(confirm: boolean): void {
    if (this.closed) return;
    if (!this.lineComplete) {
      this.acc += this.speed;
      while (this.acc >= 1 && this.shown < this.line.text.length) {
        this.shown++;
        this.acc -= 1;
      }
    }
    if (!confirm) return;
    if (!this.lineComplete) {
      this.shown = this.line.text.length;
      return;
    }
    if (this.lineIndex >= this.def.lines.length - 1) {
      this.closed = true;
    } else {
      this.lineIndex++;
      this.shown = 0;
      this.acc = 0;
    }
  }
}
