import { makePractice } from '../performance.js';
import { heritageWeeks } from './heritage-content.js';
import { cases, listening, vocabulary, figures, readings, thinkingQuestions, grammarLessons, grammarInContext } from './enrichment-content.js';

const element = (tag, text) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

function button(text, action) {
  const node = element('button', text);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function highlight(node, text, clue) {
  const start = text.indexOf(clue);
  node.replaceChildren(text.slice(0, start), element('mark', clue), text.slice(start + clue.length));
}

function choices(container, label, options, action) {
  const group = element('fieldset');
  group.append(element('legend', label));
  for (const option of options) group.append(button(option, () => action(option)));
  container.append(group);
}

// One shared set of attention listeners, not a new listener for every round.
const monitored = new Map();
let attentionReady = false;
let focused = true;
function newPractice(container, kind) {
  const panel = container.closest('.panel');
  const active = () => focused && !document.hidden && Boolean(panel?.classList.contains('active'));
  const tracker = makePractice(kind, { active: active() });
  monitored.set(container, { tracker, active });
  if (!attentionReady) {
    attentionReady = true;
    const sync = () => { for (const state of monitored.values()) state.tracker.setActive(state.active()); };
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('blur', () => { focused = false; sync(); });
    window.addEventListener('focus', () => { focused = true; sync(); });
    document.querySelectorAll('.tab-btn').forEach(tab => tab.addEventListener('click', sync));
  }
  return tracker;
}

function reflection(container, prompts, done, title = 'Save practice', feedback) {
  const form = element('form');
  const answers = prompts.map(prompt => {
    const label = element('label', prompt);
    const input = element('textarea');
    input.rows = 2;
    label.append(input);
    form.append(label);
    return input;
  });
  const submit = element('button', title);
  const status = element('p');
  status.setAttribute('role', 'status');
  form.append(submit, status);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!answers.every(answer => answer.value.trim())) {
      status.textContent = 'Add a response to each prompt first.';
      return;
    }
    submit.disabled = true;
    done();
    status.textContent = feedback ?? 'Practice recorded. Your written answers are not uploaded.';
  });
  container.append(form);
}

export function vocabularyResponsesComplete(dictionaryDefinition, interpretiveDefinition) {
  return Boolean(dictionaryDefinition?.trim() && interpretiveDefinition?.trim());
}

export function vocabularyActivity(word, dictionaryDefinition, interpretiveDefinition) {
  return {
    activityType: 'word_of_the_day',
    word,
    dictionaryDefinition: dictionaryDefinition.trim(),
    interpretiveDefinition: interpretiveDefinition.trim(),
  };
}

function vocabularyReflection(container, word, done) {
  const form = element('form');
  const fields = [
    ['Dictionary Definition', 'Look up the word in a dictionary and record its definition.'],
    ['Interpretive Definition', 'Explain what the word means in your own words.'],
    ['Sentence or Short Story', 'Use the word correctly in a sentence or a short story.'],
  ].map(([heading, prompt]) => {
    const label = element('label');
    const title = element('strong', heading);
    const help = element('span', prompt);
    const input = element('textarea');
    input.rows = 3;
    input.required = true;
    input.setAttribute('aria-label', heading);
    label.append(title, help, input);
    form.append(label);
    return input;
  });
  const submit = element('button', 'Complete Word of the Day');
  const status = element('p');
  status.setAttribute('role', 'status');
  form.append(submit, status);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const [dictionaryDefinition, interpretiveDefinition, sentenceOrStory] = fields.map(field => field.value);
    if (!vocabularyResponsesComplete(dictionaryDefinition, interpretiveDefinition)) {
      status.textContent = 'Complete both definitions before marking this assignment complete.';
      return;
    }
    if (!sentenceOrStory.trim()) {
      status.textContent = 'Use the word in a sentence or short story before marking this assignment complete.';
      return;
    }
    submit.disabled = true;
    for (const field of fields) field.readOnly = true;
    done(vocabularyActivity(word, dictionaryDefinition, interpretiveDefinition));
    status.textContent = 'Word of the Day completed. Both definitions are syncing to the Parent Dashboard.';
  });
  container.append(form);
}

