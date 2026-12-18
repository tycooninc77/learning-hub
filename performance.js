// Versioned student metrics. Completion and achievement are separate on purpose.
export const VERSION = 1;
export const MAX_ITEMS = 15;
export const MAX_ATTEMPTS = 20;
export const MAX_DETAILS_CHARS = 32_000;
const MAX_MS = 86_400_000;
const KINDS = ['facts', 'fractions', 'workshop', 'grammar', 'detective', 'listening'];
export const ACCURACY_BANDS = Object.freeze([
  { min: 95, label: 'Mastered band' }, { min: 85, label: 'Proficient' },
  { min: 70, label: 'Developing' }, { min: 50, label: 'Needs practice' }, { min: 0, label: 'Needs support' }
]);
export const FLUENCY_BANDS = Object.freeze([
  { max: 3, label: 'Automatic recall' }, { max: 6, label: 'Fluent' },
  { max: 10, label: 'Developing fluency' }, { max: 15, label: 'Requires reinforcement' },
  { max: Infinity, label: 'Further assessment recommended' }
]);
export const MIN_ACCURACY_SAMPLE = 5;
export const MIN_FLUENCY_SAMPLE = 5;
const AVG = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
export const pct = (n, d) => d ? 100 * n / d : null;
export const localDay = (date = new Date()) => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map((n, i) => String(n).padStart(i === 0 ? 4 : 2, '0')).join('-');
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const validDay = day => typeof day === 'string' && DAY.test(day) && !Number.isNaN(Date.parse(day))
  && new Date(day).toISOString().slice(0,10) === day;
const elapsedValue = v => Number.isFinite(v) && v >= 0 ? Math.min(MAX_MS, Math.round(v)) : 0;
const text = (value, max) => String(value ?? '').slice(0, max);
const dateNumber = day => Date.parse(day + 'T00:00:00Z') / MAX_MS;
const finite = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const natural = v => Number.isInteger(v) && v >= 0;

export function accuracyBand(accuracy, bands = ACCURACY_BANDS) {
  return Number.isFinite(accuracy) && accuracy >= 0 && accuracy <= 100
    ? bands.find(band => accuracy >= band.min)?.label ?? null : null;
}

export function fluencyBand(seconds, bands = FLUENCY_BANDS) {
  return finite(seconds) ? bands.find(band => seconds <= band.max)?.label ?? null : null;
}

// Exclude explicit pauses, background time and time after the last practice
// interaction exceeds the inactivity budget. Skipped time is never substituted
// with a deceptively fast measured response.
export function makePractice(kind, {
  now = () => performance.now(), idleMs = 120_000, active = true, day = localDay()
} = {}) {
  if (!KINDS.includes(kind)) throw new RangeError('Unknown practice mode');
  let running = active, last = now(), lastSignal = last, activeMs = 0;
  let partMs = 0, interrupted = false, item = null, stopped = false;
  const items = [];

  function advance() {
    const next = Math.max(last, now());
    if (running && !stopped) {
      const count = Math.max(0, Math.min(next, lastSignal + idleMs) - last);
      activeMs += count;
      if (item) {
        partMs += count;
        if (count < next - last) interrupted = true;
      }
    }
    last = next;
  }

  function touch() { advance(); lastSignal = last; }
  function setActive(value) {
    advance();
    const next = Boolean(value);
    if (running && !next && item) interrupted = true;
    if (next && !running) lastSignal = last;
    running = next;
  }
  function question(q) {
    advance();
    item = null;
    if (stopped || items.length >= MAX_ITEMS) return false;
    partMs = 0;
    interrupted = !running;
    lastSignal = last;
    item = { key: text(q.key, 48), prompt: text(q.prompt, 96), op: text(q.op, 16), expected: text(q.expected, 48), hints: 0, tries: [] };
    items.push(item);
    return true;
  }
  function hint() {
    touch();
    if (item && !stopped && !item.tries.some(attempt => attempt.ok)) item.hints = Math.min(99, item.hints + 1);
  }
  function attempt(ok, answer = '') {
    touch();
    if (stopped || !running || !item || item.tries.some(attempt => attempt.ok)) return;
    if (item.tries.length >= MAX_ATTEMPTS - 1 && ok !== true) item.capped = true;
    else if (item.tries.length < MAX_ATTEMPTS) {
      item.tries.push({ ok: Boolean(ok), ms: interrupted ? null : elapsedValue(partMs), answer: ok ? '' : text(answer, 48) });
    }
    partMs = 0;
    interrupted = false;
  }
  function finish(participation = false) {
    advance();
    stopped = true;
    return { v: VERSION, kind, participation: Boolean(participation), day, activeMs: elapsedValue(activeMs), items };
  }
  return { question, hint, touch, setActive, attempt, finish, elapsed() { advance(); return elapsedValue(activeMs); }, get size() { return items.length; } };
}

