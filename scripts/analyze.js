import { CARDS, inverse, label } from '../js/q8.js';
import { FULL_HAND, cardsIn, createChain, playChain, createDeck, playDeck } from '../js/rules.js';
import { chainValue, chooseChain, chooseDeck } from '../js/strategies.js';

// Seeded RNG makes simulation output reproducible. No network or user data.
function seeded(seed) { return () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed / 4294967296; }; }
const visited = new Set(), terminal = { firstWins:0, secondWins:0, draws:0 };
function walk(state) {
  const key = `${state.q},${state.hands},${state.turn},${state.over},${state.result}`;
  if (visited.has(key)) return;
  visited.add(key);
  if (state.over) { terminal[state.result === 1 ? 'firstWins' : state.result === -1 ? 'secondWins' : 'draws']++; return; }
  for (const card of cardsIn(state.hands[state.turn])) walk(playChain(state,card));
}
walk(createChain());
console.log(JSON.stringify({ chainExact: { initialValueForFirst:chainValue(1,FULL_HAND,FULL_HAND), reachableStates:visited.size, uniqueTerminalStates:terminal,
  winningReplies:CARDS.map(card => `${label(card)} × ${label(inverse(card))} = +1`) } },null,2));
for (const game of ['chain','deck']) for (const strategies of [['random','random'],['lookahead','random'],['random','lookahead'],['lookahead','lookahead']]) {
  const rng = seeded(20261211), results = { firstWins:0, secondWins:0, draws:0 };
  const count = 1000;
  for (let i=0;i<count;i++) {
    let state = game === 'chain' ? createChain() : createDeck();
    while (!state.over) state = game === 'chain' ? playChain(state,chooseChain(state,strategies[state.turn],rng))
      : playDeck(state,chooseDeck(state.hands[0],state.hands[1],strategies[0],rng),chooseDeck(state.hands[1],state.hands[0],strategies[1],rng));
    results[state.result === 1 ? 'firstWins' : state.result === -1 ? 'secondWins' : 'draws']++;
  }
  console.log(JSON.stringify({ game, strategies, count, results }));
}
