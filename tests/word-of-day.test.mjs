import assert from 'node:assert/strict';
import { vocabularyActivity, vocabularyResponsesComplete } from '../studio/enrichment.js';

assert.equal(vocabularyResponsesComplete('', 'My explanation'), false);
assert.equal(vocabularyResponsesComplete('Dictionary text', '   '), false);
assert.equal(vocabularyResponsesComplete('Dictionary text', 'My explanation'), true);

assert.deepEqual(
  vocabularyActivity('analyze', '  examine closely  ', '  break something down to understand it  '),
  {
    activityType: 'word_of_the_day',
    word: 'analyze',
    dictionaryDefinition: 'examine closely',
    interpretiveDefinition: 'break something down to understand it',
  },
);

console.log('Word of the Day validation tests passed.');
