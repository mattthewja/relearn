# AGENTS.md

Guidance for AI coding agents working in this repository. Read
[CONTRIBUTING.md](CONTRIBUTING.md) as well: its commit, PR and attribution rules
apply to agents too.

## What Relearn is

A very small desktop app that tracks when to return to a study topic: spaced
repetition for whole topics, not flashcards. Free, open source (MIT), no ads,
no purchases, fully offline. Built with Electron. Windows first, then Linux.

Keep it small. Do not add features beyond those listed below. Out of scope:
accounts, sync, flashcards, statistics, auto-update.

## Behaviour

Scheduling:

1. A new topic is due 1 day after its study date. The study date defaults to
   today and can be set earlier.
2. A review is rated **Good**, **Hard** or **Forgot**. Good moves to the next
   step: 3 days, then 1 week, then 1 month. Hard repeats the same step.
   Forgot starts over at 1 day.
3. Each interval counts from the day the review was done, not the day it was due.
4. After the 1-month review the user picks the next date (Good or Hard), and
   is asked again at every later review. Until a date is picked the topic
   sits under "Pick the next date".
5. One month is the same day next month, or that month's last day if it is
   shorter (Jan 31 → Feb 28 or 29).

Screen: three lists (Due now, Pick the next date, Coming up); add, edit name,
notes, change next date, restart at 1 day, delete, undo, search. Review opens
a panel with a box for writing down what the user remembers (never saved), a
button to show the topic's notes, and the three ratings.

Desktop: closing the window hides it to the tray (menu: Open, Quit); starts at
login hidden, with a setting to turn that off; at most one notification per
day, only when something is due, checked on launch, on wake and periodically.

## Rules that are easy to break

- **Dates are local calendar dates stored as `YYYY-MM-DD`.** Never use
  `toISOString()` for them: it converts to UTC and can shift the day. Use the
  helpers in `src/dates.js`.
- **Data safety.** Topics live in one JSON file under
  `app.getPath('userData')`. Write to a temporary file and rename it. If the
  file can't be read, keep it and tell the user; never overwrite it with an
  empty list. Keep the data file path defined in one place.
- **Electron security.** Keep `contextIsolation: true` and
  `nodeIntegration: false`. Expose only the calls the page needs through the
  preload script.
- **Offline.** No network requests at runtime; fonts and assets are bundled.

## Data model

```json
{ "id": "t1", "name": "Cell respiration", "last": "2027-01-16", "stage": 1, "due": "2027-01-19", "notes": "Ch. 9" }
```

`stage` is the number of fixed steps finished (0–4). `due` is `null` while the
user still has to pick a date. `notes` is optional and left out when empty.

## Layout

- `src/dates.js`: local date helpers (`iso`, `parse`, `plus`, `dueFor`).
- `src/schedule.js`: what each action does to a topic; data validation.
- `src/main/`: Electron main process. `paths.js` is the one place that sets
  file locations; `store.js` reads and writes; `autostart.js` handles start at
  login; `main.js` has the window, tray, reminder and IPC.
- `src/preload.cjs`: the only API the page can call (`window.relearn`).
- `src/renderer/`: the screen (plain HTML, CSS and ES modules, no framework).
- `scripts/make-icons.js`: draws the icons in `src/assets/` and `build/`.

## Commands

```sh
npm install        # install dependencies
npm start          # run in development (data in a separate "Relearn-dev" folder)
npm test           # run unit tests (node:test)
npm run dist:win   # build the Windows installer into dist/
npm run icons      # regenerate icons
```

Set `RELEARN_USER_DATA` to a folder to run development builds against
scratch data.

## Platform notes

- Windows notifications need `app.setAppUserModelId` and behave differently in
  development than when installed: test them in the installed build.
- Test start-at-login only in the packaged app.
- Linux start-at-login needs a `.desktop` file in `~/.config/autostart`.
- Some Linux desktops hide tray icons; a single-instance lock makes relaunching
  reopen the existing window.

## Working here

- Ask the maintainer before creating or pushing to the GitHub repo.
- Add a test for any change to date logic.
- Record notable changes under **Unreleased** in [CHANGELOG.md](CHANGELOG.md).
