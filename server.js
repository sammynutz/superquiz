import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { demo } from './public/demo.js';
import { generateQuiz, signatures, validateQuiz } from './generation.js';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/style.css', ['style.css', 'text/css']],
  ...['app', 'game', 'demo'].map(name => ['/' + name + '.js', [name + '.js', 'text/javascript']])
]);
const publicDir = new URL('./public/', import.meta.url);
const day = 86_400_000;

export async function makeServer({ env = process.env, databasePath = env.QUIZ_DB || 'data/superquiz.sqlite', generator = generateQuiz } = {}) {
  if (databasePath !== ':memory:') await mkdir(dirname(resolve(databasePath)), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS quizzes (id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS generation_requests (requested_at INTEGER NOT NULL);
  `);
  const insert = db.prepare('INSERT INTO quizzes VALUES (?, ?, ?)');
  const get = db.prepare('SELECT data FROM quizzes WHERE id = ?');
  const all = db.prepare('SELECT data FROM quizzes ORDER BY created_at, rowid');
  const usage = db.prepare('SELECT count(*) AS count FROM generation_requests WHERE requested_at > ?');
  const reserve = db.prepare('INSERT INTO generation_requests VALUES (?)');
  const prune = db.prepare('DELETE FROM generation_requests WHERE requested_at <= ?');
  const configuredLimit = Number(env.QUIZ_DAILY_LIMIT ?? 12);
  const limit = Number.isSafeInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 12;
  let generating = false;
  const previous = () => [demo, ...all.all().map(row => JSON.parse(row.data))].flatMap(signatures);

  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET' && assets.has(path)) {
        const [file, type] = assets.get(path);
        const data = await readFile(new URL(file, publicDir));
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' });
        return res.end(data);
      }
      if (req.method === 'GET' && path === '/api/config') return json(200, { generation: Boolean(env.OPENAI_API_KEY) });
      if (req.method === 'GET' && /^\/api\/quizzes\/(demo|[a-f0-9-]{36})$/.test(path)) {
        const id = path.split('/').at(-1);
        if (id === 'demo') return json(200, demo);
        const row = get.get(id);
        return row ? json(200, JSON.parse(row.data)) : json(404, { error: 'Quiz ID not found.' });
      }
      if (req.method === 'POST' && path === '/api/quizzes') {
        if (req.headers['sec-fetch-site'] === 'cross-site' || req.headers['content-type'] !== 'application/json') {
          return json(403, { error: 'Generation requires a same-site JSON request.' });
        }
        if (!env.OPENAI_API_KEY) return json(503, { error: 'Quiz generation is disabled. You can still play the demo.' });
        if (generating) return json(429, { error: 'A quiz is already being generated. Try again shortly.' });
        const now = Date.now();
        db.exec('BEGIN IMMEDIATE');
        try {
          prune.run(now - day);
          if (usage.get(now - day).count >= limit) {
            db.exec('ROLLBACK');
            return json(429, { error: 'The daily generation limit has been reached. Shared quizzes and the demo are still available.' });
          }
          reserve.run(now);
          db.exec('COMMIT');
        } catch (error) {
          db.exec('ROLLBACK');
          throw error;
        }
        generating = true;
        try {
          const generated = await generator(previous(), env);
          const quiz = { ...generated, id: randomUUID() };
          db.exec('BEGIN IMMEDIATE');
          try {
            if (!validateQuiz(quiz, previous())) throw new Error('Quiz failed validation before saving');
            insert.run(quiz.id, JSON.stringify(quiz), Date.now());
            db.exec('COMMIT');
          } catch (error) {
            db.exec('ROLLBACK');
            throw error;
          }
          return json(201, quiz);
        } catch (error) {
          console.error('Quiz generation failed:', error.message);
          return json(502, { error: 'A complete, fresh quiz could not be generated. Try again or play the demo.' });
        } finally {
          generating = false;
        }
      }
      return json(404, { error: 'Page not found.' });
    } catch {
      return json(500, { error: 'Something went wrong. Please try again.' });
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const portFlag = process.argv.indexOf('--port');
  const port = Number(portFlag < 0 ? process.env.PORT ?? 3000 : process.argv[portFlag + 1]);
  const server = await makeServer();
  const hostFlag = process.argv.indexOf('--host');
  const host = hostFlag < 0 ? '0.0.0.0' : process.argv[hostFlag + 1];
  server.listen(port, host, () => console.log('Superquiz listening on port ' + port));
}
