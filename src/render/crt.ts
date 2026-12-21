import { SCREEN_H, SCREEN_W } from '../core/types';

/**
 * An optional CRT look, drawn with WebGL over the normal canvas. The game never
 * depends on it: if WebGL is missing, the shader fails to build or the GPU
 * context is lost, the filter switches itself off and the plain canvas shows.
 *
 * The shader is written for this game's 320x180 picture. Pixels stay crisp
 * ("sharp bilinear" sampling), each source row becomes one scanline, and the
 * screen gets a gentle barrel curve, a faint phosphor mask, a little bloom and
 * a vignette. The technique is common; see THIRD_PARTY_NOTICES.md for what was
 * studied while writing it.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexSize;
uniform float uScale;      // device pixels per game pixel
uniform float uCurve;      // 0 flat .. ~0.12 gentle
uniform float uScan;       // scanline depth 0..1
uniform float uMask;       // phosphor mask depth 0..1
uniform float uBloom;      // 0..1
uniform float uVig;        // 0..1

vec2 curve(vec2 uv) {
  vec2 c = uv * 2.0 - 1.0;
  // Bend outwards, then scale so the middle of each edge still meets the screen edge.
  // Nothing of the picture is cropped; only the corners are pulled in a little.
  c *= (1.0 + uCurve * dot(c, c)) / (1.0 + uCurve);
  return c * 0.5 + 0.5;
}

// Keep pixels square-edged but hide the stair-step at fractional scales.
vec2 sharpen(vec2 uv) {
  vec2 p = uv * uTexSize;
  vec2 f = fract(p);
  f = clamp((f - 0.5) * max(uScale, 1.0) + 0.5, 0.0, 1.0);
  return (floor(p) + f) / uTexSize;
}

void main() {
  vec2 uv = curve(vUv);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  vec2 suv = sharpen(uv);
  vec3 col = texture2D(uTex, suv).rgb;

  // A little glow from bright neighbours.
  if (uBloom > 0.0) {
    vec2 t = 1.0 / uTexSize;
    vec3 n = texture2D(uTex, suv + vec2(t.x, 0.0)).rgb + texture2D(uTex, suv - vec2(t.x, 0.0)).rgb
           + texture2D(uTex, suv + vec2(0.0, t.y)).rgb + texture2D(uTex, suv - vec2(0.0, t.y)).rgb;
    float l = dot(n * 0.25, vec3(0.299, 0.587, 0.114));
    col += n * 0.25 * uBloom * smoothstep(0.45, 0.95, l);
  }

  // One scanline per source row: bright in the middle of the row, darker at its edges.
  float row = fract(uv.y * uTexSize.y);
  float beam = 1.0 - pow(abs(row - 0.5) * 2.0, 2.6);
  col *= mix(1.0, 0.55 + 0.45 * beam, uScan) * (1.0 + uScan * 0.12);

  // Phosphor triads, only visible on dense screens.
  float tri = mod(floor(gl_FragCoord.x), 3.0);
  vec3 m = vec3(tri < 1.0 ? 1.0 : 1.0 - uMask, (tri >= 1.0 && tri < 2.0) ? 1.0 : 1.0 - uMask, tri >= 2.0 ? 1.0 : 1.0 - uMask);
  col *= m;

  // Vignette and softly rounded corners.
  vec2 d = vUv * 2.0 - 1.0;
  col *= 1.0 - uVig * dot(d, d) * 0.35;
  vec2 e = abs(uv * 2.0 - 1.0);
  col *= 1.0 - smoothstep(0.985, 1.0, max(e.x, e.y));

  gl_FragColor = vec4(col, 1.0);
}`;

export interface CrtParams {
  curve: number;
  scan: number;
  mask: number;
  bloom: number;
  vignette: number;
}

export const CRT_DEFAULTS: Readonly<CrtParams> = { curve: 0.06, scan: 0.6, mask: 0.14, bloom: 0.35, vignette: 0.8 };

/** Overlay canvas plus the shader program. `active` is true only while it is really drawing. */
export class CrtFilter {
  readonly canvas: HTMLCanvasElement;
  readonly supported: boolean;
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private tex: WebGLTexture | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private on = false;
  private lost = false;
  params: CrtParams = { ...CRT_DEFAULTS };

  constructor(host: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.id = 'crt';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.hidden = true;
    this.supported = this.init();
    if (this.supported) host.appendChild(this.canvas);
  }

  get active(): boolean {
    return this.on && !this.lost && this.supported;
  }

  private init(): boolean {
    try {
      const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
      if (!gl) return false;
      const compile = (type: number, src: string): WebGLShader => {
        const s = gl.createShader(type);
        if (!s) throw new Error('no shader');
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader failed');
        return s;
      };
      const prog = gl.createProgram();
      if (!prog) return false;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      for (const n of ['uTex', 'uTexSize', 'uScale', 'uCurve', 'uScan', 'uMask', 'uBloom', 'uVig']) this.u[n] = gl.getUniformLocation(prog, n);
      this.gl = gl;
      this.prog = prog;
      this.tex = tex;
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
        this.canvas.hidden = true;
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Turn the look on or off. Returns whether it is now showing. */
  enable(on: boolean): boolean {
    this.on = on && this.supported && !this.lost;
    this.canvas.hidden = !this.active;
    return this.active;
  }

  /** Match the visible canvas. Call after every resize. */
  resize(backingW: number, backingH: number, cssW: number, cssH: number): void {
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
  }

  /** Draw the 320x180 back buffer through the shader. */
  draw(back: HTMLCanvasElement, scale: number): void {
    const gl = this.gl;
    if (!this.active || !gl || !this.prog) return;
    try {
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, back);
      gl.uniform1i(this.u['uTex'] ?? null, 0);
      gl.uniform2f(this.u['uTexSize'] ?? null, SCREEN_W, SCREEN_H);
      gl.uniform1f(this.u['uScale'] ?? null, scale);
      const p = this.params;
      gl.uniform1f(this.u['uCurve'] ?? null, p.curve);
      gl.uniform1f(this.u['uScan'] ?? null, p.scan);
      gl.uniform1f(this.u['uMask'] ?? null, p.mask);
      gl.uniform1f(this.u['uBloom'] ?? null, p.bloom);
      gl.uniform1f(this.u['uVig'] ?? null, p.vignette);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } catch {
      // Any GL trouble: give up quietly and let the plain canvas show.
      this.lost = true;
      this.canvas.hidden = true;
    }
  }
}
