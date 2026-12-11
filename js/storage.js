const KEY = 'quaternion-playground.v1';
export function emptyStats() {
  return Object.fromEntries(['rps', 'deck', 'chain'].map(mode => [mode, { win: 0, loss: 0, draw: 0 }]));
}
export function loadStats(storage) {
  const stats = emptyStats();
  try {
    const saved = JSON.parse(storage.getItem(KEY));
    for (const mode of Object.keys(stats)) for (const key of Object.keys(stats[mode])) {
      const value = saved?.[mode]?.[key];
      if (Number.isSafeInteger(value) && value >= 0) stats[mode][key] = value;
    }
  } catch { /* Private browsing, denied storage, or corrupt JSON: continue in memory. */ }
  return stats;
}
export function saveStats(storage, stats) {
  try { storage.setItem(KEY, JSON.stringify(stats)); return true; } catch { return false; }
}
