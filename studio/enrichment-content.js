export const cases = [
  {
    relation: 'Equal groups with a known size', operation: 'Multiply',
    examples: [
      ['Maya packs 6 bags. Each bag holds 4 markers. She uses 2 colors of labels. How many markers does she pack?', 'Each bag holds 4 markers.', 24],
      ['There are 7 racks with 3 helmets on each rack. Two racks are blue. How many helmets are there?', '3 helmets on each rack', 21],
      ['Five teams get 8 cones apiece. The game starts at 4. How many cones are given out?', '8 cones apiece', 40],
    ],
  },
  {
    relation: 'A total shared equally', operation: 'Divide',
    examples: [
      ['Jules shares 24 beads equally among 6 friends. The beads come in 3 colors. How many does each friend get?', '24 beads equally among 6 friends', 4],
      ['A coach divides 35 practice balls evenly among 5 teams. Each team has 9 players. How many balls go to one team?', '35 practice balls evenly among 5 teams', 7],
      ['Four students split 32 cards so everyone gets the same amount. The cards come in 2 sizes. How many does each student get?', 'split 32 cards so everyone gets the same amount', 8],
    ],
  },
  {
    relation: 'The difference between two amounts', operation: 'Subtract',
    examples: [
      ['One shelf has 28 books and another has 16. The shelves are both 3 feet wide. How many more books are on the first shelf?', 'How many more books', 12],
      ['Ivy made 41 baskets this week. Last week she made 25. She practiced on 3 days. By how many did her total increase?', 'By how many did her total increase?', 16],
      ['One plant grew 32 centimeters and another grew 19 centimeters. They got the same amount of water. How much taller did the first plant grow?', 'How much taller', 13],
    ],
  },
  {
    relation: 'Combining two parts to find the whole', operation: 'Add',
    examples: [
      ['The morning group collected 18 cans. The afternoon group collected 23. They worked for 2 hours. How many cans did both groups collect together?', 'both groups collect together', 41],
      ['One box contains 14 crayons and another contains 19. The boxes cost 3 dollars each. How many crayons are in the two boxes altogether?', 'the two boxes altogether', 33],
      ['Sam reads 16 pages before lunch and 28 after lunch. The book has 8 chapters. What is the total number of pages Sam read that day?', 'total number of pages Sam read that day', 44],
    ],
  },
];

export const listening = [
  ['The rehearsal had already started when Lina opened the door. She took off her shoes and tiptoed to a chair in the back.', 'Why did Lina tiptoe?', ['She wanted to avoid interrupting.', 'She was counting the chairs.', 'She was getting ready to run.'], 0, 'The rehearsal had already started'],
  ['Omar looked out the window, put his sneakers back in the closet, and pulled on his rain boots before heading out.', 'What did Omar probably notice outside?', ['Bright sunshine.', 'Wet weather.', 'A missing shoe.'], 1, 'pulled on his rain boots'],
  ['At the end of lunch, Bea wrapped the last cookie in a napkin and wrote her brother’s name on it.', 'What was Bea probably planning?', ['To throw the cookie away.', 'To write a recipe.', 'To save a cookie for her brother.'], 2, 'wrote her brother’s name on it'],
];

export const vocabulary = [
  ['infer', 'Reach a conclusion using clues.', 'I can infer it rained because the steps are wet.', 'Your friend brings a towel and goggles. What can you infer?'],
  ['evidence', 'Information that helps show whether a claim is true.', 'The muddy footprints were evidence that someone crossed the garden.', 'What evidence could show that a plant needs light?'],
  ['contrast', 'Explain how two things differ.', 'I can contrast the two stories by comparing their endings.', 'Contrast a paper map and a map on your phone.'],
  ['justify', 'Give a reason that supports a choice or answer.', 'I can justify my answer by pointing to the measurement.', 'How would you justify choosing a quieter place to read?'],
  ['sequence', 'The order in which things happen.', 'I wrote the steps in sequence so someone could repeat the experiment.', 'Describe the sequence you follow when getting ready for school.'],
  ['predict', 'Make a reasoned guess about what will happen.', 'I predict that the ice will melt faster on the warm plate.', 'What would you predict if a shopping bag had a small tear?'],
  ['perspective', 'The way someone sees a situation.', 'From the bus driver’s perspective, the delay helped keep people safe.', 'Describe a game from the perspective of a player and a referee.'],
];

