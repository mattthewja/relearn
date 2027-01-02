# Changelog

Notable changes to Relearn are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## 0.7.0 - 2027-01-01

### Added

- Write your own questions for a topic, with their answers, from its ⋯ menu, and
  study them whenever you like. They come in a different order each time. You
  compare your answer and choose **Missed**, **Partly** or **Got it**, which gives
  a score. Then you can keep studying what you don't know yet, mixed with
  questions you got. Studying questions doesn't change when the topic is due.
- **Edit questions** in the ⋯ menu lists a topic's questions, newest first. Search,
  change or delete them, see your average and past answers for each, and sort by
  how well you have done.
- Start a topic's questions from its review, with **Answer my questions**. Your score
  suggests a rating, which you can still change, and is saved with the review. You
  can also add a question while reviewing.
- **Progress**, a new view, shows how you have done over time: in every topic, one
  subject, or the topics you choose, by your reviews or your questions. Open it
  from the top of the window, or from a topic's ⋯ menu for just that topic.
- **Past reviews** shows your score and answers with each review, and each time you
  studied the questions on their own.

## 0.6.0 - 2027-01-01

### Added

- Give a topic a subject, such as a course, when you add it or from its ⋯ menu.
  Then show one subject at a time, in Calendar and Lists. Reminders still cover
  every topic.
- Each subject has a color, which you can change from a topic's ⋯ menu.
- Archive a topic you are done with, from its ⋯ menu, or a whole subject while it
  is shown. It stops asking for reviews and keeps its notes, history and place on
  the calendar. **Show archived** at the bottom of Lists brings topics back.

### Changed

- Relearn opens with the calendar.
- The calendar shows how a review went by shape: a circle for Good, a triangle
  for Hard, a cross for Forgot, a diamond for Studied and a ring for due. Once
  you use subjects, the color shows the subject.

## 0.5.0 - 2027-01-01

### Added

- Relearn suggests when to review next after the 1-month review: twice the last
  wait after Good, the same wait after Hard.
- Log a review you did on an earlier day: choose **Log a past review** in the
  topic's ⋯ menu, or select the day in the calendar and then **Log a review**.
  The next date counts from that day.
- Scroll between months in the calendar, so the end of one month and the start
  of the next can be seen together. The empty cells at a month's edges show the
  neighboring month's dates, faded; click one to go to that day.

### Changed

- After the 1-month review you choose how long to wait (days, weeks, months or
  years) as part of the review, instead of picking a date afterwards. The
  **Pick the next date** list is gone. Topics that were in it get the suggested
  date, counted from their last review.
- Changing the month in the calendar keeps the day you picked. **Today** goes
  back to today.
- A topic's ⋯ menu opens over the page instead of inside the card, so nothing
  moves. Opening it no longer closes a review or note you have open.

## 0.4.0 - 2026-12-31

### Added

- What you write in a review is now saved with it. **Past reviews**, in a
  topic's ⋯ menu, lists every review with its date, rating and text, newest
  first. You can delete the text from any of them.
- After **Hard** or **Forgot**, you can note what to work on. It shows on the
  topic until its next review. Press Enter to skip it. Notes can be added,
  changed and removed later in **Past reviews**.
- While reviewing, **Check my notes** also shows what you wrote last time, to
  compare. It stays hidden until you ask.
- Choose the day your week starts on in the calendar (**Preferences →
  Calendar**).

### Changed

- The calendar's weeks start on Monday unless you choose another day. Before,
  they followed Windows' regional settings.
- Undoing a review puts what you wrote back in its box.
- Selecting a day in the calendar now shows the same topic cards as **Lists**,
  for that day's topics. Everything in the ⋯ menu works there too, including
  notes and past reviews.

## 0.3.1 - 2026-12-31

### Fixed

- Closing a review, by accident or not, no longer loses what you wrote. The
  topic shows **Continue review** and the text is back when you open it, until
  you rate it or quit Relearn.
- Relearn now opens at sign-in after a new install even if you haven't opened it
  yet.
- Turning Relearn off in Windows' **Startup apps** settings is respected. Before,
  Relearn turned itself back on the next time it ran.
- **Preferences** shows whether Relearn will really open at sign-in, and says so
  if it can't.

## 0.3.0 - 2026-12-31

### Added

- Review a topic before it is due, from **Coming up**. The wait starts again
  from today, and Good keeps the same wait instead of moving on.
- Review topics from the calendar: select a day and click **Review** next to a
  topic that is due or coming up. On today, **Review early** lists every coming
  topic.
- Add topics from the calendar: select the day you studied, type the topic and
  press Enter.
- Export your topics, with notes and history, to a file you choose, and import
  them again on this or another computer (**Preferences → Backup**). Importing
  shows what the file holds first, then adds the topics you don't have or
  replaces your list. Undo reverses either one until you quit.

### Changed

- Buttons that can't be used right now look faded.

## 0.2.0 - 2026-12-30

### Added

- A **Calendar** view (Lists / Calendar at the top): reviews done on each day,
  coloured by rating, and reviews coming up, with the reminder time. Each
  topic now keeps a history of when it was studied and how each review went;
  history starts from this version.
- A **Preferences** window (button at the top, opens over the screen) with:
  - the theme: System, Light or Dark;
  - the daily reminder time, by the computer's clock (it was fixed at 9:00),
    and a switch to turn reminders off;
  - whether Relearn opens at sign-in;
  - the version, the data folder and a button to open it.
- Rate each review as Good, Hard or Forgot. Hard repeats the same wait;
  Forgot starts over at 1 day.
- Notes on each topic, shown on its card and during review.
- A review panel with a box for writing down what you remember before
  checking your notes. What you write there is not saved.

### Changed

- Rebuilt with Tauri, React, TypeScript and Motion in place of Electron. The
  installer is about 1.4 MB instead of 121 MB, and cards and panels animate
  (less so with the system's reduced-motion setting).
- The code is organised in clean architecture layers: domain, use cases with
  ports and DTOs, controllers, and adapters.
- **Reviewed** is now **Review**, which opens the review panel.
- The Windows installer is now named `Relearn_<version>_x64-setup.exe`.
  Uninstall 0.1.0 before installing; your topics are kept.
- The app ID is now `io.github.mattthewja.relearn` (was `com.relearn.app`).
- The installer offers to uninstall an older version first or install over
  it, and the uninstaller's **Delete the application data** box now also
  deletes your topics and settings. Leave it unticked to keep them.
- From this version on, later versions will open the topics and settings
  saved by earlier ones.

## 0.1.0 - 2026-12-30

### Added

- Project setup: AGENTS.md, CONTRIBUTING.md, PR template and .gitignore.
- Review schedule: 1 day, 3 days, 1 week, 1 month, then dates you pick.
- Window with Due now, Pick the next date and Coming up lists; add, rename,
  change date, restart, delete, undo and search.
- Safe saving to one JSON file; an unreadable file is kept and reported.
- Tray icon, start hidden at sign-in, and one daily reminder from 9:00.
- Windows installer.
