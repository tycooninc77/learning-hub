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

export function activityLabel(record) {
  const date = record.createdAt?.toDate?.().toLocaleDateString();
  const result = record.result === 'completed' ? 'Completed' : 'Needs practice';
  return [date, record.subject, record.skill, result].filter(Boolean).join(' · ');
}

export function assignmentLabel(record) {
  return [record.title, record.instructions].filter(value => typeof value === 'string').join(' — ');
}
