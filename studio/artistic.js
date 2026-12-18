import { artisticAssignments } from './artistic-content.js';
import { studentId, watchRecords, watchCreative, saveCreative, ensureCreativeUnlocked } from '../account.js';

import { completedSessions, artisticUnlockPlan } from './artistic-progress.js';

const root = document.querySelector('#artisticStudio');
const progress = document.querySelector('#artisticProgress');
const list = document.querySelector('#artisticAssignments');
const status = document.querySelector('#artisticStatus');

const esc = value => String(value ?? '');

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file.'));
    if (file.size > 700 * 1024) return reject(new Error('Please use an image smaller than 700 KB.'));
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });
}

function card(definition, saved, unlocked) {
  const item = document.createElement('article');
  item.className = 'art-card' + (unlocked ? '' : ' locked');
  const heading = document.createElement('h3');
  heading.textContent = definition.title;
  const badge = document.createElement('span');
  badge.className = 'art-badge';
  badge.textContent = unlocked ? (saved?.status === 'submitted' ? 'Submitted' : saved ? 'In progress' : 'Unlocked') : 'Locked';
  item.append(heading, badge);
  const brief = document.createElement('p');
  brief.textContent = unlocked ? definition.brief : 'Complete more daily learning sessions to unlock this optional creative assignment.';
  item.append(brief);
  if (!unlocked) return item;

  const form = document.createElement('form');
  const prompt = document.createElement('p');
  prompt.className = 'art-prompt';
  prompt.textContent = definition.prompt;
  const notesLabel = document.createElement('label');
  notesLabel.textContent = 'Artist notes or reflection';
  const notes = document.createElement('textarea');
  notes.rows = 4;
  notes.maxLength = 3000;
  notes.value = saved?.notes ?? '';
  notesLabel.append(notes);
  const uploadLabel = document.createElement('label');
  uploadLabel.textContent = 'Add a photo or scan of your artwork (optional)';
  const upload = document.createElement('input');
  upload.type = 'file';
  upload.accept = 'image/*';
  uploadLabel.append(upload);
  const preview = document.createElement('img');
  preview.className = 'art-preview';
  preview.alt = 'Saved artwork preview';
  if (saved?.artwork) { preview.src = saved.artwork; preview.hidden = false; }
  else preview.hidden = true;
  upload.addEventListener('change', async () => {
    try {
      const image = await readFileAsDataUrl(upload.files[0]);
      if (image) { preview.src = image; preview.hidden = false; preview.dataset.pendingImage = image; }
    } catch (error) { status.textContent = error.message; upload.value = ''; }
  });
  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = 'Save creative progress';
  const submit = document.createElement('button');
  submit.type = 'button';
  submit.textContent = 'Submit for parent review';
  submit.className = 'secondary-action';
  const message = document.createElement('p');
  message.setAttribute('role', 'status');
  form.append(prompt, notesLabel, uploadLabel, preview, save, submit, message);

  async function persist(nextStatus) {
    save.disabled = true; submit.disabled = true;
    try {
      await saveCreative(definition.id, {
        assignmentId: definition.id,
        title: definition.title,
        brief: definition.brief,
        notes: notes.value.trim(),
        artwork: preview.dataset.pendingImage || saved?.artwork || '',
        status: nextStatus,
      });
      message.textContent = nextStatus === 'submitted' ? 'Submitted for parent review.' : 'Creative progress saved.';
    } catch { message.textContent = 'Could not sync this artwork. It remains on this page until you retry.'; }
    finally { save.disabled = false; submit.disabled = false; }
  }
  form.addEventListener('submit', event => { event.preventDefault(); void persist('in_progress'); });
  submit.addEventListener('click', () => void persist('submitted'));
  item.append(form);
  return item;
}

export function mountArtisticStudio() {
  if (!root) return;
  const savedById = new Map();
  let sessions = 0;
  let activitiesReady = false, portfolioReady = false;
  const today = new Date();
  const weekKey = `${today.getUTCFullYear()}-${Math.ceil((Math.floor((Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - Date.UTC(today.getUTCFullYear(), 0, 1)) / 86400000) + new Date(Date.UTC(today.getUTCFullYear(), 0, 1)).getUTCDay() + 1) / 7)}`;
  const initializing = new Set();
  function render() {
    const ready = activitiesReady && portfolioReady;
    const { activeIds, toUnlock } = artisticUnlockPlan(artisticAssignments, savedById, ready ? sessions : 0, weekKey);
    const unlocked = activeIds.size;
    const next = Math.min(artisticAssignments.length, unlocked + 1);
    progress.textContent = !ready ? 'Checking your creative progress…'
      : unlocked >= artisticAssignments.length ? `All ${artisticAssignments.length} creative assignments are unlocked.`
      : `${sessions} completed daily session${sessions === 1 ? '' : 's'} · ${unlocked} of ${artisticAssignments.length} unlocked · ${Math.max(0, next * 2 - sessions)} more session${next * 2 - sessions === 1 ? '' : 's'} to the next unlock.`;
    list.replaceChildren(...artisticAssignments.map(definition => card(definition, savedById.get(definition.id), activeIds.has(definition.id))));
    if (!ready) return;
    for (const definition of toUnlock) {
      if (initializing.has(definition.id)) continue;
      initializing.add(definition.id);
      void ensureCreativeUnlocked(definition.id, { assignmentId: definition.id, title: definition.title, brief: definition.brief, status: 'unlocked', notes: '', artwork: '', unlockedAtWeek: weekKey })
        .catch(() => { status.textContent = 'Could not sync the new creative unlock. Reload to try again.'; })
        .finally(() => initializing.delete(definition.id));
    }
  }
  watchRecords(studentId, 'activities', rows => { activitiesReady = true; sessions = completedSessions(rows); render(); }, error => { status.textContent = 'Could not load daily learning progress (' + error.code + ').'; });
  watchCreative(studentId, savedRows => { portfolioReady = true; savedById.clear(); savedRows.forEach(row => savedById.set(row.assignmentId, row)); render(); }, error => { status.textContent = 'Could not load creative portfolio (' + error.code + ').'; });
  render();
}
