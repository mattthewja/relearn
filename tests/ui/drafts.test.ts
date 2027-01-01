import { expect, test } from 'vitest';
import { draftKey, draftOf, EMPTY_DRAFT, hasDraft, withDraft, withNoteEdit, withRestoredDraft } from '../../src/ui/drafts';

const draft = (part: object) => ({ ...EMPTY_DRAFT, ...part });

test('each topic keeps its own draft', () => {
  const drafts = withDraft(withDraft({}, 'a', { recall: 'Krebs cycle' }), 'b', { recall: 'Bayes' });
  expect(withDraft(drafts, 'a', { note: 'ATP count' }))
    .toEqual({ a: draft({ recall: 'Krebs cycle', note: 'ATP count' }), b: draft({ recall: 'Bayes' }) });
  expect(drafts).toEqual({ a: draft({ recall: 'Krebs cycle' }), b: draft({ recall: 'Bayes' }) });
});

test('text is kept exactly as typed, and emptying it removes the draft', () => {
  const drafts = withDraft({}, 'a', { recall: '  one\n' });
  expect(draftOf(drafts, 'a').recall).toBe('  one\n');
  for (const empty of ['', ' \n']) expect(hasDraft(withDraft(drafts, 'a', { recall: empty }), 'a')).toBe(false);
});

test('a chosen rating alone is a draft, and going back keeps the note', () => {
  const chosen = withDraft({}, 'a', { rating: 'hard' });
  expect(hasDraft(chosen, 'a')).toBe(true);
  expect(hasDraft(withDraft(chosen, 'a', { rating: null }), 'a')).toBe(false);
  const noted = withDraft(chosen, 'a', { note: 'ATP' });
  expect(withDraft(noted, 'a', { rating: null })).toEqual({ a: draft({ note: 'ATP' }) });
  expect(withDraft(noted, 'a', EMPTY_DRAFT)).toEqual({});
});

test('a changed wait is kept with its rating', () => {
  const chosen = withDraft({}, 'a', { rating: 'good', wait: { count: '3', unit: 'weeks' } });
  expect(draftOf(chosen, 'a').wait).toEqual({ count: '3', unit: 'weeks' });
  expect(withDraft(chosen, 'a', { rating: null, wait: null })).toEqual({});
});

test('undoing a review puts its text back, without losing anything written since', () => {
  expect(withRestoredDraft({ b: draft({ recall: 'Bayes' }) }, 'a', { recall: 'Krebs', note: null }))
    .toEqual({ a: draft({ recall: 'Krebs' }), b: draft({ recall: 'Bayes' }) });
  expect(withRestoredDraft({ a: draft({ recall: 'ATP', note: 'steps' }) }, 'a', { recall: 'Krebs', note: 'order' }))
    .toEqual({ a: draft({ recall: 'Krebs\n\nATP', note: 'order\n\nsteps' }) });
  expect(withRestoredDraft({}, 'a', { recall: null, note: null })).toEqual({});
});

test('a review logged on an earlier day has its own draft', () => {
  const drafts = withDraft(withDraft({}, draftKey('a'), { recall: 'Krebs' }), draftKey('a', '2027-01-18'), { note: 'ATP' });
  expect(draftOf(drafts, 'a')).toEqual(draft({ recall: 'Krebs' }));
  expect(hasDraft(drafts, draftKey('a', '2027-01-17'))).toBe(false);
});

test('a topic without a draft has none, whatever its id', () => {
  expect(hasDraft({}, 'toString')).toBe(false);
  expect(draftOf({}, 'toString')).toBe(EMPTY_DRAFT);
});

test('a note being edited stays open when emptied, and closes on null', () => {
  const edits = withNoteEdit({ 'b:0': 'x' }, 'a:1', '');
  expect(edits).toEqual({ 'a:1': '', 'b:0': 'x' });
  expect(withNoteEdit(edits, 'a:1', null)).toEqual({ 'b:0': 'x' });
});
