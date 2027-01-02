# AGENTS.md

Guidance for AI coding agents working in this repository. Read
[CONTRIBUTING.md](CONTRIBUTING.md) as well: its commit, PR and attribution rules
apply to agents too.

## What Relearn is

A small desktop app that tracks when to return to a study topic: spaced
repetition for whole topics. Free, open source (MIT), no ads, no purchases,
fully offline. Built with Tauri 2, React, TypeScript and Motion. Windows
first; Linux comes later, after feature work.

Out of scope for now: accounts, sync, auto-update, and
scheduling individual questions, automatic grading and multiple choice.

## Behaviour

Scheduling:

1. A new topic is due 1 day after its study date. The study date defaults to
   today and can be set earlier.
2. A review is rated **Good**, **Hard** or **Forgot**. Good moves to the next
   step: 3 days, then 1 week, then 1 month. Hard repeats the same step.
   Forgot starts over at 1 day.
   A topic can also be reviewed before it is due. An early Good repeats the
   same step, like Hard. A review is early only while the step's own wait is
   still running: if the user postponed the date by hand and that wait has
   passed, Good moves on (`isEarlyReview`).
3. Each interval counts from the day the review was done, not the day it was due.
4. The Good that finishes the 1-month step, and every later Good or Hard, can't be
   saved without a wait: a number of days, weeks, months or years, up to 10 years.
   One is suggested (`suggestedWait`): after Good twice the time since the last
   review, after Hard the same time, in whole months from 1 to 12. So a topic
   always has a next date. Topics saved without one (up to 0.4.0) get it when
   loading (`withDate`).
5. One month is the same day next month, or that month's last day if it is
   shorter (Jan 31 → Feb 28 or 29).

Screen: two lists (Due now, Coming up); add, rename,
notes, change next date, restart at 1 day, delete, undo, search. Review opens
a panel with a box for writing down what the user remembers, a button to show
the topic's notes, what to work on and what was written last time (hidden until
asked for, so recalling doesn't turn into reading), and the three ratings. Good
saves at once, unless a wait has to be chosen. Hard and Forgot first ask for an
optional note on what to work on. The wait is asked for in the same step, with
the suggestion filled in; Enter saves. The latest review's note shows on the card until
the next review (`currentNote`). Rating always saves
the text with the review; there is no setting for it. Closing the panel keeps
the text, the note, the chosen rating and wait as the topic's draft, in memory, until
it is saved. Undoing a review puts its text and note back as the draft.

A topic's ⋯ menu (`ActionsMenu`) floats over the page and never moves it. It is not
a panel: opening it leaves the card's open panel as it is.

Subjects: a topic has one subject or none, set when adding it or from its ⋯ menu.
Names that differ only in capitals or outer spaces are the same (`subject.ts`).
The row of subjects under the header (`SubjectFilterBar`, hidden until one is in
use) limits Lists and Calendar, together with search. It only changes what is
shown: scheduling and the reminder cover every topic. A topic added while a
subject is shown gets it by default. When the shown subject has no topics left,
everything is shown (`usableFilter`). The choice isn't saved.
Each subject has one of eight colors (`SUBJECT_COLORS`), given automatically and
changed for the whole subject in the same editor. It is saved on every topic in
the subject, so it is exported and undone with them. The values in `styles.css`
were picked to stay apart with red-green color blindness: don't change one alone.

Archive: a topic (⋯ menu) or every topic in the shown subject, as one undoable
change. An archived topic is never due, isn't counted in the reminder, has no
ring on the calendar, and its schedule can't change until it is restored
(`requireActive`); what was done stays on the calendar. Its card has Restore
in place of Review. Lists shows archived topics behind Show archived, and search finds
them. Restoring keeps the step and date, so it may be due at once. Subjects
with only archived topics leave the row of subjects (`activeSubjects`) but keep
their color.

