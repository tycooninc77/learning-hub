import { watchRecords, addAssignment, updateAssignment, removeAssignment } from '../account.js';
import { renderRecords, activityLabel, assignmentLabel } from '../records.js';

const lookup = document.getElementById('studentLookup');
const assignmentForm = document.getElementById('assignmentForm');
const status = document.getElementById('dashboardStatus');
const activityList = document.getElementById('recentActivity');
const assignmentList = document.getElementById('assignments');
const assignmentButton = assignmentForm.querySelector('button');
let student;
let editing;
let subscriptions = [];

export function renderParentActivities(rows, list = activityList) {
  if (!rows.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No records yet.';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...rows.map(row => {
    const item = document.createElement('li');
    const summary = document.createElement('p');
    summary.className = 'activity-summary';
    summary.textContent = activityLabel(row);
    item.append(summary);
    const responses = row.responses;
    if (responses?.activityType === 'word_of_the_day') {
      const comparison = document.createElement('div');
      comparison.className = 'definition-comparison';
      for (const [title, value] of [
        ['Dictionary Definition', responses.dictionaryDefinition],
        ['Interpretive Definition', responses.interpretiveDefinition],
      ]) {
        const panel = document.createElement('section');
        panel.className = 'definition-response';
        const heading = document.createElement('h3');
        heading.textContent = title;
        const answer = document.createElement('p');
        answer.textContent = typeof value === 'string' && value.trim() ? value : 'No response recorded.';
        panel.append(heading, answer);
        comparison.append(panel);
      }
      item.append(comparison);
    }
    return item;
  }));
}

function resetAssignment() {
  editing = undefined;
  assignmentForm.reset();
  assignmentButton.textContent = 'Add assignment';
}

lookup.addEventListener('submit', event => {
  event.preventDefault();
  student = lookup.uid.value.trim();
  if (!student) return;
  for (const unsubscribe of subscriptions) unsubscribe();
  resetAssignment();
  document.getElementById('records').hidden = false;
  status.textContent = 'Listening for records for the selected ID.';
  activityList.textContent = 'Loading activity…';
  assignmentList.textContent = 'Loading assignments…';
  const uid = student;
  function report(error) {
    if (uid === student) status.textContent = 'Could not load records (' + error.code + '). Check access or reconnect.';
  }
  subscriptions = [
    watchRecords(uid, 'activities', rows => {
      if (uid === student) renderParentActivities(rows);
    }, report),
    watchRecords(uid, 'assignments', rows => {
      if (uid !== student) return;
      renderRecords(assignmentList, rows, assignmentLabel);
      rows.forEach((row, index) => {
        const edit = document.createElement('button');
        edit.textContent = 'Edit';
        edit.addEventListener('click', () => {
          editing = row.id;
          assignmentForm.assignmentTitle.value = row.title ?? '';
          assignmentForm.instructions.value = row.instructions ?? '';
          assignmentButton.textContent = 'Save changes';
          assignmentForm.assignmentTitle.focus();
        });
        const remove = document.createElement('button');
        remove.textContent = 'Remove';
        remove.addEventListener('click', async () => {
          if (!confirm('Remove this assignment?')) return;
          remove.disabled = true;
          try {
            await removeAssignment(uid, row.id);
            if (uid === student && editing === row.id) resetAssignment();
          } catch {
            remove.disabled = false;
            if (uid === student) status.textContent = 'Could not remove assignment.';
          }
        });
        assignmentList.children[index].append(' ', edit, ' ', remove);
      });
    }, report),
  ];
});

document.getElementById('cancelEdit').addEventListener('click', resetAssignment);
assignmentForm.addEventListener('submit', async event => {
  event.preventDefault();
  const uid = student;
  const title = assignmentForm.assignmentTitle.value.trim();
  const instructions = assignmentForm.instructions.value.trim();
  if (!uid || !title || !instructions) return;
  assignmentButton.disabled = true;
  try {
    if (editing) await updateAssignment(uid, editing, title, instructions);
    else await addAssignment(uid, title, instructions);
    if (uid === student) {
      resetAssignment();
      status.textContent = 'Assignment saved.';
    }
  } catch {
    if (uid === student) status.textContent = 'Could not save assignment.';
  } finally {
    assignmentButton.disabled = false;
  }
});
