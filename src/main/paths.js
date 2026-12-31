// The one place that decides where Relearn keeps its files.
// To share topics between Windows and Linux later, point dataFile() at a
// file on a shared partition.
import { app } from 'electron';
import path from 'node:path';

/** Call once, before the app is ready. */
export function setUpPaths() {
  if (app.isPackaged) return;
  // Development runs keep their own data, away from the installed app's.
  const override = process.env.RELEARN_USER_DATA;
  app.setPath('userData', override || `${app.getPath('userData')}-dev`);
}

export const dataFile = () => path.join(app.getPath('userData'), 'topics.json');
export const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
