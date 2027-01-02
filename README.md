# Relearn

A very small desktop app that tells you when to come back to something you
studied. It is spaced repetition for whole topics, with your own questions if you
want them.

Free and open source. No ads, no purchases, no account, and it works fully
offline.

## How it works

1. Add a topic you studied, with the day you studied it (today by default).
2. Relearn tells you when it is due: after **1 day**, then **3 days**, then
   **1 week**, then **1 month**. Each wait counts from the day you actually
   reviewed, so a late review never shortens the next gap.
3. When a topic is due, click **Review**. Write down what you remember, check
   it against your notes and what you wrote last time, then rate how it went:
   - **Good** moves on to the next, longer wait.
   - **Hard** repeats the same wait.
   - **Forgot** starts over at 1 day.

   After Hard or Forgot you can note what to work on. It shows on the topic
   until its next review.

   Studied it sooner? Review it early from **Coming up**. The wait then starts
   again from today, and Good keeps the same wait instead of moving on.
4. After the 1-month review, you choose how long to wait when you rate the
   review, and again at every later one. Relearn suggests 2 months, then 4, 8
   and 12 if it keeps going well.

**Lists**, at the top, has two lists: **Due now** and **Coming up**. Each topic can have notes, such as where the material is or a
few key points. What you write in each review is saved on your computer, and
**Past reviews** in a topic's ⋯ menu shows it with your notes on what to work on,
so you can see what you keep forgetting. You can also rename a topic, change its next date, restart it at
1 day, delete it, undo any change (Ctrl+Z), and search.

Want to check specific points? Choose **Add questions** in a topic's ⋯ menu and
write questions with their answers: definitions, "why" questions, anything. Study
them whenever you like, in a different order each time: write your answer, compare
it with the right one and how it went last time, and choose **Missed**, **Partly** or **Got
it**. You see a score at the end, and can keep studying: what you don't know yet
comes back, mixed with questions you got.
**Edit questions** in the same menu lists them, with a search and how you have done
on each, and can put your weakest first. Studying questions never changes when the topic is due. You can also start them
from a review, after writing down what you remember: your score then suggests Good,
Hard or Forgot, and is saved with the review. The choice stays yours.

Taking several courses? Give each topic a **subject**, when you add it or from its
⋯ menu, and show one subject at a time with the buttons at the top. Each subject
has its own color, which you can change. The daily reminder still covers every topic.

Finished a course? **Archive** its topics one by one from their ⋯ menus, or all at
once while its subject is shown. They stop asking for reviews, and their notes and
past reviews stay. **Show archived** at the bottom of Lists lets you restore them.

**Progress**, at the top, shows how you have done over time in one graph: every
topic, one subject, or the topics you choose, by your reviews or by your
questions. **Progress** in a topic's ⋯ menu opens it for that topic.

Relearn opens with the **Calendar**. Scroll through the months to see each review
you did, with a shape for how it went (circle Good, triangle Hard, cross Forgot,
diamond for a topic you studied), and the reviews coming up as rings. Once you
use subjects, the color shows the subject. Select a day to see just its
topics, with everything you can do in the lists, or to add a topic you studied
that day. Reviewed something away from your computer? Select the day and choose
**Log a review**, or use **Log a past review** in the topic's ⋯ menu.

Relearn lives in the system tray. Closing the window keeps it running; use
**Quit** in the tray menu to exit. It starts hidden when you sign in, and
shows at most one notification a day, when something is due. Open
**Preferences** at the top of the window to choose a light or dark theme,
choose the day your calendar weeks start on, change the reminder time (by your
computer's clock, 9:00 AM unless you change it) or turn reminders off, stop Relearn opening at sign-in, or back up your
topics.

## Install

### Windows

Download the installer from the [Releases](../../releases) page and run it:
`Relearn_<version>_x64-setup.exe` (version 0.1.0 used
`Relearn-Setup-0.1.0.exe`).

**Updating:** if an older version is installed, the installer asks whether
to uninstall it first or install over it. Version 0.1.0 was built
differently and isn't detected: uninstall it yourself in **Settings → Apps**
first.

**Uninstalling:** the uninstaller has a **Delete the application data**
checkbox. Leave it unticked to keep your topics (in `%APPDATA%\Relearn`) for
a later install; tick it to delete them.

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

From version 0.2.0 on, newer versions always open topics saved by older ones.

**Backing up or moving to another computer:** in **Preferences → Backup**,
**Export topics** saves a copy of everything, including notes, history and
everything you wrote in reviews.
**Import topics** reads such a copy (or a `topics.json` file), shows what is in
it, and lets you:

- **Add** the topics you don't have. The ones you already have stay as they
  are, even if the file's version is newer.
- **Replace** your whole list with the file's.

## Build from source

Relearn is built with [Tauri](https://tauri.app/), React, TypeScript and
Motion. You need [Node.js](https://nodejs.org/), Git, and
[Rust with the Tauri prerequisites](https://tauri.app/start/prerequisites/)
(on Windows: the Microsoft C++ Build Tools and WebView2, which Windows 11
already has).

```sh
npm install
npm run app        # run in development (uses a separate Relearn-dev data folder)
npm test           # run the tests
npm run dist       # build the Windows installer
```

The installer is written to `src-tauri/target/release/bundle/nsis/`. Start at
sign-in and notifications behave fully only in the installed build.

The code follows clean architecture (domain, use cases, adapters); see
[AGENTS.md](AGENTS.md) for the layout and rules.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
