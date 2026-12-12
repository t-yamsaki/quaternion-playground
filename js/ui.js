import { CARDS, label } from './q8.js';
import { FULL_HAND, duel, createDeck, playDeck, createChain, playChain } from './rules.js';
import { randomCard, chooseDeck, chooseChain } from './strategies.js';
import { emptyStats, loadStats, saveStats } from './storage.js';
import { messages } from './i18n.js?v=0.2.0-ui2';
import './locale.js?v=0.2.0-ui2';
const L = globalThis.QPLocale;

let storage;
try { storage = window.localStorage; } catch { /* Memory-only mode. */ }
let stats = loadStats(storage), saveOK = Boolean(storage);
let lang = L.read(storage, location.search);
let mode = new URLSearchParams(location.search).get('game') === 'deck' ? 'deck' : 'rps';
let strategy = 'random', first = 0, selectedCard = null;
let activeStrategy = strategy, state, pendingCPU, timer, generation = 0, last = null;
const app = document.querySelector('#app');
const t = key => messages[lang][key];
const outcomeKey = result => result === 1 ? 'win' : result === -1 ? 'loss' : 'draw';
const symbol = result => result === 1 ? '○' : result === -1 ? '×' : '＝';
const title = () => `Quaternion ${mode === 'rps' ? 'RPS' : mode === 'deck' ? 'Deck' : 'Chain'}`;
function record(result) {
  stats[mode][outcomeKey(result)]++;
  saveOK = saveStats(storage, stats);
}
function commitCPU() {
  pendingCPU = mode === 'rps' ? randomCard(FULL_HAND) : chooseDeck(state.hands[1], state.hands[0], activeStrategy);
}
function reset() {
  clearTimeout(timer);
  generation++;
  activeStrategy = strategy;
  last = null;
  selectedCard = null;
  state = mode === 'chain' ? createChain(first) : createDeck();
  if (mode !== 'chain') commitCPU();
  render();
  scheduleCPU();
}
function scheduleCPU() {
  if (mode !== 'chain' || state.over || state.turn !== 1) return;
  const token = generation;
  timer = setTimeout(() => {
    if (token !== generation) return;
    state = playChain(state, chooseChain(state, activeStrategy));
    last = state.history.at(-1);
    if (state.over) record(state.result);
    render(true);
  }, 450);
}
function play(card) {
  if (state.over || (mode === 'chain' && state.turn !== 0)) return;
  if (mode === 'chain') {
    state = playChain(state, card);
    last = state.history.at(-1);
    if (state.over) record(state.result);
  } else if (mode === 'deck') {
    state = playDeck(state, card, pendingCPU);
    last = state.history.at(-1);
    if (state.over) record(state.result); else commitCPU();
  } else {
    last = { a: card, b: pendingCPU, ...duel(card, pendingCPU) };
    state.history.push(last);
    // Bound the on-screen session history without changing saved round totals.
    if (state.history.length > 100) state.history.shift();
    state.scores[0] += Number(last.result === 1);
    state.scores[1] += Number(last.result === -1);
    record(last.result);
    commitCPU();
  }
  selectedCard = null;
  render(true);
  scheduleCPU();
}
function hand(mask, interactive) {
  return CARDS.map((card, index) => {
    const used = !(mask & (1 << index));
    const disabled = used || state.over || (mode === 'chain' && state.turn !== 0);
    const picked = last && (mode === 'chain' ? last.actor === 0 && last.card === card : last.a === card);
    return interactive ? `<button type="button" class="card play-card axis-${['', '', 'i', 'j', 'k'][Math.abs(card)]} unit-${Math.abs(card)} ${selectedCard === card ? 'selected' : ''} ${used ? 'used' : ''} ${picked ? 'is-picked' : ''}" data-card="${card}" ${mode === 'deck' ? `aria-pressed="${selectedCard === card}"` : ''} ${disabled ? 'disabled' : ''} aria-label="${label(card)}${used ? ` (${t('used')})` : ''}"><span class="card-face"><span class="card-symbol">${label(card)}</span>${used ? `<small>${t('used')}</small>` : mode === 'deck' ? `<small>${t(selectedCard === card ? 'selected' : 'unused')}</small>` : ''}</span></button>`
      : `<span class="mini-card unit-${Math.abs(card)} ${used ? 'used' : ''}" aria-label="${label(card)}${used ? ` (${t('used')})` : ''}">${label(card)}${used ? '<span aria-hidden="true"> ×</span>' : ''}</span>`;
  }).join('');
}
function arena() {
  const chain = mode === 'chain';
  const equation = !last
    ? (chain ? '<span>q</span><span>=</span><strong>+1</strong>' : '<span class="preview-card">?</span><span>×</span><span class="preview-card">?</span><span>=</span><strong>?</strong>')
    : chain
      ? `<span class="chain-before">${label(last.before)}</span><span>×</span><span class="preview-card chain-card unit-${Math.abs(last.card)}">${label(last.card)}</span><span>=</span><strong class="result-value chain-after">${label(last.q)}</strong>`
      : `<span class="preview-card unit-${Math.abs(last.a)}">${label(last.a)}<small>${t('you')}</small></span><span>×</span><span class="preview-card unit-${Math.abs(last.b)}">${label(last.b)}<small>${t('cpu')}</small></span><span>=</span><strong class="result-value">${label(last.product)}</strong>`;
  const result = chain ? state.result : last?.result;
  const heading = !last ? '&nbsp;' : chain && !state.over ? `${t('state')}: ${label(state.q)}` : t(outcomeKey(result));
  const reason = !last ? (chain ? t('choose') : t('pending'))
    : chain ? (last.q === 1 ? t('chainWin') : last.q === -1 ? t('chainLoss') : state.over ? t('exhausted') : t('chainContinue'))
    : t(`${outcomeKey(result)}Reason`);
  return `<div class="actor" ${chain && last ? '' : 'aria-hidden="true"'}>${chain && last ? (last.actor === 0 ? t('you') : t('cpu')) : '&nbsp;'}</div>
    <div class="equation">${equation}</div>
    <h3 class="result-heading ${last && result !== null ? outcomeKey(result) : ''}" ${last ? '' : 'aria-hidden="true"'}>${heading}</h3>
    <p>${reason}</p>`;
}
function matrix() {
  return `<h3>${t('matrix')}</h3><p class="muted small">${t('matrixHint')}</p><div class="table-scroll"><table class="matrix"><caption>${t('legend')}</caption><thead><tr><th scope="col">×</th>${CARDS.map(c => `<th scope="col">${label(c)}</th>`).join('')}</tr></thead><tbody>${CARDS.map(a => `<tr><th scope="row">${label(a)}</th>${CARDS.map(b => { const d = duel(a, b); return `<td class="${outcomeKey(d.result)} ${last?.a === a && last?.b === b ? 'current' : ''}" aria-label="${label(a)} × ${label(b)} = ${label(d.product)}, ${t(outcomeKey(d.result))}">${label(d.product)}<small>${symbol(d.result)}</small></td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function history() {
  return [...state.history].reverse().map((item, index) => `<li><span class="muted">#${state.history.length - index}</span>${mode === 'chain'
    ? `<span class="math">${label(item.before)} × ${label(item.card)} = ${label(item.q)}</span><span>${item.actor === 0 ? t('you') : t('cpu')}</span>`
    : `<span class="math">${label(item.a)} × ${label(item.b)} = ${label(item.product)}</span><span class="${outcomeKey(item.result)}">${t(outcomeKey(item.result))}</span>`}</li>`).join('');
}
function render(animate = false) {
  // Re-rendering text must not restart turn effects or close the multiplication guide.
  const sections = Object.fromEntries([...app.querySelectorAll('details[data-section]')].map(el => [el.dataset.section, el.open]));
  const openSection = name => sections[name] ? 'open' : '';
  const focusedId = app.contains(document.activeElement) ? document.activeElement.id : '';
  const focusedCard = app.contains(document.activeElement) ? document.activeElement.dataset.card : undefined;
  const result = mode === 'chain' ? state.result : last?.result;
  const tone = last && result !== null ? outcomeKey(result) : 'neutral';
  document.documentElement.lang = lang;
  document.querySelector('#language').textContent = lang === 'ja' ? 'English' : '日本語';
  document.querySelector('#language').setAttribute('aria-label', lang === 'ja' ? '表示言語を英語に切り替え' : 'Switch display language to Japanese');
  app.innerHTML = `<nav class="games game-nav" aria-label="${lang === 'ja' ? 'ゲームを選択' : 'Choose a game'}">${['rps', 'deck'].map((game, index) => `<button type="button" data-mode="${game}" aria-pressed="${mode === game}"><span>0${index + 1}</span> Quaternion ${['RPS', 'Deck'][index]}</button>`).join('')}<a href="${L.link('./chain/', lang)}"><span>03</span> Quaternion Chain <small>— Dual Chain</small></a></nav>
    <div class="layout"><section class="game-panel ${animate ? 'turn-motion' : ''} ${mode === 'chain' ? 'chain-mode' : ''}" aria-labelledby="game-title">
      <div class="game-heading"><h1 id="game-title">${title()}</h1><p id="status" role="status">${state.over ? t('finished') : mode === 'deck' && selectedCard !== null ? t('confirmHint').replace('{card}', label(selectedCard)) : mode === 'chain' && state.turn === 1 ? t('thinking') : t('choose')}</p></div>
      ${mode !== 'rps' ? `<div class="settings"><label>${t('strategy')}<select id="strategy"><option value="random" ${strategy === 'random' ? 'selected' : ''}>${t('random')}</option><option value="lookahead" ${strategy === 'lookahead' ? 'selected' : ''}>${t('lookahead')}</option></select></label>${mode === 'chain' ? `<label>${t('first')}<select id="first"><option value="0" ${first === 0 ? 'selected' : ''}>${t('firstYou')}</option><option value="1" ${first === 1 ? 'selected' : ''}>${t('firstCPU')}</option></select></label>` : ''}</div><p class="small muted">${t('settings')}</p>` : ''}
      ${mode !== 'chain' ? `<div class="scoreboard"><div class="score"><span>${t('you')}</span><strong>${state.scores[0]}</strong><small>${mode === 'deck' ? `${t('remaining')}: ${CARDS.filter((_,i) => state.hands[0] & (1 << i)).length}` : t('score')}</small></div><div class="state"><span>${t('round')}</span><strong>${mode === 'deck' ? `${Math.min(6, state.history.length + 1)} / 6` : state.history.length + 1}</strong><small>${t(mode === 'deck' ? 'confirmPlay' : 'instantPlay')}</small></div><div class="score"><span>${t('cpu')}</span><strong>${state.scores[1]}</strong><small>${mode === 'deck' ? `${t('remaining')}: ${CARDS.filter((_,i) => state.hands[1] & (1 << i)).length}` : t('score')}</small></div></div>` : ''}
      <div class="arena tone-${tone}" aria-live="polite" aria-atomic="true">${arena()}</div>
      ${mode !== 'rps' ? `<div class="cpu-hand"><span class="small muted">${t('cpuHand')}</span><div>${hand(state.hands[1], false)}</div></div>` : ''}
      <h3 class="hand-title">${t('hand')}${mode === 'deck' ? ` <span class="muted small">· ${t('round')} ${Math.min(6, state.history.length + 1)} / 6</span>` : ''}</h3>
      <div class="hand">${hand(mode === 'rps' ? FULL_HAND : state.hands[0], true)}</div>
      ${mode === 'deck' ? `<div class="confirm-row"><button type="button" id="deck-confirm" class="primary" ${selectedCard === null || state.over ? 'disabled' : ''}>${t('confirm')}</button></div>` : ''}
      <div class="game-actions"><button type="button" id="reset">${t('again')}</button></div>
      ${state.over ? `<div class="final-result ${outcomeKey(state.result)}" role="status"><strong>${t('finished')} · ${t(outcomeKey(state.result))}</strong>${mode === 'deck' ? `<p>${t('deckEnd')}</p>` : ''}</div>` : ''}
    </section><aside class="guide">
      ${mode === 'chain' ? `<section class="experiment"><h3>${t('experimental')}</h3><p>${t('fairness')}</p></section>` : matrix()}
      <details data-section="rules" ${openSection('rules')}><summary>${t('how')}</summary><ol>${t(`${mode}Rules`).map(rule => `<li>${rule}</li>`).join('')}</ol>${mode !== 'rps' ? `<p class="small muted">${t(`${mode}CPU`)}</p>` : ''}</details>
      <details data-section="math" ${openSection('math')}><summary>${t('math')}</summary><p>${t('mathText')}</p><div class="math example">i × j = k<br>j × i = −k</div></details>
    </aside></div>
    <details class="history history-panel" data-section="history" ${openSection('history')}><summary>${t(mode === 'chain' ? 'transition' : 'history')} · ${state.history.length}</summary>${state.history.length ? `<ol>${history()}</ol>` : `<p class="muted">${t('empty')}</p>`}</details>
    <section class="statistics"><div><h2>${t('total')}</h2><p class="small muted" role="status">${t(saveOK ? 'saved' : 'unavailable')}</p></div><div class="stat-values">${['win', 'loss', 'draw'].map(key => `<span><strong>${stats[mode][key]}</strong>${t(key)}</span>`).join('')}</div><button type="button" id="clear">${t('clear')}</button></section>`;
  if (focusedCard !== undefined) {
    const next = app.querySelector(`[data-card="${focusedCard}"]:not(:disabled)`) || app.querySelector('[data-card]:not(:disabled)') || app.querySelector('#reset');
    next.focus({ preventScroll: true });
  } else if (focusedId) {
    document.getElementById(focusedId)?.focus({ preventScroll: true });
  }
  app.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => { mode = button.dataset.mode; reset(); }));
  app.querySelectorAll('[data-card]').forEach(button => button.addEventListener('click', () => { const card = Number(button.dataset.card); if (mode === 'deck') { selectedCard = card; render(); } else play(card); const next = app.querySelector(`[data-card="${card}"]:not(:disabled)`) || app.querySelector('[data-card]:not(:disabled)') || app.querySelector('#reset'); next.focus({ preventScroll: true }); }));
  app.querySelector('#deck-confirm')?.addEventListener('click', () => { if (selectedCard !== null && !state.over) { play(selectedCard); (app.querySelector('[data-card]:not(:disabled)') || app.querySelector('#reset')).focus({ preventScroll: true }); } });
  app.querySelector('#reset').addEventListener('click', reset);
  app.querySelector('#strategy')?.addEventListener('change', event => { strategy = event.target.value; });
  app.querySelector('#first')?.addEventListener('change', event => { first = Number(event.target.value); });
  app.querySelector('#clear').addEventListener('click', () => { stats = emptyStats(); saveOK = saveStats(storage, stats); render(); });
}
document.querySelector('#language').addEventListener('click', () => { lang = lang === 'ja' ? 'en' : 'ja'; L.apply(storage, lang); render(); });
L.apply(storage, lang);
reset();