Past reviews (each topic's ⋯ menu) opens a `Dialog` listing the topic's
`history`, newest first, with what was written. The text of one review can be
deleted, and its note added, changed or removed; its rating and the schedule
stay. Closing the dialog keeps a note being typed.

Questions (each topic's ⋯ menu, archived ones too) opens a `Dialog` to write the topic's own
questions, each with an answer, and to study them (`questions.ts`). They follow
the topic's schedule and never have dates of their own; studying them doesn't
change it. Each question is asked once, in random order; the user writes an
answer if they like, sees the right one with how it went last time (hidden until
then), and has to choose Missed (0), Partly (½) or Got it (1) before the next one. That
round ends in a short summary and is saved. Keep studying then asks another
round, which isn't saved or scored: all those not known yet, mixed with about as
many that were (`keepStudying`). The user can stop between questions; those left
don't count. The review panel also has a button that starts them, and the summary
returns to the review. The score then suggests a rating (`suggestRating`: 80% Good,
50% Hard, less Forgot), which the user is free to ignore; stopping early suggests
none. The session is marked `review` and shown with the next review saved that day
(`studyInReview`), so undoing the review brings the suggestion back. Studying from
the ⋯ menu doesn't count for a review. Add a question in the review panel opens
only the form, as the other questions could give away what to write. An unfinished
session, and a question being typed, stay in memory when the dialog closes.
Past reviews also lists these sessions, with the questions as they were asked.
The dialog lists questions newest first, without their answers so that studying
isn't spoiled. It has a search, and each question's stats: its average and every
saved answer. It can be sorted by that average, with those never answered last.

Progress (third view in the header) is one graph of results over time
(`GetProgress`, `progress.ts`), from 0 to 100%: reviews (Good 100, Hard 50, Forgot 0)
or the scores of questions. What it shows depends only on its filters: the shared
row of subjects, the chosen topics (none means all), reviews or questions, and the time.
Opening it only sets them: from the header all topics, from a topic's ⋯ menu that
topic, from Edit questions that topic's questions. Don't add separate graphs. A
thin line for each topic has its subject's color (up to four topics also get
names, and patterns when they share a color); the thick one is all of them
together. Every point is the average of a day, week or month, depending on the
time shown: single reviews jump between 0, 50 and 100. Archived topics count. The lists below it have the
same numbers, for those who can't use the graph.

Calendar (Calendar / Lists / Progress switch in the header; Relearn opens with the calendar): month grids one below the
other, in an area that scrolls (`CalendarMonths`). Only the months in view are
drawn, from positions worked out in `src/ui/months.ts`, so a month's height must
stay predictable. Scrolling and the arrows never change the picked day; Today
does. Cells outside a month show faded dates without marks. Past days show
what was done, from each topic's `history`, by shape (`Mark`): Good a circle, Hard a
triangle, Forgot a cross, Studied (added or restarted) a diamond. The color is the
subject's, gray without one; while no subject is in use, each result has its own
color. Reviews waiting show as rings on
their due date, or on today when late. The calendar is a filter: selecting a day shows the same
lists and topic cards as Lists (the shared `TopicLists`), with only the
topics done or due that day, so every card action works there. The cards also
say what was done that day. Never build separate calendar versions of them.
Days with something due show the reminder time; today also has a Review early
button that lists every other coming topic. Today and earlier days also have a
field to add a topic studied that day. Earlier days have a Log a review button
(`LogReview`): a search and the same cards, which record a review on that day
(`logReview`) with the usual rules, counted from it. It has no recall box, only
the note. Topics studied or reviewed after that day can't be chosen and are
listed with the reason. Log a past review in a topic's ⋯ menu (`LogPanel`) does
the same from any card, with a field for the day. History starts when it was added; older data has none.

Desktop: closing the window hides it to the tray (menu: Open, Quit); starts at
sign-in hidden, with a setting to turn that off; at most one notification per
day, from the reminder time chosen in Preferences (local computer time,
default 09:00), only when something is due and reminders are on; relaunching
reopens the window.

Preferences (header button) opens a dialog over the screen (the shared
`Dialog` component). Sections: Appearance (theme System / Light / Dark; the
page follows it through CSS `color-scheme`, the window frame through the
`WindowTheme` port), Calendar (the day the week starts on, default Monday,
`weekStartsOn`: 0 is Sunday), Reminders (on/off, time), Startup (open at sign-in),
Backup (export, import), About (version, license, data folder, open it). New
settings go there as new sections, not into the main layout. Settings live in
`settings.json` next to `topics.json`.

Export and import use the `topics.json` format, so a copy of that file can be
imported. Choosing a file only shows a preview; the user then adds the topics
whose id they don't have (theirs are never changed) or replaces the list. An
import is one undoable change. Unreadable topics can't be exported.

## Architecture

Clean architecture. Dependencies point inward only:

```text
ui ──► interface ──► application ──► domain
                          ▲
infrastructure ───────────┘   (implements application ports)
composition: wires everything; the only module that imports from every layer
```

| Layer | Folder | Holds | May import |
| --- | --- | --- | --- |
| Domain | `src/domain/` | Entities (`Topic`), value objects (`LocalDate`), the schedule, business rules, `DomainError`. Pure functions, no I/O. | Nothing outside domain |
| Application | `src/application/` | Use cases (`usecases/`, one class per action with `execute()`), ports (interfaces in `ports.ts`), DTOs and mappers (`dto.ts`), `TopicWorkspace` (load, ordered changes, saving, undo). | domain |
| Interface | `src/interface/` | Controllers that the UI calls (validate raw input, call use cases, return DTOs) and background schedulers. | application, domain |
| Infrastructure | `src/infrastructure/` | Adapters for ports: `tauri/` (data files, notifications, autostart, window theme, app info, export and import files), `memory/` (tests and browser preview), `system/` (clock, ids). | application, domain |
| UI | `src/ui/` | React components, hooks, formatting, styles, Motion animations. Works only with controllers and DTOs. | interface, application DTO types |
| Composition | `src/composition/container.ts` | Builds adapters, use cases and controllers. | everything |
| Native shell | `src-tauri/` | Rust: window, tray, single instance, plugins, and the `read_data` / `write_data` / `reveal_data` / `export_file` / `import_file` / `app_info` commands. No study logic. | — |

Rules:

- Business rules go in the domain. The UI never computes schedules or
  sections; it reads them from DTOs (for example `ratingOutcomes`).
- A new action is a new use case plus a controller method. Use cases change
  topics only through `TopicWorkspace.mutate`, which runs changes in order,
  saves them, rolls back on a failed save, and records undo history.
- Use cases return `ChangeDto` describing what happened; the UI turns it into
  words (`src/ui/format.ts`).
- New I/O starts as a port in `application/ports.ts` with a memory adapter
  for tests, then a Tauri adapter.
- The UI must not import from `domain/` or `infrastructure/`.

## Rules that are easy to break

- **Dates are local calendar dates stored as `YYYY-MM-DD`.** Never use
  `toISOString()` for them: it converts to UTC and can shift the day. Use
  `src/domain/localDate.ts`.
- **Data safety.** Topics live in `topics.json` in the folder set by
  `data_dir()` in `src-tauri/src/storage.rs` (the one place for file
  locations): `%APPDATA%\Relearn` on Windows, `~/.config/Relearn` on Linux,
  the same as version 0.1. Writes go to a temporary file, are flushed, then
  renamed. If the file can't be read, it is kept and the user is told;
  `TopicWorkspace` refuses changes and Rust refuses to overwrite a file that
  isn't valid JSON. Never save an empty list over unreadable data.
- **Compatibility.** From 0.2.0 on, every version must open the topics and
  settings saved by earlier ones, and install over them. New fields are
  optional or have a default; a changed field needs a migration when loading.
  The files in `tests/fixtures/` are what released versions saved: never edit
  them. Add new ones when a release changes the format.
- **Installer.** Every Windows installer must offer to uninstall an older
  version first or install over it (Tauri's reinstall page), and the
  uninstaller must let the user keep or delete their data. Tauri's "Delete
  the application data" box only removes the bundle-id folder, so
  `src-tauri/windows/hooks.nsh` also removes `%APPDATA%\Relearn`. If
  `data_dir()` changes, change the hook too.
- **Security.** Keep the CSP in `tauri.conf.json`. Grant only the plugin
  permissions the window needs in `src-tauri/capabilities/default.json`. The
  Rust data commands accept only the file names in `DATA_FILES`. Export and
  import open the system's dialogs from Rust (`transfer.rs`), so the page
  never chooses a path; don't give the page dialog or file-system access.
- **Offline.** No network requests at runtime; fonts and assets are bundled.
- **Motion.** Keep animations short. `MotionConfig reducedMotion="user"` in
  `App.tsx` respects the system's reduced-motion setting.

## Data model

```json
{
  "id": "t1", "name": "Cell respiration", "last": "2027-01-16", "stage": 1, "due": "2027-01-19", "notes": "Ch. 9", "subject": "Biology", "subjectColor": "blue",
  "history": [{ "date": "2027-01-15", "result": "studied" }, { "date": "2027-01-16", "result": "good", "recall": "Glycolysis, then the Krebs cycle" }]
}
```

`stage` is the number of fixed steps finished (0–4). `due` can be `null` in files
from 0.4.0 and earlier; it is filled in when loading. `notes`, and `subject` with `subjectColor` (from 0.6.0), are optional and left out when empty.
`questions` (from 0.7.0) lists `{ id, question, answer }`, and `studies` each time
they were studied: `{ date, answers, unanswered, after, review }`, where an answer is
`{ id, question, result, text }` with the result `missed`, `partly` or `got`, and
`after` is how many `history` entries there were. `review` is `true` when they were
answered as part of a review, or left out. They are kept apart from
`history` so that 0.6.0 can still open the file. Empty ones are left out.
`history` lists what was done, oldest first: `studied` (added or restarted)
or a rating (`good`, `hard`, `forgot`). It is optional; topics saved before it
existed have none. `archived` is `true` or left out (from 0.6.0). A review's optional `recall` is what the user wrote, at most
5,000 characters, and `note` what to work on next, at most 500. Both are left out
when empty (from 0.4.0).

## Commands

```sh
npm install        # install dependencies (Rust is also needed for the app)
npm run app        # run the app in development (data in "Relearn-dev")
npm run dev        # run only the screen in a browser, with in-memory data
npm test           # unit tests (Vitest)
npm run typecheck  # TypeScript
cargo test --manifest-path src-tauri/Cargo.toml   # Rust tests
npm run dist       # build the Windows installer (src-tauri/target/release/bundle/nsis)
npm run icons      # redraw the icon and regenerate every size
```

Set `RELEARN_DATA_DIR` to a folder to run development builds against scratch
data.

## Platform notes

- Notifications, start at sign-in and the app ID behave fully only in the
  installed build: test them there.
- Start at sign-in uses `tauri-plugin-autostart` with the `--hidden` flag;
  only installed builds register it. The app repairs a missing entry at launch;
  the installer adds it on a new install (`src-tauri/windows/hooks.nsh`). Never
  turn it back on at launch if the user turned it off in Windows' settings
  (`startup.rs` tells the two apart). `--hidden` is in both places.
- Some Linux desktops hide tray icons; the single-instance plugin makes
  relaunching reopen the window.

## Working here

- Ask the maintainer before creating repos, pushing to `main`, or publishing releases.
- Add tests for any change to the domain or a use case.
- CI (`.github/workflows/ci.yml`) must pass before merging. Pin actions to a
  commit. Pushing a `v*` tag prepares a draft release, so ask first; the steps
  are in CONTRIBUTING.md.
- Record notable changes under **Unreleased** in [CHANGELOG.md](CHANGELOG.md).
