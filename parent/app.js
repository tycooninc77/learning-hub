import { watchRecords, watchCreative, addAssignment, updateAssignment, removeAssignment, updateCreativeReview } from '../account.js';
import { renderRecords, activityLabel, assignmentLabel } from '../records.js';
import { appendSessionMetrics, renderOverview, mountThresholds, performanceRows, previousEntries, HISTORY_LIMIT } from './performance-view.js';

const lookup = document.getElementById('studentLookup');
const assignmentForm = document.getElementById('assignmentForm');
const status = document.getElementById('dashboardStatus');
const activityList = document.getElementById('recentActivity');
const assignmentList = document.getElementById('assignments');
const creativeList = document.getElementById('creativeReviews');
const assignmentButton = assignmentForm.querySelector('button');
let student;
let editing;
let subscriptions = [];
let recentRows = null;
const overview = document.getElementById('performanceOverview');
function redrawPerformance(){
  if(!recentRows) return;
  renderOverview(overview,recentRows);
  renderParentActivities(recentRows.slice(0,100),activityList,previousEntries(performanceRows(recentRows.slice(0,HISTORY_LIMIT))));
}
mountThresholds(document.getElementById('performanceThresholds'),redrawPerformance);

function renderCreativeReviews(rows) {
  if (!creativeList) return;
  if (!rows.length) { creativeList.replaceChildren(Object.assign(document.createElement('li'), { textContent: 'No creative assignments unlocked yet.' })); return; }
  creativeList.replaceChildren(...rows.map(row => {
    const item = document.createElement('li');
    const title = document.createElement('h3'); title.textContent = row.title || row.assignmentId;
    const state = document.createElement('p'); state.textContent = row.status === 'submitted' ? 'Submitted for review' : 'In progress';
    item.append(title, state);
    if (row.artwork) { const image = document.createElement('img'); image.src = row.artwork; image.alt = 'Student artwork'; image.style.maxWidth = '100%'; image.style.maxHeight = '260px'; item.append(image); }
    if (row.notes) { const notes = document.createElement('p'); notes.textContent = 'Artist notes: ' + row.notes; item.append(notes); }
    const feedback = document.createElement('textarea'); feedback.rows = 3; feedback.maxLength = 2000; feedback.placeholder = 'Feedback for the artist'; feedback.value = row.parentFeedback || '';
    const approve = document.createElement('button'); approve.type = 'button'; approve.textContent = row.approved ? 'Approved' : 'Approve iteration';
    approve.addEventListener('click', async () => { approve.disabled = true; try { await updateCreativeReview(student, row.id, { parentFeedback: feedback.value.trim(), approved: true }); approve.textContent = 'Approved'; } finally { approve.disabled = false; } });
    const save = document.createElement('button'); save.type = 'button'; save.textContent = 'Save feedback';
    save.addEventListener('click', async () => { save.disabled = true; try { await updateCreativeReview(student, row.id, { parentFeedback: feedback.value.trim(), approved: Boolean(row.approved) }); } finally { save.disabled = false; } });
    item.append(document.createElement('br'), feedback, save, approve);
    return item;
  }));
}

export function renderParentActivities(rows, list = activityList, historical = new Map()) {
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
    summary.textContent = activityLabel(row, { includeMetrics: false });
    item.append(summary);
    appendSessionMetrics(item,row,historical.get(row));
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
  recentRows = null;
  overview.textContent = 'Loading measured practice…';
  activityList.textContent = 'Loading activity…';
  assignmentList.textContent = 'Loading assignments…';
  if (creativeList) creativeList.textContent = 'Loading creative portfolio…';
  const uid = student;
  function report(error) {
    if (uid === student) status.textContent = 'Could not load records (' + error.code + '). Check access or reconnect.';
  }
  subscriptions = [
    watchRecords(uid, 'activities', rows => {
      if (uid === student) { recentRows = rows; redrawPerformance(); }
    }, error => {
      report(error);
      if(uid === student) { recentRows = null; overview.textContent = 'Performance data is unavailable.'; activityList.textContent = 'Activity data is unavailable.'; }
    }, { max: HISTORY_LIMIT + 1 }),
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
    watchCreative(uid, rows => { if (uid === student) renderCreativeReviews(rows); }, report),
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
