# Superquiz

Superquiz is a dark, mobile-first general knowledge quiz for two or more people sharing a screen. Discuss each question and submit one team answer. A perfect run earns 35 points.

## Run locally

Use Node.js 24 or later. There are no runtime npm dependencies.

```sh
npm start
```

Open http://localhost:3000. The full demo works without credentials. For a generated quiz, create an ignored `.env` file with:

```dotenv
OPENAI_API_KEY=your-server-side-key
OPENAI_MODEL=gpt-4.1-mini
QUIZ_DAILY_LIMIT=12
```

Only the server reads the key. The generation endpoint calls the OpenAI Responses API with a strict structured output schema. It rejects incomplete quizzes and questions with previously used prompts or canonical answers, and checks identity names and aliases against saved quizzes. The database limits generation to 12 requests per rolling 24 hours by default, including failed generations. Demo play and share links do not use that budget.

## Deploy

Deploy the repo as a single Node.js 24+ web service on a VPS or a host that supports persistent disks. Use `npm start` as the start command and set `PORT` if the host supplies one. Terminate HTTPS at the host or reverse proxy. Set the environment variables above in the host's secret settings. Set `QUIZ_DB` to a SQLite filename on the persistent disk, such as `/var/data/superquiz.sqlite`. Back up that disk to retain generated quizzes and their URLs. With no key, the service runs in demo mode.

The app stores immutable quiz snapshots by ID in SQLite. Friends open the same ID independently, and cooperative teams play together on one screen. Attempts are kept in that browser, with a separate ID, quiz ID, completion time and per-answer points. The history view shows previous scores, category strengths and score distributions for that browser. A future authenticated attempts table can reuse those IDs and result fields. Disputes use a reversible team override, so scores are self-reported. Quiz answers are loaded with the quiz data for immediate client-side judging.

## Verify

Run `npm test` for scoring, answer matching, quiz validation, API configuration and share IDs. The OpenAI call is mocked by the tests.

For an iPhone Safari check, start the service and open it in portrait and landscape. Check that all controls fit without horizontal scrolling at 320px, 390px and on desktop, and that typing in the answer field does not zoom the page. Play the demo from start to finish. Select an option, submit a misspelling, challenge and undo a rejected answer, reveal hard-round options, and advance all five final clues. Confirm that feedback appears immediately, the score reflects the penalties, and History shows the attempt and updated distribution. Copy the share link and open it in a separate browser to verify that it starts the same quiz.