export function mountEnrichment(record) {
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  const week = Math.floor((day + 3) / 7);
  mountDetective(record, day);
  mountLab(record, day, week);
  mountThinking(record, week);
  mountGrammar(record, day);
}

function mountDetective(record, day) {
  const container = document.querySelector('#detectiveExercise');
  const relations = cases.map(item => item.relation);
  const operations = cases.map(item => item.operation);
  let caseIndex = day % cases.length;

  function openCase() {
    const item = cases[caseIndex];
    const tracker = newPractice(container, 'detective');
    let neededCoaching = false;
    let retry = false;

    function showRound(index, explanation) {
      const [text, clue, value] = item.examples[index];
      const passage = element('p', text);
      const step = element('div');
      const status = element('p', explanation);
      status.setAttribute('role', 'status');
      container.replaceChildren(element('h3', ['Read the case', 'Try a reworded case', 'Solve a fresh case on your own'][index]), passage, status, step);

      function incorrect(message) {
        neededCoaching = true;
        highlight(passage, text, clue);
        if (index === 0) {
          retry = true;
          step.replaceChildren(button('Try new wording', () => showRound(1, 'Find the same relationship in this new story.')));
        }
        status.textContent = message;
      }

      function measure(stage, label, expected) {
        tracker.question({key:caseIndex+':'+index+':'+stage, prompt:label, op:index===2?'transfer':'guided', expected});
      }
      measure('relationship', 'Identify the relationship', relations.indexOf(item.relation)+1);
      choices(step, 'Which relationship does the story describe?', relations, relation => {
        tracker.attempt(relation === item.relation, relations.indexOf(relation)+1);
        if (relation !== item.relation) {
          incorrect('Read the highlighted clue. It points to ' + item.relation.toLowerCase() + '.');
          return;
        }
        status.textContent = 'You found the relationship. Which operation matches it?';
        step.replaceChildren();
        measure('operation', 'Choose the operation', operations.indexOf(item.operation)+1);
        choices(step, 'Choose an operation', operations, operation => {
          tracker.attempt(operation === item.operation, operations.indexOf(operation)+1);
          if (operation !== item.operation) {
            incorrect('The story shows ' + item.relation.toLowerCase() + '. Use ' + item.operation.toLowerCase() + ' for this relationship.');
            return;
          }
          status.textContent = 'Now use the quantities that matter. Check that your answer makes sense in the story.';
          const form = element('form');
          const label = element('label', 'Your answer');
          const input = element('input');
          input.type = 'number';
          input.inputMode = 'numeric';
          input.required = true;
          label.append(input);
          form.append(label, element('button', 'Check answer'));
          step.replaceChildren(form);
          measure('calculation', 'Solve the case', value);
          input.addEventListener('input', tracker.touch);
          form.addEventListener('submit', event => {
            event.preventDefault();
            const submitted = input.value.trim();
            if (!/^-?\d{1,8}$/.test(submitted)) return;
            tracker.attempt(Number(submitted) === value, submitted);
            if (Number(submitted) !== value) {
              incorrect('Look at the highlighted words. Use only the amounts needed to answer the question.');
              return;
            }
            if (index !== 2) {
              status.textContent = retry ? 'You solved the reworded case. Try one without a clue.' : 'Correct. Now see if you can use the same idea in a new story.';
              step.replaceChildren(button('Start independent check', () => showRound(2, 'Solve this without a clue first.')));
              return;
            }
            record('Math', 'Math Detective: ' + item.operation, neededCoaching ? 'needs_practice' : 'completed',
              undefined, tracker.finish(true));
            status.textContent = neededCoaching ? 'Case solved with coaching. Try again later for an independent check.' : 'Case solved. You found the relationship and verified it on a new problem.';
            step.replaceChildren(button('Open another case', () => {
              caseIndex = (caseIndex + 1) % cases.length;
              openCase();
            }));
          });
        });
      });
    }
    showRound(0, 'Restate the question in your own words before choosing a relationship.');
  }
  openCase();
}

