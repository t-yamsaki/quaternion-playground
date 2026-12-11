import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, CARDS, multiply, inverse } from '../js/q8.js';
import { FULL_HAND, cardsIn, duel, createDeck, playDeck, createChain, playChain } from '../js/rules.js';
import { randomCard, chooseDeck, chooseChain, chainValue, chainMoveValue } from '../js/strategies.js';
import { loadStats, saveStats, emptyStats } from '../js/storage.js';

test('Q8: closure (64), associativity (512), identity and two-sided inverses', () => {
  for (const a of ELEMENTS) {
    assert.equal(multiply(a, 1), a); assert.equal(multiply(1, a), a);
    assert.equal(multiply(a, inverse(a)), 1); assert.equal(multiply(inverse(a), a), 1);
    for (const b of ELEMENTS) {
      assert.ok(ELEMENTS.includes(multiply(a, b)));
      for (const c of ELEMENTS) assert.equal(multiply(multiply(a, b), c), multiply(a, multiply(b, c)));
    }
  }
});
test('Q8: defining relations, signs, noncommutativity, invalid input', () => {
  assert.equal(multiply(2, 3), 4); assert.equal(multiply(3, 4), 2); assert.equal(multiply(4, 2), 3);
  assert.equal(multiply(3, 2), -4); assert.equal(multiply(4, 3), -2); assert.equal(multiply(2, 4), -3);
  for (const a of CARDS) assert.equal(multiply(a, a), -1);
  for (const a of ELEMENTS) for (const b of ELEMENTS) {
    assert.equal(multiply(-a, b), -multiply(a, b)); assert.equal(multiply(-a, -b), multiply(a, b));
  }
  assert.throws(() => multiply(0, 1), RangeError); assert.throws(() => inverse(5), RangeError);
});
test('All 36 duel outcomes match the independent fixture and opposite perspectives', () => {
  const expected = [
    [0,0,1,-1,-1,1], [0,0,-1,1,1,-1], [-1,1,0,0,1,-1],
    [1,-1,0,0,-1,1], [1,-1,-1,1,0,0], [-1,1,1,-1,0,0],
  ];
  CARDS.forEach((a,i) => CARDS.forEach((b,j) => {
    assert.equal(duel(a,b).result, expected[i][j]);
    assert.equal(duel(a,b).result + duel(b,a).result, 0);
  }));
  assert.throws(() => duel(1,2));
});
test('Deck: all six cards consumed, no reuse, immutable transitions, win/loss/draw', () => {
  const outcomes = new Set();
  function permutations(items) { return items.length ? items.flatMap((x,i) => permutations(items.filter((_,j) => i !== j)).map(rest => [x,...rest])) : [[]]; }
  for (const opponent of permutations(CARDS)) {
    let state = createDeck();
    for (let i=0;i<6;i++) {
      const old = structuredClone(state);
      const next = playDeck(state,CARDS[i],opponent[i]);
      assert.deepEqual(state,old);
      assert.equal(next.over,i === 5); assert.equal(cardsIn(next.hands[0]).length,5-i);
      if (i < 5) assert.throws(() => playDeck(next,CARDS[i],opponent[i]));
      state = next;
    }
    assert.deepEqual(state.hands,[0,0]);
    assert.equal(state.result,Math.sign(state.scores[0]-state.scores[1]));
    outcomes.add(state.result);
    assert.throws(() => playDeck(state,2,3));
  }
  assert.deepEqual([...outcomes].sort(),[-1,0,1]);
});
test('Chain: initial +1 is live; second player wins with inverse for every opening and either seat', () => {
  assert.equal(chainValue(1,FULL_HAND,FULL_HAND),-1);
  for (const first of [0,1]) for (const card of CARDS) {
    let state = createChain(first);
    assert.equal(state.over,false);
    state = playChain(state,card);
    assert.equal(state.turn,1-first); assert.equal(state.over,false);
    const chosen = chooseChain(state,'lookahead',() => 0);
    assert.equal(chosen,inverse(card));
    state = playChain(state,chosen);
    assert.equal(state.q,1); assert.equal(state.over,true); assert.equal(state.result,first === 0 ? -1 : 1);
    assert.throws(() => playChain(state,2));
  }
});
test('Chain: -1 loses for the mover, used cards rejected, no mutation, draw fallback', () => {
  for (const first of [0,1]) {
    const state = playChain(createChain(first),2);
    const old = structuredClone(state);
    const end = playChain(state,2);
    assert.deepEqual(state,old); assert.equal(end.q,-1); assert.equal(end.result,first === 0 ? 1 : -1);
  }
  let state = playChain(createChain(),2);
  state = playChain(state,3);
  assert.throws(() => playChain(state,2));
  const synthetic = { ...createChain(),q:2,hands:[4,0] };
  const end = playChain(synthetic,3);
  assert.equal(end.result,0); assert.equal(end.over,true);
});
test('Chain: exhaustive reachable-state solver agrees with independent rule-based minimax', () => {
  const memo = new Map();
  function solve(state) {
    if (state.over) return state.result;
    const key = `${state.q},${state.hands},${state.turn}`;
    if (memo.has(key)) return memo.get(key);
    const scores = cardsIn(state.hands[state.turn]).map(card => solve(playChain(state,card)));
    const result = state.turn === 0 ? Math.max(...scores) : Math.min(...scores);
    assert.equal(chainValue(state.q,state.hands[state.turn],state.hands[1-state.turn]) * (state.turn === 0 ? 1 : -1) || 0,result || 0);
    const chosen = chooseChain(state,'lookahead',() => 0);
    assert.equal(solve(playChain(state,chosen)),result);
    memo.set(key,result);
    return result;
  }
  assert.equal(solve(createChain()),-1);
  assert.equal(solve(createChain(1)),1);
  assert.ok(memo.size > 1000);
});
test('CPU strategies: legal remaining cards, deterministic injection, terminal preference', () => {
  assert.equal(randomCard(FULL_HAND,() => 0),2);
  assert.throws(() => randomCard(0));
  assert.equal(chooseDeck(1,4,'lookahead',() => 0),2);
  assert.equal(chainMoveValue(2,FULL_HAND,FULL_HAND,-2),1);
  for (const strategy of ['random','lookahead']) {
    let state = createDeck();
    while (!state.over) {
      const a = chooseDeck(state.hands[0],state.hands[1],strategy,() => .3);
      const b = chooseDeck(state.hands[1],state.hands[0],strategy,() => .7);
      state = playDeck(state,a,b);
    }
    assert.equal(state.history.length,6);
  }
});
test('Storage: round trip, denied access, corrupt JSON and invalid counter filtering', () => {
  let value = null;
  const storage = { getItem:() => value, setItem:(_,next) => { value = next; } };
  const stats = emptyStats(); stats.rps.win = 3;
  assert.equal(saveStats(storage,stats),true); assert.deepEqual(loadStats(storage),stats);
  value = '{broken'; assert.deepEqual(loadStats(storage),emptyStats());
  value = JSON.stringify({ rps:{win:-1,loss:'2',draw:Infinity} }); assert.deepEqual(loadStats(storage),emptyStats());
  assert.deepEqual(loadStats(undefined),emptyStats()); assert.equal(saveStats(undefined,stats),false);
});
