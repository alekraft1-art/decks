import { runTests } from './engine-tests.js';
import { runStoreTests } from './store-tests.js';
let failed = 0;
for (const r of [...runTests(), ...await runStoreTests()]) {
  if (!r.ok) failed++;
  console.log((r.ok ? 'pass ' : 'FAIL ') + r.name + (r.msg ? ' — ' + r.msg : ''));
}
process.exit(failed ? 1 : 0);
