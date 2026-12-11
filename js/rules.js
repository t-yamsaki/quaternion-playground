import { CARDS, multiply } from './q8.js';
export const FULL_HAND = 63;
export function cardsIn(mask) { return CARDS.filter((_, index) => mask & (1 << index)); }
export function removeCard(mask, card) {
  const index = CARDS.indexOf(card);
  if (index < 0 || !(mask & (1 << index))) throw new RangeError('Card unavailable');
  return mask & ~(1 << index);
}
// Results are always from player 0's perspective: +1 win, -1 loss, 0 draw.
export function duel(a, b) {
  if (!CARDS.includes(a) || !CARDS.includes(b)) throw new RangeError('Invalid card');
  const product = multiply(a, b);
  return { product, result: Math.abs(product) === 1 ? 0 : Math.sign(product) };
}
export function createDeck() {
  return { hands: [FULL_HAND, FULL_HAND], scores: [0, 0], history: [], over: false, result: null };
}
export function playDeck(state, a, b) {
  if (state.over) throw new Error('Game finished');
  const hands = [removeCard(state.hands[0], a), removeCard(state.hands[1], b)];
  const round = duel(a, b);
  const scores = state.scores.map((score, index) => score + Number(round.result === (index === 0 ? 1 : -1)));
  const over = hands.every(hand => hand === 0);
  return { hands, scores, history: [...state.history, { a, b, ...round }], over,
    result: over ? Math.sign(scores[0] - scores[1]) : null };
}
export function createChain(first = 0) {
  if (first !== 0 && first !== 1) throw new RangeError('Invalid first player');
  return { q: 1, hands: [FULL_HAND, FULL_HAND], turn: first, history: [], over: false, result: null };
}
export function playChain(state, card) {
  if (state.over) throw new Error('Game finished');
  const actor = state.turn;
  const hands = [...state.hands];
  hands[actor] = removeCard(hands[actor], card);
  const q = multiply(state.q, card);
  let result = q === 1 ? (actor === 0 ? 1 : -1) : q === -1 ? (actor === 0 ? -1 : 1) : null;
  if (result === null && hands.every(hand => hand === 0)) result = 0;
  const next = 1 - actor;
  return { q, hands, turn: hands[next] ? next : actor, over: result !== null, result,
    history: [...state.history, { before: state.q, card, q, actor }] };
}
