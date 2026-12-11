import { multiply } from './q8.js';
import { cardsIn, removeCard, duel } from './rules.js';
export function randomCard(hand, rng = Math.random) {
  const cards = cardsIn(hand);
  if (!cards.length) throw new RangeError('Empty hand');
  return cards[Math.min(cards.length - 1, Math.floor(rng() * cards.length))];
}
const deckCache = new Map();
// Two-round pure-strategy maximin of the score difference.
// No access to the opponent's pending choice. This is not a mixed Nash solver.
export function deckValue(own, other, depth = 2) {
  if (!own || !other || depth === 0) return 0;
  const key = `${own},${other},${depth}`;
  if (deckCache.has(key)) return deckCache.get(key);
  const value = Math.max(...cardsIn(own).map(a => deckMoveValue(own, other, a, depth)));
  deckCache.set(key, value);
  return value;
}
function deckMoveValue(own, other, a, depth = 2) {
  return Math.min(...cardsIn(other).map(b => duel(a, b).result + deckValue(removeCard(own, a), removeCard(other, b), depth - 1)));
}
function chooseBest(scored, rng) {
  const best = Math.max(...scored.map(item => item.value));
  const candidates = scored.filter(item => item.value === best);
  return candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))].card;
}
export function chooseDeck(own, other, strategy = 'random', rng = Math.random) {
  if (strategy === 'random') return randomCard(own, rng);
  return chooseBest(cardsIn(own).map(card => ({ card, value: deckMoveValue(own, other, card) })), rng);
}
const chainCache = new Map();
// Negamax: value for the player to move. The initial q=+1 is not terminal.
export function chainValue(q, own, other) {
  if (!own && !other) return 0;
  if (!own) return -chainValue(q, other, own);
  const key = `${q},${own},${other}`;
  if (chainCache.has(key)) return chainCache.get(key);
  const value = Math.max(...cardsIn(own).map(card => chainMoveValue(q, own, other, card)));
  chainCache.set(key, value);
  return value;
}
export function chainMoveValue(q, own, other, card) {
  const next = multiply(q, card);
  const remaining = removeCard(own, card);
  if (next === 1) return 1;
  if (next === -1) return -1;
  return other ? -chainValue(next, other, remaining) : chainValue(next, remaining, other);
}
export function chooseChain(state, strategy = 'random', rng = Math.random) {
  const own = state.hands[state.turn], other = state.hands[1 - state.turn];
  if (strategy === 'random') return randomCard(own, rng);
  return chooseBest(cardsIn(own).map(card => ({ card, value: chainMoveValue(state.q, own, other, card) })), rng);
}
