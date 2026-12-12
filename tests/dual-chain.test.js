import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { multiply, inverse } from '../js/q8.js';
import '../chain/policies.js';
import '../chain/engine.js';

const D = globalThis.Dual;
const CPUs = ['Random', 'Read-safe', 'Read-strike', 'Bayes-Plan', 'Switch-DP-Action', 'Safe-Select'];
const units = [1, 2, 3, 4, -1, -2, -3, -4];
const expectedQ = (q, a, b) => units.indexOf(multiply(multiply(inverse(units[b]), units[q]), units[a]));
const reward = q => q > 0 && q < 4 ? 1 : q > 4 ? -1 : 0;
function seedRng(seed) { return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32); }
function distribution(p, n) {
  assert.equal(p.length, n);
  assert.ok(p.every(x => Number.isFinite(x) && x >= 0 && x <= 1));
  assert.ok(Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-9);
}

test('Dual Chain: all transitions agree with the independently tested Q8 engine and seat symmetry', () => {
  for (let q = 0; q < 8; q++) for (const a of D.HAND) for (const b of D.HAND) {
    const next = expectedQ(q, a, b);
    assert.equal(D.transition(q, a, b), next);
    assert.equal(D.PTS[next], reward(next));
    assert.equal(D.transition(D.INV[q], b, a), D.INV[next]);
    assert.equal(reward(next) + reward(D.INV[next]), 0);
  }
  for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) {
    assert.equal(units[D.mul(a, b)], multiply(units[a], units[b]));
  }
});

test('Dual Chain: every legal five-round history terminates with one card left and consistent scores', () => {
  let leaves = 0;
  const outcomes = new Set();
  function visit(s) {
    if (s.t === 5) {
      leaves++;
      assert.equal(D.cards(s.A).length, 1); assert.equal(D.cards(s.B).length, 1);
      assert.equal(s.d, s.sa - s.sb); assert.ok(s.sa + s.sb <= 5);
      outcomes.add(Math.sign(s.d));
      return;
    }
    for (const a of D.cards(s.A)) for (const b of D.cards(s.B)) {
      const next = D.step(s, a, b), q = expectedQ(s.q, a, b), point = reward(q);
      assert.equal(next.q, q); assert.equal(next.t, s.t + 1);
      assert.equal(next.sa, s.sa + Number(point === 1));
      assert.equal(next.sb, s.sb + Number(point === -1));
      assert.equal(D.cards(next.A).length, 5 - s.t);
      visit(next);
    }
  }
  visit(D.initial());
  assert.equal(leaves, 518400);
  assert.deepEqual([...outcomes].sort(), [-1, 0, 1]);
  let s = D.initial();
  const before = structuredClone(s);
  const next = D.step(s, 1, 1);
  assert.deepEqual(s, before); assert.equal(next.q, 0); assert.equal(next.t, 1);
  assert.throws(() => D.step(next, 1, 2), /Illegal move/);
  assert.throws(() => D.step(next, 2, 1), /Illegal move/);
  for (let i = 0; i < 5; i++) s = D.step(s, D.HAND[i], D.HAND[i]);
  assert.throws(() => D.step(s, D.cards(s.A)[0], D.cards(s.B)[0]), /Illegal move/);
});

// Independent guide oracle: evaluate every legal cell with the original Q8 engine,
// then compare recommendations with the documented strategy criteria.
function guideOracle(s) {
  const a = D.cards(s.A), b = D.cards(s.B);
  const qs = a.map(x => b.map(y => expectedQ(s.q, x, y)));
  const rs = qs.map(row => row.map(reward));
  const wins = rs.map(row => row.filter(x => x === 1).length);
  const losses = rs.map(row => row.filter(x => x === -1).length);
  const net = wins.map((w, i) => w - losses[i]);
  const best = Math.max(...net);
  const reserve = net.map((v, i) => v >= 0 && v < best ? i : -1).filter(i => i >= 0);
  const cols = b.map((_, j) => -rs.reduce((v, row) => v + row[j], 0));
  const opponent = cols.map((v, j) => v === Math.max(...cols) ? j : -1).filter(j => j >= 0);
  const readWins = rs.map(row => opponent.filter(j => row[j] === 1).length);
  const readLosses = rs.map(row => opponent.filter(j => row[j] === -1).length);
  const hold = qs.map(row => row.filter(q => q % 4 === s.q % 4).length);
  function bestIndices(criteria, ids = a.map((_, i) => i)) {
    for (const values of criteria) {
      const max = Math.max(...ids.map(i => values[i]));
      ids = ids.filter(i => values[i] === max);
    }
    return ids;
  }
  return {
    Net: bestIndices([net]), Safe: bestIndices([losses.map(x => -x), wins]),
    'Second-best': bestIndices([net], s.t < 4 && reserve.length ? reserve : undefined),
    'Shift-axis': bestIndices(s.t === 4 ? [net] : [hold.map(x => -x), net]),
    'Read-safe': bestIndices([readLosses.map(x => -x), readWins]),
    'Read-strike': bestIndices([readWins, readLosses.map(x => -x)]),
  };
}

