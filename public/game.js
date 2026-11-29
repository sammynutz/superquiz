export const MAX_SCORE = 35;
export const FINAL_INDEX = 15;

export function normalize(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function withoutInitials(value) {
  const words = value.split(' ');
  return words.length > 1 ? words.filter(word => word.length > 1).join(' ') : value;
}

function distance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  rows[0] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

export function matches(value, question, choice = false) {
  const input = normalize(value);
  if (choice) return input === normalize(question.answer);
  if (!input) return false;
  return [question.answer, ...question.aliases].some(answer => {
    const candidate = normalize(answer);
    const a = withoutInitials(input);
    const b = withoutInitials(candidate);
    if (input === candidate || (a && a === b)) return true;
    const minLength = Math.min(a.length, b.length);
    return minLength >= 5 && !/\d/.test(a + b) && distance(a, b) <= (minLength >= 14 ? 2 : 1);
  });
}

export function availablePoints(index, assisted = false, clue = 0) {
  if (index === FINAL_INDEX) return 5 - clue;
  if (index < 5) return 1;
  if (index < 10) return 2;
  return assisted ? 1 : 3;
}

export function judge(question, value, index, { assisted = false, clue = 0 } = {}) {
  const max = availablePoints(index, assisted, clue);
  const choice = index < 5 || (index < 10 && question.options.length > 0) || assisted;
  const correct = matches(value, question, choice);
  return { category: question.category ?? 'Who Am I?', value, max, correct,
    points: correct ? max : 0, challenged: false, canChallenge: !choice && Boolean(value.trim()) };
}

export function recordGuess(game, value) {
  const { quiz, index, results } = game;
  if (results[index]) return;
  const final = index === FINAL_INDEX;
  const result = judge(final ? quiz.final : quiz.questions[index], value, index, game);
  if (final && value && !result.correct) {
    game.rejectedGuess = result;
    return;
  }
  game.rejectedGuess = null;
  results.push(result);
}

export function challenge(result) {
  if (result.correct || !result.canChallenge) return result;
  return { ...result, challenged: !result.challenged, points: result.challenged ? 0 : result.max };
}

export function summarize(attempts) {
  const categories = {};
  const distribution = [0, 0, 0, 0, 0];
  for (const attempt of attempts) {
    distribution[Math.min(4, Math.floor(attempt.score / 8))]++;
    for (const result of attempt.results) {
      const stat = categories[result.category] ??= { earned: 0, possible: 0 };
      stat.earned += result.points;
      stat.possible += result.max;
    }
  }
  return { categories, distribution };
}
