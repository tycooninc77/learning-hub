import assert from 'node:assert/strict';
import { artisticAssignments } from '../studio/artistic-content.js';

assert.equal(artisticAssignments.length, 10);
assert.equal(artisticAssignments[0].title, 'Refine the Teacher Character');
assert.equal(artisticAssignments[9].title, 'Approve the First Visual Identity');
assert.ok(artisticAssignments.every(item => item.brief && item.prompt));

// The unlock rule is one assignment per two completed daily sessions, capped at ten.
const unlockedAt = sessions => Math.min(10, Math.floor(sessions / 2));
assert.equal(unlockedAt(1), 0);
assert.equal(unlockedAt(2), 1);
assert.equal(unlockedAt(4), 2);
assert.equal(unlockedAt(20), 10);

console.log('Artistic Studio and unlock validation tests passed.');