// Older or malformed records are not converted into zeroes or guessed values.
export function readPerformance(value) {
  if (typeof value?.itemsJson === 'string') {
    if (value.itemsJson.length < 3 || value.itemsJson.length > MAX_DETAILS_CHARS) return null;
    try { value = { ...value, items: JSON.parse(value.itemsJson) }; } catch { return null; }
  }
  if (value?.v !== VERSION || !KINDS.includes(value.kind) || !validDay(value.day)
      || typeof value.participation !== 'boolean' || !natural(value.activeMs) || value.activeMs > MAX_MS
      || !Array.isArray(value.items) || !value.items.length || value.items.length > MAX_ITEMS) return null;
  for (const item of value.items) {
    if (!item || typeof item.key !== 'string' || item.key.length > 48 || typeof item.prompt !== 'string' || item.prompt.length > 96
        || typeof item.op !== 'string' || item.op.length > 16 || typeof item.expected !== 'string' || item.expected.length > 48
        || !natural(item.hints) || item.hints > 99 || (item.capped !== undefined && typeof item.capped !== 'boolean')
        || !Array.isArray(item.tries) || item.tries.length > MAX_ATTEMPTS
        || item.tries.some((a, i) => !a || typeof a.ok !== 'boolean' || (a.ok && i !== item.tries.length - 1)
          || (a.ms !== null && (!natural(a.ms) || a.ms > MAX_MS)) || typeof a.answer !== 'string' || a.answer.length > 48)) return null;
  }
  return value;
}

// Firestore can check an exact map shape and bounded string; it cannot validate
// each member of a variable-length nested array. Parse and verify the details
// before showing any metrics. Numbers remain learner-device observations.
export function toStoredPerformance(value) {
  const p = readPerformance(value);
  if (!p) return null;
  const itemsJson = JSON.stringify(p.items);
  if (itemsJson.length > MAX_DETAILS_CHARS) return null;
  const { v, kind, participation, day, activeMs } = p;
  return { v, kind, participation, day, activeMs, itemsJson };
}

export function summarize(value, { accuracyBands = ACCURACY_BANDS, fluencyBands = FLUENCY_BANDS } = {}) {
  const p = readPerformance(value);
  if (!p) return null;
  const attempted = p.items.filter(x => x.tries.length > 0);
  const tries = attempted.flatMap(x => x.tries);
  const firstCorrect = attempted.filter(x => x.tries[0].ok).length;
  const solved = attempted.filter(x => x.tries.some(a => a.ok)).length;
  const correctAttempts = tries.filter(a => a.ok).length;
  const incorrect = tries.length - correctAttempts;
  const timed = tries.filter(a => a.ms !== null);
  const recall = p.kind === 'facts' ? attempted.filter(x => x.op === 'multiply' && !x.hints && !x.capped) : [];
  const firstRecall = recall.filter(x => x.tries[0].ms !== null);
  const recallTimes = firstRecall.filter(x => x.tries[0].ok).map(x => x.tries[0].ms / 1000);
  const recallFirstAccuracy = pct(recall.filter(x => x.tries[0].ok).length, recall.length);
  const capped = attempted.some(x => x.capped);
  const firstAccuracy = pct(firstCorrect, attempted.length);
  const meanRecall = AVG(recallTimes);
  return {
    presented: p.items.length, attempted: attempted.length, firstCorrect, firstIncorrect: attempted.length - firstCorrect,
    unattempted: p.items.length - attempted.length, solved, unsolved: attempted.length - solved,
    attempts: tries.length, correctAttempts, incorrect, hints: p.items.reduce((n, x) => n + x.hints, 0),
    firstAccuracy, attemptAccuracy: capped ? null : pct(correctAttempts, tries.length),
    band: attempted.length >= MIN_ACCURACY_SAMPLE ? accuracyBand(firstAccuracy, accuracyBands) : null,
    activeMs: p.activeMs, averageMs: AVG(timed.map(a => a.ms)), correctAverageMs: AVG(timed.filter(a => a.ok).map(a => a.ms)),
    incorrectAverageMs: AVG(timed.filter(a => !a.ok).map(a => a.ms)), interrupted: tries.length - timed.length, capped,
    recallSample: recallTimes.length, meanRecall, recallFirstAccuracy,
    firstRecallSample: firstRecall.length, meanFirstRecall: AVG(firstRecall.map(x=>x.tries[0].ms/1000)),
    fluency: recallTimes.length >= MIN_FLUENCY_SAMPLE && recallFirstAccuracy >= 85 ? fluencyBand(meanRecall, fluencyBands) : null,
    missed: attempted.filter(x => x.tries.some(a => !a.ok)), evidenceKind: p.kind,
  };
}

