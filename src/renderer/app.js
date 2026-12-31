import { iso, parse, plus, LAST_STAGE } from '../dates.js';
import { newTopic, review, setDue, restart, rename, setNotes, sectionOf } from '../schedule.js';

const api = window.relearn;
const $ = (id) => document.getElementById(id);

// The review a topic at each stage is waiting for.
const REVIEW_NAME = ['1-day review', '3-day review', '1-week review', '1-month review'];
const UNDO_LIMIT = 50;

let topics = [];
let undoStack = [];
let canSave = false;
let today = iso();
let openMenu = null; // id of the topic whose actions are shown
let editing = null; // { id, field: 'name' | 'due' | 'notes' }
let reviewing = null; // id of the topic whose review panel is open
let recallDraft = ''; // what the user wrote from memory; never saved
let notesShown = false;
let focusRecall = false; // focus the recall box once, when the panel opens
let toastTimer = null;

// ---------- Small DOM helper ----------

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (value !== undefined && value !== false) el[key] = value;
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

// ---------- Dates for display ----------

function daysBetween(a, b) {
  return Math.round((parse(b) - parse(a)) / 86_400_000);
}

function showDate(text) {
  const date = parse(text);
  const sameYear = date.getFullYear() === parse(today).getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric',
  });
}

function relative(text) {
  const days = daysBetween(today, text);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

// ---------- Changing topics ----------

function newId() {
  const used = new Set(topics.map((t) => t.id));
  let id;
  do id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  while (used.has(id));
  return id;
}

/** Apply a change, keep the old list for Undo, save, and say what happened. */
function commit(next, message) {
  if (!canSave) return;
  undoStack.push(topics);
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
  topics = next;
  openMenu = null;
  editing = null;
  reviewing = null;
  render();
  save();
  toast(message, true);
}

function update(id, change, message) {
  commit(topics.map((t) => (t.id === id ? change(t) : t)), message);
}

function undo() {
  if (!canSave || undoStack.length === 0) return;
  topics = undoStack.pop();
  openMenu = null;
  editing = null;
  reviewing = null;
  render();
  save();
  toast('Undone', false);
}

async function save() {
  try {
    await api.saveTopics(topics);
  } catch (err) {
    toast(`Couldn't save: ${err.message}`, false, 10_000);
  }
}

// ---------- Rendering ----------

function render() {
  today = iso();
  $('today').textContent = parse(today).toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  });
  $('add-date').max = today;

  const query = $('search').value.trim().toLowerCase();
  const shown = query ? topics.filter((t) => t.name.toLowerCase().includes(query)) : topics;

  const groups = { due: [], pick: [], later: [] };
  for (const t of shown) groups[sectionOf(t, today)].push(t);
  groups.due.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
  groups.pick.sort((a, b) => a.last.localeCompare(b.last) || a.name.localeCompare(b.name));
  groups.later.sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));

  const none = topics.length === 0;
  $('empty').hidden = !none || !canSave;
  $('search').hidden = none;
  $('no-match').hidden = !(query && shown.length === 0);

  renderSection('sec-due', groups.due, !none && !query);
  renderSection('sec-pick', groups.pick, false);
  renderSection('sec-later', groups.later, false);
}

function renderSection(id, list, showWhenEmpty) {
  const section = $(id);
  section.hidden = list.length === 0 && !showWhenEmpty;
  section.querySelector('.count').textContent = list.length ? `(${list.length})` : '';
  const empty = section.querySelector('.section-empty');
  if (empty) empty.hidden = list.length > 0;
  section.querySelector('.topics').replaceChildren(...list.map(renderTopic));
}

function renderTopic(t) {
  const section = sectionOf(t, today);
  const isEditing = (field) => editing && editing.id === t.id && editing.field === field;

  const name = isEditing('name')
    ? nameEditor(t)
    : h('div', { class: 'topic-name' }, t.name);

  let primary = null;
  if (section === 'due') {
    primary = reviewing === t.id ? null : h('button', {
      type: 'button', class: 'primary', textContent: 'Review',
      onclick: () => {
        reviewing = t.id;
        recallDraft = '';
        notesShown = false;
        focusRecall = true;
        openMenu = null;
        editing = null;
        render();
      },
    });
  }

  const menuOpen = openMenu === t.id;
  const row = h('div', { class: 'topic-row' },
    h('div', { class: 'topic-main' },
      name,
      h('div', { class: 'topic-meta' }, meta(t, section)),
      t.notes && !isEditing('notes') && reviewing !== t.id ? h('div', { class: 'topic-notes' }, t.notes) : null),
    primary,
    h('button', {
      type: 'button', class: 'link', textContent: '⋯',
      title: 'More actions', ariaLabel: `More actions for ${t.name}`, ariaExpanded: String(menuOpen),
      onclick: () => { openMenu = menuOpen ? null : t.id; editing = null; reviewing = null; render(); },
    }),
  );

  return h('li', { class: 'topic' },
    row,
    section === 'pick' && !isEditing('due') ? dateEditor(t, 'Next review on', 'Set date', false) : null,
    isEditing('due') ? dateEditor(t, 'Next review on', 'Save', true) : null,
    isEditing('notes') ? notesEditor(t) : null,
    reviewing === t.id && section === 'due' ? reviewPanel(t) : null,
    menuOpen && !editing ? actions(t) : null,
  );
}

