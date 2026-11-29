import { demo } from './demo.js';
import { availablePoints, recordGuess, challenge, summarize, MAX_SCORE, FINAL_INDEX } from './game.js';

const main = document.querySelector('#main');
const home = document.querySelector('#home');
const historyKey = 'superquiz.attempts.v1';
let page = 'home';
let game;
let generation = false;
let busy = false;
let attempts = readHistory();
let storageFailed = false;

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(historyKey) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, action, className = 'secondary') {
  const node = el('button', label, className);
  node.type = 'button';
  node.dataset.action = action;
  return node;
}

function heading(parent, text) {
  const node = el('h1', text);
  node.tabIndex = -1;
  parent.append(node);
  return node;
}

function updatePage(next, content) {
  page = next;
  main.replaceChildren(content);
  document.querySelectorAll('[data-nav]').forEach(node => {
    if (node.dataset.nav === next || (node.dataset.nav === 'home' && next !== 'history')) {
      node.setAttribute('aria-current', 'page');
    } else {
      node.removeAttribute('aria-current');
    }
  });
}

function showHome(focus = true) {
  updatePage('home', home.content.cloneNode(true));
  main.querySelector('[data-action=generate]').hidden = !generation;
  if (game && !game.finished) {
    main.querySelector('.actions').prepend(button('Resume quiz', 'resume', 'primary'));
    main.querySelector('[data-action=demo]').className = 'secondary';
  }
  if (focus) main.querySelector('h1').focus();
}

function status(message) {
  const node = main.querySelector('#home-status');
  if (node) {
    node.hidden = !message;
    node.textContent = message;
  }
}

function shareURL(id) {
  const url = new URL('/', location.origin);
  url.searchParams.set('quiz', id);
  return url.href;
}

function start(quiz) {
  game = { quiz, index: 0, clue: 0, assisted: false, results: [], rejectedGuess: null, finished: false };
  globalThis.history.replaceState(null, '', shareURL(quiz.id));
  renderGame();
}

function showStart() {
  globalThis.history.replaceState(null, '', '/');
  showHome();
}

async function loadQuiz(input, generate = false) {
  if (busy) return;
  let id = input.trim();
  if (/^https?:\/\//i.test(id)) {
    try {
      id = new URL(id).searchParams.get('quiz') ?? '';
    } catch {
      id = '';
    }
  }
  id = id.toLowerCase();
  if (!generate && id === 'demo') return start(demo);
  if (!generate && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    return status('Enter a valid quiz ID or share link.');
  }
  busy = true;
  main.querySelectorAll('.hero button, #join-form button').forEach(node => { node.disabled = true; });
  status(generate ? 'Generating a fresh quiz. This can take up to a minute.' : 'Loading quiz…');
  try {
    const response = await fetch(generate ? '/api/quizzes' : '/api/quizzes/' + id, generate ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }
    } : {});
    const quiz = await response.json();
    if (!response.ok) throw new Error(quiz.error);
    start(quiz);
  } catch (error) {
    if (page !== 'home') showHome(false);
    status(error instanceof TypeError || error instanceof SyntaxError ? 'Could not reach the quiz server. Try again.' : error.message);
  } finally {
    busy = false;
    main.querySelectorAll('.hero button, #join-form button').forEach(node => { node.disabled = false; });
  }
}

function score() {
  return game.results.reduce((total, result) => total + result.points, 0);
}