test('Dual Chain: matrix and six strategy guides agree on every reachable pre-terminal board', () => {
  const visited = new Set();
  function visit(s) {
    if (s.t === 5) return;
    const key = `${s.q},${s.A},${s.B},${s.t}`;
    if (visited.has(key)) return;
    visited.add(key);
    const board = D.board(s), p = D.fixed(s), oracle = guideOracle(s);
    board.a.forEach((a, i) => board.b.forEach((b, j) => {
      assert.equal(board.q[i][j], expectedQ(s.q, a, b));
      assert.equal(board.r[i][j], reward(expectedQ(s.q, a, b)));
    }));
    for (const [name, ids] of Object.entries(oracle)) {
      distribution(p[name], board.a.length);
      assert.deepEqual(p[name].map((v, i) => v > 0 ? i : -1).filter(i => i >= 0), ids);
    }
    for (const a of board.a) for (const b of board.b) visit(D.step(s, a, b));
  }
  visit(D.initial());
  assert.ok(visited.size > 1000);
});

test('Dual Chain: supplied policy bytes preserved; every table index and probability row is valid', () => {
  const bytes = readFileSync(new URL('../chain/policies.js', import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'eda1108f933c804a8abde0c92a15c7bc922c4d22cf957fe00216703f2cc82053');
  for (const name of CPUs.slice(3)) {
    let count = 1;
    const layers = globalThis.DUAL_POLICIES[name];
    assert.equal(layers.length, 5);
    layers.forEach((layer, t) => {
      assert.equal(layer.count, count);
      assert.ok([1, 2].includes(layer.width));
      const indices = Buffer.from(layer.indices, 'base64');
      assert.equal(indices.length, count * layer.width);
      layer.rows.forEach(p => distribution(p, 6 - t));
      for (let i = 0; i < count; i++) {
        const k = layer.width === 1 ? indices[i] : indices.readUInt16LE(i * 2);
        assert.ok(k < layer.rows.length);
      }
      count *= (6 - t) ** 2;
    });
  }
});

test('Dual Chain: all six CPUs complete five rounds from both seats with public-history policies', () => {
  const rng = seedRng(20261212);
  for (const A of CPUs) for (const B of CPUs) for (let game = 0; game < 20; game++) {
    let s = D.initial();
    for (let t = 0; t < 5; t++) {
      const old = structuredClone(s), swapped = D.swap(s);
      distribution(D.policy(A, s), 6 - t); distribution(D.policy(B, swapped), 6 - t);
      const a = D.choose(A, s, rng), b = D.choose(B, swapped, rng);
      assert.deepEqual(s, old);
      assert.ok(D.cards(s.A).includes(a)); assert.ok(D.cards(s.B).includes(b));
      const next = D.step(s, a, b);
      assert.deepEqual(D.swap(next), D.step(swapped, b, a));
      s = next;
    }
    assert.equal(s.t, 5);
  }
});

test('Dual Chain: exported Guardian policy satisfies full-history best-response security within 1e-10', () => {
  // Validate the supplied table, without solving for or regenerating any policy.
  // The adversary knows the policy and public history, but not the sampled card.
  function worstCase(s) {
    if (s.t === 5) return Math.sign(s.d);
    const a = D.cards(s.A), b = D.cards(s.B), p = D.policy('Safe-Select', s);
    return Math.min(...b.map(y => a.reduce((v, x, i) =>
      v + (p[i] === 0 ? 0 : p[i] * worstCase(D.step(s, x, y))), 0)));
  }
  const value = worstCase(D.initial());
  assert.ok(Math.abs(value) <= 1e-10, `Guardian worst-case utility: ${value}`);
});

test('Dual Chain: swapping adjacent distinct-axis cards flips subsequent state signs for fixed opposing cards', () => {
  for (let q = 0; q < 8; q++) for (const a1 of D.HAND) for (const a2 of D.HAND) {
    if (a1 % 4 === a2 % 4) continue;
    for (const b1 of D.HAND) for (const b2 of D.HAND) {
      if (b1 === b2) continue;
      const first = D.transition(D.transition(q, a1, b1), a2, b2);
      const reordered = D.transition(D.transition(q, a2, b1), a1, b2);
      assert.equal(first ^ 4, reordered);
    }
  }
});