function meta(t, section) {
  const step = t.stage < LAST_STAGE ? REVIEW_NAME[t.stage] : 'date you picked';
  if (section === 'pick') return `Reviewed ${showDate(t.last)}. All fixed steps done.`;
  if (section === 'due') {
    const late = daysBetween(t.due, today);
    const when = late === 0 ? 'Due today' : `Due ${showDate(t.due)}`;
    return [
      late > 0 ? h('span', { class: 'late' }, `${when}, ${late} ${late === 1 ? 'day' : 'days'} late`) : when,
      ` · ${step}`,
    ];
  }
  return `Due ${showDate(t.due)}, ${relative(t.due)} · ${step}`;
}

function actions(t) {
  const edit = (field) => () => { editing = { id: t.id, field }; render(); };
  return h('div', { class: 'topic-actions' },
    h('button', { type: 'button', textContent: 'Rename', onclick: edit('name') }),
    h('button', { type: 'button', textContent: t.notes ? 'Edit notes' : 'Add notes', onclick: edit('notes') }),
    t.due !== null ? h('button', { type: 'button', textContent: 'Change next date', onclick: edit('due') }) : null,
    h('button', {
      type: 'button', textContent: 'Restart at 1 day',
      onclick: () => update(t.id, (x) => restart(x, today), `“${t.name}” restarted. Due tomorrow.`),
    }),
    h('button', {
      type: 'button', class: 'danger', textContent: 'Delete',
      onclick: () => commit(topics.filter((x) => x.id !== t.id), `Deleted “${t.name}”`),
    }),
  );
}

const RATING_BUTTONS = [
  { rating: 'forgot', label: 'Forgot' },
  { rating: 'hard', label: 'Hard' },
  { rating: 'good', label: 'Good' },
];

function reviewPanel(t) {
  const recall = h('textarea', {
    rows: 4, value: recallDraft, ariaLabel: 'What you remember',
    placeholder: 'Write down everything you remember, before you look anything up.',
    oninput: (e) => { recallDraft = e.target.value; },
  });
  if (focusRecall) {
    focusRecall = false;
    queueMicrotask(() => recall.focus());
  }

  let check;
  if (!t.notes) {
    check = h('p', { class: 'hint' }, 'Then check it against your material. Add notes from ⋯ to see them here next time.');
  } else if (notesShown) {
    check = h('div', { class: 'notes-box' }, h('span', { class: 'label' }, 'Your notes'), h('div', {}, t.notes));
  } else {
    check = h('button', {
      type: 'button', textContent: 'Check my notes',
      onclick: () => { notesShown = true; render(); },
    });
  }

  const outcome = (rating) => {
    const next = review(t, today, rating);
    return next.due ? `due ${relative(next.due)}` : 'pick a date';
  };

  return h('div', { class: 'review' },
    h('label', { class: 'label', htmlFor: `recall-${t.id}` }, 'What do you remember? (Not saved)'),
    Object.assign(recall, { id: `recall-${t.id}` }),
    check,
    h('div', { class: 'label' }, 'How did it go?'),
    h('div', { class: 'ratings' },
      RATING_BUTTONS.map(({ rating, label }) => h('button', {
        type: 'button', class: rating === 'good' ? 'primary' : '',
        onclick: () => rate(t, rating),
      }, h('span', { class: 'rating-name' }, label), h('span', { class: 'rating-next' }, outcome(rating)))),
      h('button', {
        type: 'button', class: 'link', textContent: 'Cancel',
        onclick: () => { reviewing = null; render(); },
      }),
    ),
  );
}

function rate(t, rating) {
  const next = review(t, today, rating);
  const msg = next.due === null
    ? `“${t.name}” reviewed. Pick the next date.`
    : rating === 'forgot'
      ? `“${t.name}” starts over. Due ${relative(next.due)}.`
      : `“${t.name}” is next due ${relative(next.due)}`;
  reviewing = null;
  update(t.id, () => next, msg);
}

