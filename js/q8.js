// Signed integers encode 1, i, j, k as ±1, ±2, ±3, ±4.
export const ELEMENTS = Object.freeze([1, -1, 2, -2, 3, -3, 4, -4]);
export const CARDS = Object.freeze([2, -2, 3, -3, 4, -4]);
const TABLE = [[1, 2, 3, 4], [2, -1, 4, -3], [3, -4, -1, 2], [4, 3, -2, -1]];
export function multiply(a, b) {
  if (!ELEMENTS.includes(a) || !ELEMENTS.includes(b)) throw new RangeError('Invalid Q8 element');
  return Math.sign(a) * Math.sign(b) * TABLE[Math.abs(a) - 1][Math.abs(b) - 1];
}
export function inverse(a) {
  if (!ELEMENTS.includes(a)) throw new RangeError('Invalid Q8 element');
  return Math.abs(a) === 1 ? a : -a;
}
export function label(a) {
  if (!ELEMENTS.includes(a)) throw new RangeError('Invalid Q8 element');
  return `${a < 0 ? '−' : '+'}${['1', 'i', 'j', 'k'][Math.abs(a) - 1]}`;
}