function renderGame() {
  const { quiz, index, clue, assisted, results } = game;
  const final = index === FINAL_INDEX;
  const q = final ? quiz.final : quiz.questions[index];
  const result = results[index];
  const points = availablePoints(index, assisted, clue);
  const choice = !final && (index < 10 && q.options.length > 0 || assisted);
  const view = el('section', null, 'game');
  const statusLine = el('div', null, 'status-line');
  statusLine.append(el('span', final ? 'Final question • 16 of 16' : 'Question ' + (index + 1) + ' of 16'),
    el('strong', score() + ' / ' + MAX_SCORE + ' pts'));
  const progress = el('progress');
  progress.max = 16;
  progress.value = results.length;
  progress.setAttribute('aria-label', 'Questions answered');
  const card = el('div', null, 'card');
  view.append(statusLine, progress, card);
  const round = final ? 'FINAL' : index < 5 ? 'EASY' : index < 10 ? 'MEDIUM' : 'HARD';
  const category = final ? round : round + ' / ' + q.category;
  card.append(el('p', category + ' · ' + points + (points === 1 ? ' POINT' : ' POINTS'), 'eyebrow'));
  const title = heading(card, final ? 'Who Am I?' : q.prompt);
  if (final) {
    const clues = el('ol', null, 'clues');
    for (const text of q.clues.slice(0, result ? 5 : clue + 1)) clues.append(el('li', text));
    card.append(clues);
  }
  if (result) {
    const feedback = el('div', null, 'feedback' + (result.points ? ' correct' : ''));
    const verdict = result.challenged ? 'CHALLENGE ACCEPTED' : result.correct ? 'CORRECT' : result.value ? 'INCORRECT' : 'PASSED';
    const resultTitle = el('h2', verdict + ' · +' + result.points + ' pts', 'eyebrow');
    resultTitle.tabIndex = -1;
    feedback.append(resultTitle, el('p', q.answer, 'answer'), el('p', q.explanation));
    if (result.value) feedback.append(el('p', 'Your answer: ' + result.value, 'muted'));
    const actions = el('div', null, 'actions');
    actions.append(button(final ? 'See results' : 'Next question', 'next', 'primary'));
    if (!result.correct && result.canChallenge) {
      actions.append(button(result.challenged ? 'Undo challenge' : 'Challenge answer', 'challenge'));
      if (result.challenged) feedback.append(el('p', 'Your team awarded credit for this answer.', 'muted'));
    }
    card.append(feedback, actions);
    updatePage('game', view);
    resultTitle.focus();
    return;
  }
  const form = el('form');
  form.id = 'answer-form';
  if (choice) {
    const options = el('div', null, 'options');
    options.setAttribute('role', 'radiogroup');
    options.setAttribute('aria-label', 'Answer options');
    q.options.forEach((option, i) => {
      const label = el('label', null, 'option');
      const radio = el('input');
      Object.assign(radio, { type: 'radio', name: 'answer', value: option, required: true });
      label.append(radio, el('span', String.fromCharCode(65 + i)), el('span', option));
      options.append(label);
    });
    form.append(options);
  } else {
    const label = el('label', 'Your team’s answer');
    label.htmlFor = 'answer';
    const input = el('input');
    Object.assign(input, { id: 'answer', name: 'answer', maxLength: 160, required: true, autocomplete: 'off', spellcheck: false });
    form.append(label, input);
  }
  const actions = el('div', null, 'actions');
  const submit = el('button', final ? 'Submit guess' : 'Lock in answer', 'primary');
  submit.type = 'submit';
  actions.append(submit);
  if (final && clue < 4) actions.append(button('Reveal next clue (' + (points - 1) + ' pts)', 'clue'));
  if (!final && index >= 10 && !assisted) actions.append(button('Reveal options (1 pt)', 'hint'));
  actions.append(button(final ? 'Give up and reveal answer' : 'Pass', 'pass', 'text-button'));
  if (final && game.rejectedGuess) {
    const feedback = el('p', 'Incorrect guess. Try again for the same points or reveal another clue if available.', 'notice');
    feedback.id = 'guess-feedback';
    form.querySelector('#answer').setAttribute('aria-describedby', feedback.id);
    form.prepend(feedback);
    actions.append(button('Challenge guess and reveal answer', 'challenge-guess', 'text-button'));
  }
  form.append(actions);
  card.append(form);
  updatePage('game', view);
  title.focus();
}

function record(value) {
  if (game.results[game.index]) return;
  recordGuess(game, value);
  renderGame();
  if (game.rejectedGuess) main.querySelector('#answer').focus();
}

function saveAttempt() {
  const attempt = {
    id: crypto.randomUUID?.() ?? Date.now().toString(36),
    quizId: game.quiz.id, title: game.quiz.title, completedAt: new Date().toISOString(),
    score: score(), results: game.results
  };
  attempts = [attempt, ...readHistory().filter(old => old.id !== attempt.id)];
  try {
    localStorage.setItem(historyKey, JSON.stringify(attempts));
  } catch {
    storageFailed = true;
  }
}

function scoreCard(view, attemptScore) {
  const card = el('div', null, 'card');
  const value = el('p', attemptScore, 'score');
  value.append(el('small', ' / ' + MAX_SCORE + ' pts'));
  card.append(value);
  view.append(card);
  return card;
}

function listCard(view, title, rows) {
  const card = el('section', null, 'card');
  const list = el('ul', null, 'data-list');
  for (const [label, value] of rows) {
    const row = el('li');
    row.append(typeof label === 'string' ? el('span', label) : label, el('strong', value));
    list.append(row);
  }
  card.append(el('h2', title), list);
  view.append(card);
}

function categoryCard(view, categories) {
  const entries = Object.entries(categories).sort(([, a], [, b]) => b.earned / b.possible - a.earned / a.possible);
  listCard(view, 'Category strengths', entries.map(([name, stat]) => [name, stat.earned + ' / ' + stat.possible + ' pts']));
}

