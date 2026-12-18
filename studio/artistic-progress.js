// The art portfolio is a participation reward, never an accuracy or fluency grade.
import { readPerformance } from '../performance.js';

export function completedSessions(rows) {
  const dates = new Set();
  for (const row of rows) {
    const metrics = readPerformance(row.performance);
    if (!(metrics ? metrics.participation : row.result === 'completed')) continue;
    const date = row.createdAt?.toDate?.();
    if (date && Number.isFinite(date.getTime())) dates.add(date.toISOString().slice(0, 10));
  }
  return dates.size;
}

export function artisticUnlockPlan(definitions, persistedById, sessions, weekKey) {
  const persisted = definitions.filter(definition => persistedById.has(definition.id));
  const thisWeek = persisted.filter(definition => persistedById.get(definition.id)?.unlockedAtWeek === weekKey).length;
  const earned = Math.min(definitions.length, Math.floor(sessions / 2));
  const newCount = Math.min(Math.max(0, 2 - thisWeek), Math.max(0, earned - persisted.length));
  const toUnlock = definitions.filter(definition => !persistedById.has(definition.id)).slice(0, newCount);
  return { activeIds: new Set([...persisted, ...toUnlock].map(d => d.id)), toUnlock };
}