export const figures = [
  ['Katherine Johnson', 'In 1962, NASA prepared to send astronaut John Glenn into orbit. Johnson, a mathematician, checked the computer’s calculations by hand before the mission.', 'Johnson checked the computer’s calculations by hand', 'https://www.nasa.gov/image-article/liftoff-of-john-glenns-friendship-7-feb-20-1962/'],
  ['Frederick Douglass', 'Douglass wrote about his experiences of enslavement in an autobiography first published in 1845. His account gave readers a firsthand perspective on a system he worked to end.', 'an autobiography first published in 1845', 'https://www.loc.gov/collections/frederick-douglass-papers/articles-and-essays/in-his-own-words/'],
  ['John Glenn', 'In 1962, John Glenn became the first American to orbit Earth. After a warning suggested a problem with the heat shield, the capsule returned safely and landed in the Atlantic.', 'the first American to orbit Earth', 'https://www.nasa.gov/image-article/liftoff-of-john-glenns-friendship-7-feb-20-1962/'],
];

export const readings = {
  Science: ['Two identical plants got the same amount of water. One sat by a sunny window and one sat in a dark cupboard. A week later, the cupboard plant had paler leaves.', 'the same amount of water'],
  'Social Studies': ['A town has money for either a playground or a crosswalk this year. Families want a place to play, but people near the school say it is difficult to cross the street safely.', 'it is difficult to cross the street safely'],
  Literature: ['Ren reached the finish line first, then turned back. Cam had dropped a shoe in the mud. Ren picked it up and walked to the finish beside Cam.', 'turned back'],
};

export const thinkingQuestions = [
  'What happened or what is the main claim?',
  'Which detail supports your answer?',
  'Why did it happen or how does it work?',
  'What is another explanation or viewpoint?',
  'Where could you use this idea again?',
];

export const grammarLessons = [
  ['Noun', 'Names a person, place, thing, or idea.', 'The [library] closes at six.', 'Library names a place.', 'Her [patience] helped the team.', 'Patience names a quality, which is an idea.'],
  ['Pronoun', 'Takes the place of a noun or noun phrase.', '[They] planted carrots after school.', 'They stands in for the people who planted carrots.', 'When Nora found the key, [she] opened the gate.', 'She refers back to Nora.'],
  ['Verb', 'Shows an action or a state of being.', 'The kitten [pounced] on the toy.', 'Pounced tells what the kitten did.', 'The players [seem] tired today.', 'Seem links the players to a description of how they appear.'],
  ['Adjective', 'Describes a noun or pronoun.', 'A [curious] fox watched from the bushes.', 'Curious describes the fox.', 'The soup tasted [salty].', 'Salty describes the soup, even though the word comes after tasted.'],
  ['Adverb', 'Can describe a verb, an adjective, or another adverb. It can tell how, when, where, or to what degree.', 'The bus arrived [early].', 'Early tells when the bus arrived.', 'The puzzle was [extremely] tricky.', 'Extremely tells how tricky the puzzle was. It describes the adjective tricky.'],
  ['Preposition', 'Shows how a noun or pronoun relates to another part of the sentence, often in place, time, or direction.', 'The note fell [under] the desk.', 'Under links the location of the note to the desk.', 'We will practice [after] lunch.', 'After relates the time of practice to lunch.'],
  ['Conjunction', 'Joins words, groups of words, or clauses.', 'We brought maps [and] snacks.', 'And joins maps and snacks.', 'I wanted to play outside, [but] it was raining.', 'But joins two ideas that contrast.'],
  ['Interjection', 'Expresses a sudden feeling or reaction.', '[Wow], that model is tall!', 'Wow expresses surprise.', '[Oops], I dropped the last puzzle piece.', 'Oops expresses a reaction to a small mistake.'],
  ['Determiner', 'Comes before a noun to help show which one, whose, or how many. A, an, and the are determiners called articles.', 'Can you pass me [those] markers?', 'Those points out which markers are meant.', 'She picked [an] orange from the bowl.', 'An signals one orange without specifying which one.'],
];

export const grammarInContext = [
  ['Adjective', 'We caught the [early] bus.', 'Early describes which bus we caught. In “The bus arrived early,” it tells when the bus arrived.'],
  ['Verb', 'We will [paint] the fence tomorrow.', 'Paint tells what we will do. In “The paint dried,” paint names a thing.'],
  ['Noun', 'Some [light] came through the window.', 'Light names what came through the window. In “Carry the light bag,” light describes the bag.'],
  ['Pronoun', '[Those] belong to our group.', 'Those stands for the things that belong to the group. In “those markers,” those points out which markers.'],
  ['Conjunction', 'We started cleanup [after] the bell rang.', 'After connects the main idea to a clause with a subject and verb. In “after lunch,” it is a preposition.'],
  ['Adverb', 'The team practiced [hard] before the game.', 'Hard tells how they practiced. An adverb does not need to end in -ly.'],
  ['Verb', 'The birds [are] quiet this morning.', 'Are links the birds to the description quiet. A verb can describe a state rather than an action.'],
  ['Adjective', 'The movie was [funny].', 'Funny describes the movie. A word can end in -y or -ly and still be an adjective, as in “a friendly dog.”'],
  ['Adverb', 'Nina read the instructions [carefully].', 'Carefully tells how Nina read the instructions.'],
];
