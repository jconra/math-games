// WHAT IS SAID BETWEEN THE ISLAND AND HOME: plain data, no page. NOT ONE WORD HERE IS DECIDED YET (rules_home.js says so with the rest): the first answer is the game's maker's to write. He: "I dont think we need a lot of dialog if
// the information is mostly on the projector screen." So it is slides: `big` a child of six reads in five seconds, `lines` under it, and `more`, a longer line for the child who
// reads well (shown from second grade on). {me}, {mate}, {base}, {days}: filled in by home.js; face: the head researcher is there in light beside it.
//   READY    the messages one can send without writing        ANSWER  the first answer (`also`: one slide more, by what you had sent)
//   JOBS     the five things they ask for, one after another: ask (the slide), does (the sign of what is to be done, short), thanks (the slide), gift (GIFTS)
//   GIFTS    what comes back through the crack: { name, does }      LAST, WELCOME, STAYING, NAMES   the end that is none
export const READY = [{ id: 'ok', text: 'WE ARE OK' }, { id: 'hello', text: 'HELLO HOME' }, { id: 'pizza', text: 'SEND PIZZA' }];
export const ANSWER = [
  { over: 'MESSAGE RECEIVED', big: 'You are alive!', lines: ['We all jumped up and cheered.'], more: 'The whole lab came running to see your message.', face: true },
  { big: 'Our lab has a hole in it', lines: ['It is round, and full of jungle.'], more: 'It is 26 meters wide. The rest of the lab is with you.', face: true },
  { big: 'Something eats our ferns', lines: ['The ones in the lobby. It is quick!'], more: 'We only ever see its tail go round the corner.', face: true },
  { also: true },
  { big: 'Will you help us?', lines: ['We have 5 questions about your island.'], more: 'One at a time. Each answer is a small message.', face: true },
];
export const ALSO = {
  ok: { big: 'We told everyone', lines: ['{me} and {mate} are OK!'], more: 'Your families send a very big hug.', face: true },
  hello: { big: 'Hello, {me}!', lines: ['Hello, {mate}!'], more: 'We say good night to you both every evening.', face: true },
  pizza: { big: 'We tried to send pizza', lines: ['The crack is only as big as a hand.'], more: 'One slice got stuck. We ate it.', face: true },
  own: { big: 'We read your message', lines: ['We read it three times!'], more: 'It is on the wall now, by the coffee machine.', face: true },
};
export const JOBS = [
  { id: 'trex', ask: { big: 'Is there a T. rex?', lines: ['Send us a picture. Not too close!'], more: 'Nobody has ever taken a picture of a living one.' }, does: 'A picture of a T. rex', word: 'A PICTURE', there: 'Send the picture', thanks: { big: 'What a picture!', lines: ['It hangs in our hall now.'], more: 'Somebody screamed when they came round the corner.' }, gift: 'paint' },
  { id: 'stone', ask: { big: 'How heavy are your stones?', lines: ['Bring 3 stones to this desk.'], more: 'We want to know if a stone was as heavy then as now.' }, does: 'Bring 3 stones to the radio desk', word: 'STONES', there: 'Weigh the stones', thanks: { big: 'As heavy as ours!', lines: ['Thank you for carrying them.'], more: 'So we know the island pulls on you just as home does.' }, gift: 'ball' },
  { id: 'leaf', ask: { big: 'Send a leaf, please', lines: ['From the tallest tree near you.'], more: 'Look for the light over it. Tall trees are the old ones.' }, does: 'Take a leaf from the tallest tree', word: 'A LEAF', there: 'Send the leaf', thanks: { big: 'It is still green!', lines: ['And millions of years old.'], more: 'We put it in water, and it has grown a root.' }, gift: 'seeds' },
  { id: 'sea', ask: { big: 'How high are you?', lines: ['Go to the sea and measure.'], more: 'We want to draw a map with your lab and the beach on it.' }, does: 'Measure at the sea', word: 'THIS HIGH', there: 'Send how high it is', thanks: { big: 'Now we have a map', lines: ['With you on it!'], more: 'We put a small flag where your lab stands.' }, gift: 'flag' },
  { id: 'herd', ask: { big: 'How big is a herd?', lines: ['Find plant eaters, and count them.'], more: 'We have only ever found their bones, one at a time.' }, does: 'Count a herd', word: 'THIS MANY', there: 'Send how many', thanks: { big: 'So many friends!', lines: ['We thought they lived alone.'], more: 'All our books are wrong, and we are very happy.' }, gift: 'bell' },
];
// (the weight of an egg in place of the stones, once there are nests to find: home.js asks G.of.eggs)
export const GIFTS = {
  photo: { name: 'A picture of us all', does: 'It stands on the radio desk' }, paint: { name: 'A can of paint', does: 'Your fences are painted' }, ball: { name: 'A ball', does: 'It lies by the lab. Kick it!' },
  seeds: { name: 'Seeds of an apple tree', does: 'It grows by the lab' }, flag: { name: 'A flag', does: 'It flies by the lab' }, bell: { name: 'A bell', does: 'It hangs by the lab. Ring it!' },
};
export const LAST = [
  { big: 'That was all we asked', lines: ['Thank you, {me} and {mate}!'], more: 'You are the best explorers we have ever lost.', face: true },
  { big: 'You can come home', lines: ['It takes {way} power to open the way.'], more: 'The way stays open. You can go back any time.', face: true },
  { big: 'Or you can stay', lines: ['Then your new lab needs a name!'], more: 'Both are good. It is your choice.', face: true },
];
// at home, on the big screen
export const WELCOME = [
  { big: 'Welcome home!', lines: ['{me} and {mate}'], more: '' },
  { id: 'days', big: '{days} on the island' }, { id: 'built', big: 'You built all this' }, { id: 'pets', big: 'Your animals' },
  { big: 'The way stays open', lines: ['Go back to the island any time.'], more: '' },
];
export const NAMES = ['Fern Base', 'Dino Camp', 'Our Island'];
export const STAYING = [{ big: 'You are staying!', lines: ['We knew it.'], more: 'Somebody has to look after the dinosaurs.', face: true }, { big: '{base}', lines: ['That is a very good name.'], more: 'The sign is on its way to you now.', face: true }];
