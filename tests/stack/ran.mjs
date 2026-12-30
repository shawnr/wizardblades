// A small Playwright reporter: writes down which test files ran and how long each took, to
// .coverage/ran.json. The coverage gate uses it to check that no file was left out, and
// npm run timings turns it into tests/stack/timings.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const RAN = root + '.coverage/ran.json';

export default class Ran {
  secs = {};
  onTestEnd(test, result){
    const key = `${test.parent.project().name}|${relative(root, test.location.file)}`;
    this.secs[key] = (this.secs[key] || 0) + result.duration/1000;
  }
  onEnd(){
    mkdirSync(root + '.coverage', {recursive: true});
    writeFileSync(RAN, JSON.stringify(Object.fromEntries(Object.entries(this.secs).sort().map(([k, s]) => [k, Math.round(s*10)/10])), null, 1) + '\n');
  }
  printsToStdio(){ return false; }
}
