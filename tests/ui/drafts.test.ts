import { expect, test } from 'vitest';
import { hasDraft, withDraft, withRestoredDraft } from '../../src/ui/drafts';

test('each topic keeps its own draft', () => {
  const drafts = withDraft(withDraft({}, 'a', 'Krebs cycle'), 'b', 'Bayes');
  expect(withDraft(drafts, 'a', 'Krebs cycle, ATP')).toEqual({ a: 'Krebs cycle, ATP', b: 'Bayes' });
  expect(drafts).toEqual({ a: 'Krebs cycle', b: 'Bayes' });
});

test('text is kept exactly as typed, and emptying it removes the draft', () => {
  const drafts = withDraft({}, 'a', '  one\n');
  expect(drafts).toEqual({ a: '  one\n' });
  expect(hasDraft(drafts, 'a')).toBe(true);
  for (const empty of ['', ' \n']) expect(hasDraft(withDraft(drafts, 'a', empty), 'a')).toBe(false);
});

test('undoing a review puts its text back, without losing anything written since', () => {
  expect(withRestoredDraft({ b: 'Bayes' }, 'a', 'Krebs')).toEqual({ a: 'Krebs', b: 'Bayes' });
  expect(withRestoredDraft({ a: 'ATP' }, 'a', 'Krebs')).toEqual({ a: 'Krebs\n\nATP' });
});

test('a topic without a draft has none, whatever its id', () => {
  expect(hasDraft({}, 'toString')).toBe(false);
});
