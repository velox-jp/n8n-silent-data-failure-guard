// Runs the Free Guard code outside n8n against every case in test-data/free.
// n8n gives a Code node its input through $input.all(); this script imitates that.
// With "Always Output Data" on, n8n passes one empty item when the previous node returns nothing,
// so an empty run is given to the Guard as [{ json: {} }].
// Usage: node tests/run-free.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const code = readFileSync('workflows/free/guard-node-free.js', 'utf8');
const guard = new Function('$input', code);
const dir = 'test-data/free';
let failed = 0;

// The code inside the example workflow must be the same as guard-node-free.js.
const workflow = JSON.parse(readFileSync('workflows/free/silent-data-failure-guard-free.json', 'utf8'));
const node = workflow.nodes.find((n) => n.name === 'Silent Data Failure Guard');
if (!node || node.parameters.jsCode.trim() !== code.trim()) {
  console.log('FAIL  the Guard code in the example workflow differs from guard-node-free.js');
  failed += 1;
} else {
  console.log('PASS  example workflow uses the same Guard code');
}

for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const testCase = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const run = testCase.runs[testCase.runs.length - 1];
  const items = run.length === 0 ? [{ json: {} }] : run.map((json) => ({ json }));
  let status = 'success';
  let message = '';
  try {
    const out = guard({ all: () => items });
    if (out !== items) throw new Error('items were not passed through unchanged');
  } catch (err) {
    status = 'error';
    message = err.message;
  }
  const want = testCase.expect;
  const okStatus = status === want.status;
  const missing = (want.messageIncludes || []).filter((s) => !message.includes(s));
  const ok = okStatus && missing.length === 0;
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${file}  (${status}${message ? ': ' + message : ''})`);
  if (!okStatus) console.log(`      expected status ${want.status}`);
  if (missing.length) console.log(`      message is missing: ${missing.join(' / ')}`);
}

if (failed) {
  console.log(`${failed} case(s) failed`);
  process.exit(1);
}
console.log('all cases passed');