function mountLab(record, day, week) {
  const [text, question, answers, correct, clue] = listening[day % listening.length];
  const panel = document.querySelector('#listeningExercise');
  const passage = element('p');
  passage.hidden = true;
  const status = element('p');
  status.setAttribute('role', 'status');
  const controls = element('div');
  let coached = false;
  let finished = false;
  let tracker;
  function getTracker() {
    if (!tracker) {
      tracker = newPractice(panel, 'listening');
      tracker.question({key: 'inference:'+(day % listening.length), prompt:'Choose the inference', op:'inference', expected:correct+1});
    }
    return tracker;
  }
  function showPassage() {
    passage.hidden = false;
    passage.textContent = text;
  }

  const reveal = button('Read the passage', () => { getTracker(); showPassage(); });
  const listen = button('Listen to the passage', () => {
    getTracker();
    const voice = window.speechSynthesis?.getVoices().find(voice => voice.localService && /^en\b/i.test(voice.lang));
    if (!voice) {
      showPassage();
      status.textContent = 'On-device narration is unavailable. Read the passage or ask someone to read it aloud.';
      return;
    }
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    speech.rate = 0.9;
    speech.onerror = showPassage;
    window.speechSynthesis.speak(speech);
  });
  panel.append(listen, reveal, passage, status, controls);
  choices(controls, question, answers, answer => {
    if (finished) return;
    getTracker().attempt(answer === answers[correct], answers.indexOf(answer)+1);
    if (answer !== answers[correct]) {
      coached = true;
      passage.hidden = false;
      highlight(passage, text, clue);
      status.textContent = 'What does the highlighted clue suggest? Try again.';
      return;
    }
    finished = true;
    status.textContent = 'That inference fits the story. Can you remember the clue without looking?';
    passage.hidden = true;
    listen.disabled = true;
    reveal.disabled = true;
    controls.replaceChildren();
    reflection(controls, ['Recall the clue and explain how it supports your inference.'], () =>
      record('Language Arts', 'Listening and inference', coached ? 'needs_practice' : 'completed',
        undefined, tracker.finish(true)),
    'Finish listening practice', 'Practice recorded. The supporting clue was “' + clue + '.”');
  });

  const [word, definition, example, application] = vocabulary[day % vocabulary.length];
  const previous = vocabulary[(day + vocabulary.length - 1) % vocabulary.length];
  const vocab = document.querySelector('#vocabularyExercise');
  const reference = element('details');
  reference.append(element('summary', 'Check the meaning and example'), element('p', definition), element('p', example));
  const retention = element('details');
  retention.append(element('summary', 'Review the previous word'), element('p', 'Before reading the reference, explain “' + previous[0] + '” and use it in a new situation.'));
  const previousReference = element('details');
  previousReference.append(element('summary', 'Check the meaning'), element('p', previous[1]));
  retention.append(previousReference);
  vocab.append(element('h4', word), reference, retention);
  vocab.append(element('p', application));
  vocabularyReflection(vocab, word, responses =>
    record('Language Arts', 'Vocabulary: ' + word, 'completed', responses));

  const history = document.querySelector('#historyExercise');
  mountHeritageCourse(document.querySelector('#heritageCourse'), record);
  for (let offset = 0; offset < figures.length; offset++) {
    const [name, text, clue, url] = figures[(week + offset) % figures.length];
    const card = element('details');
    const passage = element('p', text);
    const source = element('a', 'Read the source');
    source.href = url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    const response = element('div');
    card.append(element('summary', name), passage, button('Highlight a supporting detail', () => highlight(passage, text, clue)), element('p', 'Summarize in five sentences or say your summary aloud. Cover the setting, what happened, why it mattered, a supporting detail, and one question.'), source, response);
    const done = () => record('History', 'Historical figure: ' + name, 'completed');
    reflection(response, ['Write your five-sentence summary.'], () => {
      spoken.disabled = true;
      done();
    }, 'Save written practice');
    const spoken = button('I gave my summary aloud', () => {
      response.replaceChildren(element('p', 'Spoken practice recorded.'));
      done();
    });
    response.append(spoken);
    history.append(card);
  }
}

