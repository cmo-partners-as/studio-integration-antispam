/* Runs every case and prints one line each. Exit code 1 if any verdict moved,
   so this can stand in front of a deploy. */
'use strict';
const { check } = require('../lib/engine.js');
const cases = require('./cases.js');

const CTX = { ownHosts: ['cmopartners.co'] };
let bad = 0;

console.log('verdict   expected  score  case');
console.log('-'.repeat(78));
for (const c of cases) {
  const r = check(c.sub, CTX);
  const okay = r.verdict === c.expect;
  if (!okay) bad += 1;
  const mark = okay ? ' ' : '!';
  console.log(`${mark} ${r.verdict.padEnd(7)} ${c.expect.padEnd(9)} ${String(r.score).padStart(4)}   ${c.name}`);
  if (!okay || process.env.VERBOSE) {
    for (const reason of r.reasons) console.log(`      +${reason.weight} ${reason.code}: ${reason.detail}`);
  }
}
console.log('-'.repeat(78));
console.log(bad ? `РАСХОЖДЕНИЙ: ${bad} из ${cases.length}` : `все ${cases.length} случаев совпали`);
process.exit(bad ? 1 : 0);
