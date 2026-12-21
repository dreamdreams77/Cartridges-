import { WORLD_CONTENT } from '../../src/content';
import { checkMaps } from '../mapcheck';

const problems = checkMaps(WORLD_CONTENT);
if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} problem(s)`);
  process.exitCode = 1;
} else console.log('Maps are clean.');
