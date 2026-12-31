// Reading and writing the topics and settings files.
import fs from 'node:fs/promises';
import path from 'node:path';
import { dataFile, settingsFile } from './paths.js';
import { problemWith } from '../schedule.js';

// Saving is allowed only after the topics file was read successfully, so an
// unreadable file is never replaced by whatever the page holds (an empty list).
let loaded = false;
let writes = Promise.resolve();

async function readTopics() {
  const file = dataFile();
  let text;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { ok: true, topics: [] };
    return { ok: false, file, error: err.message };
  }
  try {
    const topics = JSON.parse(text);
    const problem = problemWith(topics);
    if (problem) throw new Error(problem);
    return { ok: true, topics };
  } catch (err) {
    return { ok: false, file, error: err.message };
  }
}

/** Load topics for the page. Returns { ok, topics } or { ok: false, file, error }. */
export async function loadTopics() {
  const result = await readTopics();
  loaded = result.ok;
  return result;
}

/** Read topics without changing whether saving is allowed (for reminders). */
export const peekTopics = readTopics;

export function saveTopics(topics) {
  if (!loaded) return Promise.reject(new Error('Topics were not loaded, so they were not saved.'));
  const problem = problemWith(topics);
  if (problem) return Promise.reject(new Error(problem));
  return queueWrite(dataFile(), topics);
}

const DEFAULT_SETTINGS = { openAtLogin: true, lastNotified: null };

export async function loadSettings() {
  try {
    const saved = JSON.parse(await fs.readFile(settingsFile(), 'utf8'));
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  return queueWrite(settingsFile(), settings);
}

// One write at a time, in order.
function queueWrite(file, value) {
  const run = writes.catch(() => {}).then(() => writeAtomic(file, JSON.stringify(value, null, 2)));
  writes = run;
  return run;
}

// Write to a temporary file, flush it to disk, then rename it over the real
// file, so a crash leaves either the old file or the new one, never half.
async function writeAtomic(file, text) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  const handle = await fs.open(tmp, 'w');
  try {
    await handle.writeFile(text, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  await renameWithRetry(tmp, file);
}

// On Windows, antivirus or indexing can briefly lock the file.
async function renameWithRetry(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fs.rename(from, to);
    } catch (err) {
      const busy = ['EPERM', 'EACCES', 'EBUSY'].includes(err.code);
      if (!busy || attempt >= 5) throw err;
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}
