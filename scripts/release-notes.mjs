// Prints the CHANGELOG.md section for a version, for the release notes.
// Usage: node scripts/release-notes.mjs 0.2.0
import { readFileSync } from 'node:fs';

const version = process.argv[2];
const lines = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8').split(/\r?\n/);
// Headings look like "## 0.2.0", with an optional date or [brackets].
const isHeading = (line) => line.startsWith('## ');
const versionOf = (line) => line.slice(3).trim().split(/\s/)[0].replace(/[[\]]/g, '');

const start = lines.findIndex((line) => isHeading(line) && versionOf(line) === version);
const after = lines.slice(start + 1);
const end = after.findIndex(isHeading);
const notes = after.slice(0, end === -1 ? undefined : end).join('\n').trim();

if (!version || start === -1 || !notes) {
  console.error(`CHANGELOG.md has no notes under "## ${version}".`);
  process.exit(1);
}
console.log(notes);
