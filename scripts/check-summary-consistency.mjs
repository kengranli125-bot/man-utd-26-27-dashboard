import { readFile } from 'node:fs/promises';
import { checkLeagueSummary } from './league-summary.mjs';

const file = process.argv[2] || new URL('../data/dashboard.json', import.meta.url);
const data = JSON.parse(await readFile(file, 'utf8'));
const problem = checkLeagueSummary(data);

if (problem) {
  console.error(`Summary consistency failed: ${problem}`);
  process.exitCode = 1;
} else {
  console.log(`Summary consistency passed: ${data.summary?.played ?? 'unknown'} matches; table ${data.standingsStatus || 'verified'}.`);
}
