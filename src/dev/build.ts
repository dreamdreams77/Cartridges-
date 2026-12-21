/** Facts about this build, filled in by Vite at build time (see vite.config.ts). */
export interface BuildInfo {
  version: string;
  commit: string;
  date: string;
  sourceFiles: number;
  sourceLines: number;
  testLines: number;
  runtimeDependencies: number;
}

declare const __BUILD__: BuildInfo | undefined;

const FALLBACK: BuildInfo = { version: '0.0.0', commit: 'dev', date: 'unknown', sourceFiles: 0, sourceLines: 0, testLines: 0, runtimeDependencies: 0 };

export function buildInfo(): BuildInfo {
  return typeof __BUILD__ === 'undefined' ? FALLBACK : __BUILD__;
}

const fmt = (n: number): string => n.toLocaleString('en-US');

/** The build log a developer finds on the desk in the Developer's Room. */
export function buildLines(info: BuildInfo = buildInfo()): string[] {
  return [
    `BUILD ${info.version}, commit ${info.commit}, ${info.date}.`,
    `${fmt(info.sourceLines)} lines of TypeScript in ${info.sourceFiles} files, and ${fmt(info.testLines)} lines of tests. ${info.runtimeDependencies === 0 ? 'No runtime dependencies.' : `${info.runtimeDependencies} runtime dependencies.`} No audio files. Every sound is synthesized.`,
    'The simulation never touches the screen, so it runs headless and replays exactly. If you are reading this in a browser, open the console and type cz.help().',
  ];
}
