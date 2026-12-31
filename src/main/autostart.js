// Start Relearn hidden when the user signs in.
// Only the packaged app registers itself: in development it would register
// the plain Electron program instead.
import { app } from 'electron';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const HIDDEN_FLAG = '--hidden';

export const canSetOpenAtLogin = () => app.isPackaged;

export async function setOpenAtLogin(enabled) {
  if (!canSetOpenAtLogin()) return;
  if (process.platform === 'linux') {
    await setLinuxAutostart(enabled);
  } else {
    app.setLoginItemSettings({ openAtLogin: enabled, args: [HIDDEN_FLAG] });
  }
}

// Electron's login setting covers Windows and macOS only. Linux desktops read
// .desktop files from ~/.config/autostart.
async function setLinuxAutostart(enabled) {
  const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  const file = path.join(configHome, 'autostart', 'relearn.desktop');
  if (!enabled) {
    await fs.rm(file, { force: true });
    return;
  }
  const exe = process.env.APPIMAGE || process.execPath;
  const entry = [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Relearn',
    `Exec="${exe}" ${HIDDEN_FLAG}`,
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, entry, 'utf8');
}
