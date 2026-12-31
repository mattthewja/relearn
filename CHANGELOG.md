# Changelog

Notable changes to Relearn are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

### Added

- Rate each review as Good, Hard or Forgot. Hard repeats the same wait;
  Forgot starts over at 1 day.
- Notes on each topic, shown on its card and during review.
- A review panel with a box for writing down what you remember before
  checking your notes. What you write there is not saved.

### Changed

- The Windows installer is now named `Relearn-Setup-<version>.exe`.
- **Reviewed** is now **Review**, which opens the review panel.

## 0.1.0 - 2026-12-30

### Added

- Project setup: AGENTS.md, CONTRIBUTING.md, PR template and .gitignore.
- Review schedule: 1 day, 3 days, 1 week, 1 month, then dates you pick.
- Window with Due now, Pick the next date and Coming up lists; add, rename,
  change date, restart, delete, undo and search.
- Safe saving to one JSON file; an unreadable file is kept and reported.
- Tray icon, start hidden at sign-in, and one daily reminder from 9:00.
- Windows installer.
