# Relearn

A very small desktop app that tells you when to come back to something you
studied. It is spaced repetition for whole topics, not flashcards.

Free and open source. No ads, no purchases, no account, and it works fully
offline.

## How it works

1. Add a topic you studied, with the day you studied it (today by default).
2. Relearn tells you when it is due: after **1 day**, then **3 days**, then
   **1 week**, then **1 month**. Each wait counts from the day you actually
   reviewed, so a late review never shortens the next gap.
3. When a topic is due, click **Review**. Write down what you remember (this
   is never saved), check it against your notes, then rate how it went:
   - **Good** moves on to the next, longer wait.
   - **Hard** repeats the same wait.
   - **Forgot** starts over at 1 day.
4. After the 1-month review, you pick the next date yourself, and again after
   every later review.

The window has three lists: **Due now**, **Pick the next date** and
**Coming up**. Each topic can have notes, such as where the material is or a
few key points. You can rename a topic, change its next date, restart it at
1 day, delete it, undo any change (Ctrl+Z), and search.

Relearn lives in the system tray. Closing the window keeps it running; use
**Quit** in the tray menu to exit. It starts hidden when you sign in (you can
turn that off at the bottom of the window), and shows at most one notification
a day, from 9:00, when something is due.

## Install

### Windows

Download `Relearn-Setup-<version>.exe` from the
[Releases](../../releases) page and run it.

The installer is not code-signed, so Windows SmartScreen may warn that it
"protected your PC". Click **More info**, then **Run anyway**. Relearn
installs for your user only and needs no administrator rights. Uninstall it
from **Settings → Apps**.

### Linux

Linux builds are planned. Some desktops, GNOME in particular, need an
extension such as AppIndicator to show tray icons; launching Relearn again
always reopens its window.

## Your data

Topics are stored in one file, `topics.json`, on your computer:

- Windows: `%APPDATA%\Relearn\topics.json`
- Linux: `~/.config/Relearn/topics.json`

It is saved safely (written to a temporary file, then swapped in). If Relearn
ever can't read the file, it leaves it untouched and tells you where it is.

## Build from source

You need [Node.js](https://nodejs.org/) and Git.

```sh
npm install
npm start          # run in development (uses a separate Relearn-dev data folder)
npm test           # run the tests
npm run dist:win   # build the Windows installer into dist/
```

Start at sign-in and Windows notifications behave fully only in the installed
build.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