function mountHeritageCourse(container, record) {
  heritageWeeks.forEach(({ title, lens, readings, inquiry, source }, index) => {
    const lesson = element('details');
    lesson.append(element('summary', 'Week ' + (index + 1) + ' · ' + title), element('h4', lens));
    for (const [heading, text] of readings) {
      lesson.append(element('h4', heading), element('p', text));
    }
    const link = element('a', source[0]);
    link.href = source[1];
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    lesson.append(link, element('p', inquiry), element('p', 'Teach it back. Use one detail and ask your listener what would make your explanation clearer. Then try again.'));
    if (index === 1) mountMaliSpotlight(lesson, record);
    const response = element('div');
    const done = () => record('History', 'Heritage Week ' + (index + 1) + ': ' + title, 'completed');
    reflection(response, ['Explain your answer using one detail.'], () => {
      spoken.disabled = true;
      done();
    }, 'Save written practice');
    const spoken = button('I gave my teach-back aloud', () => {
      response.replaceChildren(element('p', 'Spoken practice recorded.'));
      done();
    });
    response.append(spoken);
    lesson.append(response);
    container.append(lesson);
  });
}

function mountMaliSpotlight(history, record) {
  const card = element('details');
  const response = element('div');
  const trade = 'Mali’s position near trade routes helped it grow wealthy. Merchants carried gold north and salt south across the Sahara.';
  const learning = 'Timbuktu grew as a trading city and a center of learning. Scholars there wrote and copied manuscripts about many subjects.';
  const tradeClue = element('p', trade);
  const learningClue = element('p', learning);
  const sources = element('ul');
  for (const [label, url] of [
    ['The Met: Mali and Mansa Musa', 'https://artistproject.metmuseum.org/toah/ht/07/afu.html'],
    ['Library of Congress: Timbuktu’s manuscripts', 'https://www.loc.gov/collections/islamic-manuscripts-from-mali/about-this-collection/'],
  ]) {
    const item = element('li');
    const link = element('a', label);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    item.append(link);
    sources.append(item);
  }
  card.append(
    element('summary', 'Heritage Spotlight: Mansa Musa and the Mali Empire'),
    element('p', 'In the 1200s, Sundiata Keita helped establish the Mali Empire in West Africa. Mansa Musa ruled generations later. He inherited an empire that had already built power through trade.'),
    tradeClue,
    element('p', 'In 1324, Musa set out on a pilgrimage, a journey to a sacred place. He traveled to Mecca and stopped in Cairo, where accounts describe him giving away gold. His journey helped make Mali better known far beyond West Africa.'),
    learningClue,
    button('Highlight evidence about trade and learning', () => {
      highlight(tradeClue, trade, 'gold north and salt south');
      highlight(learningClue, learning, 'wrote and copied manuscripts');
    }),
    element('h4', 'Teach it back'),
    element('p', 'If someone only knew Mansa Musa as a wealthy king, what would you tell them about Mali that they’d be missing? Use one detail about trade and one about learning.'),
    element('p', 'Ask your listener which detail made your explanation stronger. Then say it again with that detail included.'),
    element('h4', 'Explore the sources'),
    sources,
    response,
  );
  const done = () => record('History', 'Heritage Spotlight: Mansa Musa and Mali', 'completed');
  reflection(response, ['Write your teach-back in your own words.'], () => {
    spoken.disabled = true;
    done();
  }, 'Save written practice');
  const spoken = button('I gave my teach-back aloud', () => {
    response.replaceChildren(element('p', 'Spoken practice recorded.'));
    done();
  });
  response.append(spoken);
  history.append(card);
}

