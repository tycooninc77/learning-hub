import { summarize } from './performance.js';

export function renderRecords(list, records, format) {
  if (!records.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No records yet.';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...records.map(record => {
    const item = document.createElement('li');
    item.textContent = format(record);
    return item;
  }));
}

export function activityLabel(record, { includeMetrics = true } = {}) {
  const date = record.createdAt?.toDate?.().toLocaleDateString();
  const stats = summarize(record.performance);
  const result = stats ? (record.performance.participation ? 'Completed' : 'Practice recorded')
    : record.result === 'completed' ? 'Completed' : 'Needs practice';
  const score = includeMetrics && stats?.attempted ? stats.firstCorrect + '/' + stats.attempted + ' correct first try' : '';
  return [date, record.subject, record.skill, result, score].filter(Boolean).join(' · ');
}

export function assignmentLabel(record) {
  return [record.title, record.instructions].filter(value => typeof value === 'string').join(' — ');
}
