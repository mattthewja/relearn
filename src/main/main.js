import {
  app, BrowserWindow, Menu, Notification, Tray, ipcMain, nativeImage, powerMonitor, shell,
} from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setUpPaths, dataFile } from './paths.js';
import * as store from './store.js';
import { HIDDEN_FLAG, canSetOpenAtLogin, setOpenAtLogin } from './autostart.js';
import { iso } from '../dates.js';
import { dueCount } from '../schedule.js';

const APP_ID = 'com.relearn.app'; // must match "appId" in package.json
const REMINDER_HOUR = 9; // the daily reminder appears from 9:00 local time
const CHECK_EVERY_MS = 60 * 1000;

const here = path.dirname(fileURLToPath(import.meta.url));
const asset = (name) => path.join(here, '..', 'assets', name);

let win = null;
let tray = null;
let quitting = false;
let settings = null;
let notification = null; // kept so its click handler is not garbage-collected

setUpPaths();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Launching Relearn again (for example when the tray icon is hidden)
  // reopens the existing window.
  app.on('second-instance', showWindow);
  app.whenReady().then(start);
}

async function start() {
  // Windows needs an app ID for notifications. In development, Electron's
  // own executable path stands in for it.
  if (process.platform === 'win32') app.setAppUserModelId(app.isPackaged ? APP_ID : process.execPath);
  Menu.setApplicationMenu(null);

  settings = await store.loadSettings();
  await setOpenAtLogin(settings.openAtLogin).catch(() => {});

  registerIpc();
  createTray();
  createWindow({ show: !process.argv.includes(HIDDEN_FLAG) });

  checkReminder();
  setInterval(checkReminder, CHECK_EVERY_MS);
  powerMonitor.on('resume', checkReminder);
  powerMonitor.on('unlock-screen', checkReminder);
}

function createWindow({ show }) {
  win = new BrowserWindow({
    width: 560,
    height: 760,
    minWidth: 380,
    minHeight: 480,
    show: false,
    title: 'Relearn',
    icon: asset('icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, '..', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(here, '..', 'renderer', 'index.html'));
  if (show) win.once('ready-to-show', () => win.show());

  // Closing hides to the tray; Quit in the tray menu really quits.
  win.on('close', (event) => {
    if (!quitting) {
      event.preventDefault();
      win.hide();
    }
  });
  win.on('closed', () => { win = null; });

  // The page never navigates or opens windows.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
}

function showWindow() {
  if (!win) {
    // The window was closed some other way: make a new one.
    createWindow({ show: true });
    return;
  }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function quit() {
  quitting = true;
  app.quit();
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(asset('tray.png')));
  tray.setToolTip('Relearn');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open', click: showWindow },
    { type: 'separator' },
    { label: 'Quit', click: quit },
  ]));
  tray.on('click', showWindow);
}

app.on('before-quit', () => { quitting = true; });
// Keep running in the tray even if the window is gone.
app.on('window-all-closed', () => {});

// At most one reminder a day, only when something is due. Checked on launch,
// on wake and every minute, so a reminder missed while asleep is caught up.
async function checkReminder() {
  const now = new Date();
  const today = iso(now);
  if (now.getHours() < REMINDER_HOUR || settings.lastNotified === today) return;
  if (!Notification.isSupported()) return;

  const result = await store.peekTopics();
  if (!result.ok) return;
  const count = dueCount(result.topics, today);
  if (count === 0) return;

  settings = { ...settings, lastNotified: today };
  await store.saveSettings(settings).catch(() => {});

  notification = new Notification({
    title: 'Relearn',
    body: count === 1 ? '1 topic is due for review.' : `${count} topics are due for review.`,
    icon: asset('icon.png'),
  });
  notification.on('click', showWindow);
  notification.show();
}

function registerIpc() {
  // Only answer our own window.
  const handle = (channel, fn) => ipcMain.handle(channel, (event, ...args) => {
    if (!win || event.sender !== win.webContents) throw new Error('Unknown sender');
    return fn(...args);
  });

  handle('topics:load', () => store.loadTopics());
  handle('topics:save', async (topics) => { await store.saveTopics(topics); });
  handle('data:show', () => shell.showItemInFolder(dataFile()));
  handle('settings:get', () => ({
    openAtLogin: settings.openAtLogin,
    canSetOpenAtLogin: canSetOpenAtLogin(),
    reminderHour: REMINDER_HOUR,
  }));
  handle('settings:set-open-at-login', async (enabled) => {
    settings = { ...settings, openAtLogin: Boolean(enabled) };
    await setOpenAtLogin(settings.openAtLogin);
    await store.saveSettings(settings);
  });
}