function notesEditor(t) {
  const area = h('textarea', {
    rows: 4, value: t.notes || '', ariaLabel: 'Notes', maxLength: 5000,
    placeholder: 'Where the material is (chapter, pages, file, link) or key points.',
  });
  const saveNotes = () => {
    const value = area.value.trim();
    if (value === (t.notes || '')) { editing = null; render(); return; }
    update(t.id, (x) => setNotes(x, value), value ? `Notes saved for “${t.name}”` : `Notes removed from “${t.name}”`);
  };
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { editing = null; render(); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) saveNotes();
  });
  queueMicrotask(() => area.focus());
  return h('div', { class: 'notes-edit' },
    area,
    h('div', { class: 'inline' },
      h('button', { type: 'button', class: 'primary', textContent: 'Save notes', onclick: saveNotes }),
      h('button', { type: 'button', class: 'link', textContent: 'Cancel', onclick: () => { editing = null; render(); } }),
    ),
  );
}

function nameEditor(t) {
  const input = h('input', { type: 'text', value: t.name, maxLength: 200, ariaLabel: 'Topic name' });
  let done = false;
  const finish = (keep) => {
    if (done) return;
    done = true;
    const value = input.value.trim();
    if (keep && value && value !== t.name) {
      update(t.id, (x) => rename(x, value), `Renamed to “${value}”`);
    } else {
      editing = null;
      render();
    }
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  });
  input.addEventListener('blur', () => finish(true));
  queueMicrotask(() => { input.focus(); input.select(); });
  return input;
}

function dateEditor(t, label, buttonText, cancellable) {
  // A picked date must be in the future; a changed date can be today, which
  // makes the topic due now.
  const min = cancellable ? today : plus(today, { days: 1 });
  const input = h('input', {
    type: 'date', min, value: t.due && t.due >= min ? t.due : '', ariaLabel: label, required: true,
  });
  const submit = () => {
    if (!input.value || input.value < min) {
      input.reportValidity();
      return;
    }
    update(t.id, (x) => setDue(x, input.value), `“${t.name}” is next due ${showDate(input.value)}`);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
    if (e.key === 'Escape' && cancellable) { editing = null; render(); }
  });
  if (cancellable) queueMicrotask(() => input.focus());
  return h('div', { class: 'inline' },
    h('span', { class: 'label' }, label),
    input,
    h('button', { type: 'button', class: cancellable ? '' : 'primary', textContent: buttonText, onclick: submit }),
    cancellable ? h('button', {
      type: 'button', class: 'link', textContent: 'Cancel',
      onclick: () => { editing = null; render(); },
    }) : null,
  );
}

// ---------- Toast with Undo ----------

function toast(message, withUndo, ms = 6000) {
  $('toast-text').textContent = message;
  $('toast-undo').hidden = !withUndo;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, ms);
}

// ---------- Start ----------

function wireUp() {
  $('add-date').value = today;
  $('add').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('add-name').value.trim();
    const studied = $('add-date').value;
    if (!name || !studied || studied > today) return;
    const t = newTopic(newId(), name, studied);
    commit([...topics, t], `Added “${name}”. Due ${relative(t.due)}.`);
    $('add-name').value = '';
    $('add-date').value = today;
    $('add-name').focus();
  });

  $('search').addEventListener('input', render);
  $('toast-undo').addEventListener('click', undo);
  $('show-file').addEventListener('click', () => api.showDataFile());

  document.addEventListener('keydown', (e) => {
    const typing = (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox')
      || e.target instanceof HTMLTextAreaElement;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
      e.preventDefault();
      undo();
    }
    if (e.key === 'Escape' && (openMenu || reviewing)) {
      const keep = typing && !reviewing;
      if (!keep) { openMenu = null; reviewing = null; render(); }
    }
  });

  // Re-sort when the day changes while the window is open.
  const refreshIfNewDay = () => {
    if (iso() === today) return;
    render();
    if ($('add-date').value > today) $('add-date').value = today;
  };
  setInterval(refreshIfNewDay, 60_000);
  window.addEventListener('focus', refreshIfNewDay);
}

async function loadSettings() {
  const s = await api.getSettings();
  const box = $('open-at-login');
  box.checked = s.openAtLogin;
  box.disabled = !s.canSetOpenAtLogin;
  const hour = new Date(2000, 0, 1, s.reminderHour).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  $('footer-note').textContent = s.canSetOpenAtLogin
    ? `Relearn stays in the tray and reminds you once a day from ${hour} when something is due.`
    : `Relearn stays in the tray and reminds you once a day from ${hour} when something is due. Opening at sign-in works in the installed app only.`;
  box.addEventListener('change', () => api.setOpenAtLogin(box.checked));
}

async function start() {
  wireUp();
  const result = await api.loadTopics();
  if (result.ok) {
    topics = result.topics;
    canSave = true;
  } else {
    $('load-error').hidden = false;
    $('load-error-detail').textContent = `${result.file}: ${result.error}`;
    $('add').hidden = true;
  }
  render();
  await loadSettings();
}

start();