export function comparisonKey(row) {
  return JSON.stringify([row.subject || '', row.skill || '', row.performance?.kind || '']);
}

export function performanceRows(rows) {
  return rows.map(row => ({ row, stats: summarize(row.performance) }))
    .filter(entry => entry.stats && entry.stats.attempted)
    .sort((a, b) => b.row.performance.day.localeCompare(a.row.performance.day)
      || ((b.row.createdAt?.toMillis?.() ?? 0) - (a.row.createdAt?.toMillis?.() ?? 0)));
}

export function windowEntries(entries, days, today = localDay()) {
  const end = dateNumber(today);
  return entries.filter(x => {
    const age = end - dateNumber(x.row.performance.day);
    return age >= 0 && age < days;
  });
}

export function summarizeEntries(entries) {
  const firstCorrect = entries.reduce((n, x) => n + x.stats.firstCorrect, 0);
  const attempted = entries.reduce((n, x) => n + x.stats.attempted, 0);
  return { rounds: entries.length, days: new Set(entries.map(x => x.row.performance.day)).size, attempted,
    firstCorrect, accuracy: pct(firstCorrect, attempted) };
}

export function previousEntries(entries) {
  const prev = new Map(), latest = new Map();
  for (const x of entries) {
    const key = comparisonKey(x.row);
    if (latest.has(key)) prev.set(latest.get(key).row, x);
    latest.set(key, x);
  }
  return prev;
}

export function recurringErrors(entries) {
  const seen = new Map();
  for (const { row, stats } of entries) for (const item of stats.missed) {
    const key = JSON.stringify([comparisonKey(row), item.key]);
    const entry = seen.get(key) || { skill: row.skill, prompt: item.prompt, rounds: new Set() };
    entry.rounds.add(row);
    seen.set(key, entry);
  }
  return [...seen.values()].filter(x => x.rounds.size >= 2).sort((a, b) => b.rounds.size - a.rounds.size).slice(0, 8);
}

export function delayedRecall(entries) {
  // Comparable multiply facts, on different study days, first response and no
  // learner-requested hint. Give one observation per fact, not a mastery verdict.
  const facts = new Map();
  for (const { row } of entries) {
    const audit = readPerformance(row.performance);
    if (audit?.kind !== 'facts') continue;
    for (const item of audit.items) {
      if (item.op !== 'multiply' || !item.tries.length || item.hints || item.capped) continue;
      const dates = facts.get(item.key) || new Map();
      if (!dates.has(audit.day)) dates.set(audit.day, item.tries[0].ok);
      facts.set(item.key, dates);
    }
  }
  let compared = 0, correct = 0;
  for (const dates of facts.values()) {
    const samples = [...dates.entries()];
    const latest = samples[0];
    if (!latest || !samples.slice(1).some(([, ok]) => ok)) continue;
    compared += 1;
    if (latest[1]) correct += 1;
  }
  return { compared, correct };
}

export function recommend(stats) {
  if (!stats || stats.attempted < MIN_ACCURACY_SAMPLE) return 'Gather a few more responses before choosing a next step.';
  if (stats.evidenceKind === 'facts' && stats.recallSample >= MIN_FLUENCY_SAMPLE && stats.recallFirstAccuracy >= 85 && stats.meanRecall > 6)
    return 'Try short, low-pressure practice for confident recall.';
  if (stats.evidenceKind === 'facts' && stats.firstRecallSample >= MIN_FLUENCY_SAMPLE && stats.recallFirstAccuracy < 70 && stats.meanFirstRecall <= 3)
    return 'Quick errors may be a cue to slow down. Ask for the reasoning on one example before another round.';
  if (stats.firstAccuracy < 70) return 'Try a worked example and revisit the missed concept before another independent round.';
  if (stats.firstAccuracy >= 95) return 'Revisit the same skill on another day before deciding whether to progress.';
  return 'Review the missed examples, then try a similar question independently.';
}