function mountThinking(record, week) {
  const select = document.querySelector('#thinkingSubject');
  const container = document.querySelector('#thinkingExercise');
  function render() {
    const subject = select.value;
    const figure = figures[week % figures.length];
    const [text, clue] = subject === 'History' ? [figure[1], figure[2]] : readings[subject];
    const passage = element('p', text);
    const reference = element('details');
    reference.append(element('summary', 'Read the passage'), passage, button('Highlight a supporting clue', () => highlight(passage, text, clue)));
    container.replaceChildren(element('p', 'If this is review, try to remember a supporting detail before opening the passage.'), reference);
    reflection(container, thinkingQuestions, () => record(subject, 'Five Thinking Questions', 'completed'));
  }
  select.addEventListener('change', render);
  render();
}

function markedSentence(sentence) {
  const [before, word, after] = sentence.split(/[\[\]]/);
  const line = element('p');
  line.append(before, element('mark', word), after);
  return line;
}

function mountGrammar(record, day) {
  const review = document.querySelector('#grammarReview');
  const practice = document.querySelector('#grammarPractice');
  const labels = grammarLessons.map(([part]) => part);
  for (const [part, definition, sentence, explanation] of grammarLessons) {
    const card = element('details');
    card.append(element('summary', part), element('p', definition), markedSentence(sentence), element('p', explanation));
    review.append(card);
  }

  const practiceSentences = grammarLessons.map(([part, , , , sentence, explanation]) => [part, sentence, explanation]);
  const rounds = [practiceSentences, grammarInContext];
  for (const [index, title] of ['Start a refresher round', 'Try words in context'].entries()) {
    document.querySelector('#grammarModes').append(button(title, () => startRound(rounds[index], title)));
  }

  function startRound(bank, title) {
    const start = day % bank.length;
    const questions = [...bank.slice(start), ...bank.slice(0, start)].slice(0, 6);
    let correct = 0;
    const tracker = newPractice(practice, 'grammar');
    function showQuestion(index) {
      const [part, sentence, explanation] = questions[index];
      const options = element('div');
      const feedback = element('p');
      feedback.setAttribute('role', 'status');
      const heading = element('h3', 'Question ' + (index + 1) + ' of ' + questions.length);
      heading.tabIndex = -1;
      practice.replaceChildren(heading, markedSentence(sentence), options, feedback);
      heading.focus();
      tracker.question({key: 'grammar:'+title.slice(0,20)+':'+((start+index)%bank.length),
        prompt: 'Part of speech: ' + part.toLowerCase(), op: 'grammar', expected: labels.indexOf(part)+1});
      choices(options, 'What job is the highlighted word doing?', labels, answer => {
        tracker.attempt(answer === part, labels.indexOf(answer)+1);
        if (answer === part) correct += 1;
        feedback.textContent = (answer === part ? 'Correct. ' : 'This word is a ' + part.toLowerCase() + ' here. ') + explanation;
        const next = button(index + 1 < questions.length ? 'Next sentence' : 'See results', () => {
          if (index + 1 < questions.length) {
            showQuestion(index + 1);
            return;
          }
          const summary = element('h3', 'You got ' + correct + ' of ' + questions.length + ' right.');
          summary.tabIndex = -1;
          practice.replaceChildren(summary, button('Practice again', () => startRound(bank, title)));
          record('Language Arts', title === 'Start a refresher round' ? 'Parts of speech refresher' : 'Parts of speech in context',
            correct >= 5 ? 'completed' : 'needs_practice', undefined, tracker.finish(true));
          summary.focus();
        });
        options.replaceChildren(next);
        next.focus();
      });
    }
    showQuestion(0);
  }
}