function renderResults() {
  const view = el('section', null, 'dashboard');
  view.append(el('p', game.quiz.title, 'eyebrow'));
  const title = heading(view, 'Quiz complete');
  const card = scoreCard(view, score());
  if (storageFailed) card.append(el('p', 'Browser storage is unavailable. This score may be lost when you close the page.', 'muted'));
  const tools = el('div', null, 'share-tools');
  tools.append(el('p', 'Quiz ID: ' + game.quiz.id, 'muted'));
  const field = el('input');
  field.value = shareURL(game.quiz.id);
  field.readOnly = true;
  field.setAttribute('aria-label', 'Quiz share link');
  const actions = el('div', null, 'actions');
  actions.append(button('Copy share link', 'share', 'primary'), button('Play again', 'replay'), button('Back to play', 'home'));
  const message = el('p', null, 'muted');
  message.id = 'share-status';
  message.setAttribute('role', 'status');
  tools.append(field, actions, message);
  card.append(tools);
  categoryCard(view, summarize([{ score: score(), results: game.results }]).categories);
  updatePage('results', view);
  title.focus();
}

function renderHistory() {
  const view = el('section', null, 'dashboard');
  const title = heading(view, 'Quiz history');
  if (!attempts.length) {
    const empty = el('div', null, 'card');
    empty.append(el('p', 'Complete a quiz to see your team’s results here.'), button('Back to play', 'home', 'text-button'));
    view.append(empty);
  } else {
    const { categories, distribution } = summarize(attempts);
    view.append(el('p', attempts.length + ' completed on this browser', 'muted'));
    listCard(view, 'Previous quizzes', attempts.map(attempt => {
      const label = el('span');
      const replay = button(attempt.title, 'replay-history', 'text-button');
      replay.dataset.id = attempt.quizId;
      label.append(replay, el('small', new Date(attempt.completedAt).toLocaleDateString(), 'muted'));
      return [label, attempt.score + ' / ' + MAX_SCORE];
    }));
    listCard(view, 'Score distribution', distribution.map((count, i) => [i * 8 + '–' + (i === 4 ? 35 : i * 8 + 7) + ' pts', count]));
    categoryCard(view, categories);
  }
  updatePage('history', view);
  title.focus();
}

document.addEventListener('click', async event => {
  const target = event.target.closest('button[data-action]');
  if (!target) return;
  if (target.dataset.action === 'history') return renderHistory();
  if (target.dataset.action === 'home') return showStart();
  if (busy) return;
  switch (target.dataset.action) {
    case 'demo': return start(demo);
    case 'generate': return loadQuiz('', true);
    case 'resume':
      globalThis.history.replaceState(null, '', shareURL(game.quiz.id));
      return renderGame();
    case 'replay': return start(game.quiz);
    case 'replay-history':
      showHome(false);
      return loadQuiz(target.dataset.id);
    case 'hint':
      game.assisted = true;
      return renderGame();
    case 'clue':
      game.clue++;
      game.rejectedGuess = null;
      return renderGame();
    case 'pass': return record('');
    case 'challenge-guess':
      game.results.push(challenge(game.rejectedGuess));
      game.rejectedGuess = null;
      return renderGame();
    case 'challenge':
      game.results[game.index] = challenge(game.results[game.index]);
      return renderGame();
    case 'next':
      if (game.index === FINAL_INDEX) {
        game.finished = true;
        saveAttempt();
        return renderResults();
      }
      game.index++;
      game.assisted = false;
      return renderGame();
    case 'share': {
      const field = main.querySelector('.share-tools input');
      const message = main.querySelector('#share-status');
      try {
        await navigator.clipboard.writeText(field.value);
        message.textContent = 'Link copied.';
      } catch {
        field.focus();
        field.select();
        message.textContent = 'Copy the selected link to share it.';
      }
    }
  }
});

main.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.target);
  if (event.target.id === 'join-form') return loadQuiz(data.get('id'));
  if (event.target.id === 'answer-form') {
    const answer = data.get('answer')?.trim();
    if (answer) record(answer);
    else {
      const input = event.target.elements.answer;
      input.setCustomValidity('Enter your team’s answer or choose Pass.');
      input.reportValidity();
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
    }
  }
});

showHome(false);
const sharedQuiz = new URLSearchParams(location.search).get('quiz');
if (sharedQuiz !== null) void loadQuiz(sharedQuiz);
fetch('/api/config').then(response => response.json()).then(config => {
  generation = config.generation === true;
  const control = main.querySelector('[data-action=generate]');
  if (control) control.hidden = !generation;
}).catch(() => {});
