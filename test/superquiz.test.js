import test from 'node:test';
import assert from 'node:assert/strict';
import { demo } from '../public/demo.js';
import { availablePoints, judge, recordGuess, challenge, matches, summarize, MAX_SCORE } from '../public/game.js';
import { generateQuiz, signatures, validateQuiz } from '../generation.js';
import { makeServer } from '../server.js';

test('complete perfect run reaches 35 points', () => {
  const results = [...demo.questions, demo.final].map((q, index) => judge(q, q.answer, index));
  const score = results.reduce((sum, row) => sum + row.points, 0);
  assert.equal(results.length, 16);
  assert.equal(score, MAX_SCORE);
  assert.deepEqual(summarize([{ score, results }]).distribution, [0, 0, 0, 0, 1]);
});

test('options and clues lower points; challenges use the original available points', () => {
  const hard = demo.questions[10];
  assert.equal(judge(hard, hard.answer, 10, { assisted: true }).points, 1);
  assert.equal(judge(hard, hard.options[0], 10, { assisted: true }).canChallenge, false);
  assert.deepEqual([0, 1, 2, 3, 4].map(clue => availablePoints(15, false, clue)), [5, 4, 3, 2, 1]);
  const rejected = judge(demo.final, 'Coleman', 15, { clue: 3 });
  assert.equal(rejected.points, 0);
  assert.equal(challenge(rejected).points, 2);
  assert.equal(challenge(challenge(rejected)).points, 0);
  const passed = judge(demo.final, '', 15);
  assert.equal(challenge(passed).points, 0);
});

test('Who Am I allows repeated guesses without spending points or recording a result', () => {
  const game = { quiz: demo, index: 15, clue: 0, results: Array(15).fill({ points: 0 }) };
  for (const guess of ['Marie Curie', 'Ada Lovelace', 'Grace Hopper']) {
    recordGuess(game, guess);
    assert.equal(game.results.length, 15);
    assert.equal(game.rejectedGuess.value, guess);
    assert.equal(game.rejectedGuess.max, 5);
  }
  recordGuess(game, 'Johnson');
  assert.equal(game.results[15].points, 5);
  assert.equal(game.rejectedGuess, null);
  recordGuess(game, 'Johnson');
  assert.equal(game.results.length, 16);
});

test('Who Am I gives credit at the current clue and allows giving up', () => {
  const game = { quiz: demo, index: 15, clue: 4, results: Array(15).fill({ points: 0 }) };
  recordGuess(game, 'Ada Lovelace');
  recordGuess(game, 'Katherine Johnson');
  assert.equal(game.results[15].points, 1);
  game.results.pop();
  recordGuess(game, 'Ada Lovelace');
  recordGuess(game, '');
  assert.equal(game.results[15].points, 0);
  assert.equal(game.rejectedGuess, null);
});

test('aliases, accents, initials, and typos work without fuzzing choices or years', () => {
  assert.equal(matches('shelley', demo.questions[5]), true);
  assert.equal(matches('wolfram', demo.questions[11]), true);
  assert.equal(matches('Tungtsen', demo.questions[11]), true);
  assert.equal(matches('Tungtsen', demo.questions[11], true), false);
  assert.equal(matches('Gabriel García Márquez', { answer: 'Gabriel G. Marquez', aliases: ['Gabriel Garcia Marquez'] }), true);
  assert.equal(matches('Tolkien', { answer: 'J. R. R. Tolkien', aliases: [] }), true);
  assert.equal(matches('1980', { answer: '1981', aliases: [] }), false);
});

test('validation checks counts, options, duplicate questions, and name-free clues', () => {
  assert.equal(validateQuiz(demo), true);
  assert.equal(validateQuiz(demo, signatures(demo)), false);
  const quiz = structuredClone(demo);
  quiz.questions[8].options = [];
  quiz.questions[6].options = [];
  assert.equal(validateQuiz(quiz), false);
  quiz.questions[6] = demo.questions[6];
  assert.equal(validateQuiz(quiz), true);
  quiz.final.clues[4] = 'I am Katherine Johnson.';
  assert.equal(validateQuiz(quiz), false);
  quiz.final.clues[4] = demo.final.clues[4];
  quiz.final.clues[0] = 'I was born in West Virginia.';
  assert.equal(validateQuiz(quiz), false);
});

test('generation uses server-held credentials and a strict JSON schema', async () => {
  const quiz = await generateQuiz([], { OPENAI_API_KEY: 'test-key' }, async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    const body = JSON.parse(request.body);
    assert.equal(body.text.format.strict, true);
    return new Response(JSON.stringify({ status: 'completed', output: [{ content: [
      { type: 'output_text', text: JSON.stringify(demo) }
    ] }] }));
  });
  assert.deepEqual(quiz, demo);
});

function dispatch(server, url, method = 'GET', headers = {}) {
  return new Promise(resolve => {
    const response = {
      setHeader() {},
      writeHead(status) { this.status = status; },
      end(body) {
        const raw = String(body);
        resolve({ status: this.status, body: raw.startsWith('{') ? JSON.parse(raw) : raw });
      }
    };
    server.emit('request', { method, url, headers }, response);
  });
}

test('demo and mobile viewport load without any credentials', async () => {
  const server = await makeServer({ databasePath: ':memory:', env: {} });
  try {
    const page = await dispatch(server, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, /name="viewport" content="width=device-width, initial-scale=1/);
    assert.match((await dispatch(server, '/style.css')).body, /@media \(min-width: 760px\)/);
    assert.equal((await dispatch(server, '/api/config')).body.generation, false);
    assert.deepEqual((await dispatch(server, '/api/quizzes/demo')).body, demo);
    assert.equal((await dispatch(server, '/api/quizzes', 'POST', { 'content-type': 'application/json' })).status, 503);
    assert.equal((await dispatch(server, '/.env')).status, 404);
  } finally {
    server.emit('close');
  }
});

test('generated quizzes are accessible by ID, with a shared daily budget', async () => {
  const generated = structuredClone(demo);
  generated.title = 'Fresh Quiz';
  const prefix = 'New ';
  generated.questions = generated.questions.map(q => ({
    ...q, prompt: prefix + q.prompt, answer: prefix + q.answer, options: q.options.map(option => prefix + option)
  }));
  generated.final.answer = 'Example Person';
  generated.final.aliases = ['Person'];
  const server = await makeServer({
    databasePath: ':memory:',
    env: { OPENAI_API_KEY: 'test-key', QUIZ_DAILY_LIMIT: '1' },
    generator: async () => generated
  });
  try {
    const headers = { 'content-type': 'application/json' };
    const created = await dispatch(server, '/api/quizzes', 'POST', headers);
    assert.equal(created.status, 201);
    assert.notEqual(created.body.id, 'demo');
    assert.deepEqual((await dispatch(server, '/api/quizzes/' + created.body.id)).body, created.body);
    assert.equal((await dispatch(server, '/api/quizzes', 'POST', headers)).status, 429);
    assert.equal((await dispatch(server, '/api/quizzes', 'POST', { ...headers, 'sec-fetch-site': 'cross-site' })).status, 403);
  } finally {
    server.emit('close');
  }
});
