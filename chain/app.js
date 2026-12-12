/* UI only. CPU commitments and the supplied game/policy engine are unchanged. */
(() => {
  'use strict';
  const D = globalThis.Dual, L = globalThis.QPLocale;
  const $ = id => document.getElementById(id), N = D.NAMES;
  const GUIDES = ['Net', 'Safe', 'Second-best', 'Shift-axis', 'Read-safe', 'Read-strike'];
  const ADAPTIVE = ['Bayes-Plan', 'Switch-DP-Action', 'Safe-Select'];
  let storage;
  try { storage = window.localStorage; } catch {}
  let language = L.read(storage, location.search);
  const t = (key, values = {}) => globalThis.DualMessages[language][key].replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const axis = a => ['real', 'i', 'j', 'k'][a % 4];
  let s, opponent, phase, selected, cpuCard, localA, history, belief;
  const active = () => phase === 'chooseA' || phase === 'chooseB';
  const view = () => phase === 'chooseB' ? D.swap(s) : s;
  const local = () => opponent === 'local';
  const text = (id, value) => { $(id).textContent = value; };

  function translate() {
    document.documentElement.lang = language;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.querySelectorAll('[data-home]').forEach(el => { el.href = L.link('../', language); });
    document.querySelectorAll('[data-game]').forEach(el => { el.href = L.link(`../?game=${el.dataset.game}`, language); });
    document.querySelector('[aria-current="page"]').href = L.link('./', language);
    text('language', language === 'ja' ? 'English' : '日本語');
    $('language').setAttribute('aria-label', t('languageLabel'));
    if (!$('error').hidden) text('error', t('error'));
  }
  function fail(error) { $('error').hidden = false; text('error', t('error')); console.error(error); }
  const safe = fn => () => { try { fn(); } catch (error) { fail(error); } };
  function focusCard() { $('hand').querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); }
  function start() {
    opponent = $('opponent').value;
    s = D.initial(); history = []; belief = D.MODELS.map(() => 1 / 7);
    $('error').hidden = true; begin();
  }
  function begin() {
    phase = 'chooseA'; selected = null; localA = null;
    // This is the only commitment point; rendering/translating never selects a CPU card.
    cpuCard = local() ? null : D.choose(opponent, D.swap(s));
    render();
  }
  function select(a) {
    if (!active() || !D.cards(view().A).includes(a)) return;
    selected = a; render();
    $('hand').querySelector(`[data-card="${a}"]`)?.focus({ preventScroll: true });
  }
  function commit() {
    if (!active() || selected === null) return;
    if (phase === 'chooseA' && local()) {
      localA = selected; selected = null; phase = 'handoff'; render();
      $('handoff-btn').focus({ preventScroll: true }); return;
    }
    const a = local() ? localA : selected, b = local() ? selected : cpuCard, old = s;
    s = D.step(s, a, b);
    history.push({ round: s.t, a, b, old: old.q, q: s.q, r: D.PTS[s.q], sa: s.sa, sb: s.sb });
    if (ADAPTIVE.includes(opponent)) belief = D.updateBelief(belief, old, a, opponent === 'Switch-DP-Action' ? .25 : 0);
    phase = s.t === D.ROUNDS ? 'finished' : 'reveal';
    selected = null; cpuCard = null; localA = null;
    render(true); $('next').focus({ preventScroll: true });
  }
  function render(animate = false) {
    translate();
    const v = view(), isB = phase === 'chooseB', can = active(), done = phase === 'finished', last = history.at(-1);
    const aName = local() ? t('playerA') : t('you'), bName = local() ? t('playerB') : 'CPU';
    text('cpu-desc', t(`desc-${opponent}`)); text('a-name', aName); text('b-name', bName);
    text('sa', s.sa); text('sb', s.sb);
    text('a-left', t('left', { n: D.cards(s.A).length })); text('b-left', t('left', { n: D.cards(s.B).length }));
    text('q', N[s.q]); text('q-meaning', t(D.PTS[s.q] === 1 ? 'stateA' : D.PTS[s.q] === -1 ? 'stateB' : 'noScoreState'));
    text('round', t('round', { n: can || phase === 'handoff' ? s.t + 1 : s.t }));
    text('status-tag', t(done ? 'finished' : phase === 'reveal' ? 'reveal' : phase === 'handoff' ? 'handoff' : 'choosing'));
    $('rounddots').innerHTML = Array.from({ length: 5 }, (_, i) => `<span class="${i < s.t ? 'done' : i === s.t && !done ? 'active' : ''}"></span>`).join('');
    $('handoff').hidden = phase !== 'handoff'; $('play-area').hidden = phase === 'handoff'; $('analysis-area').hidden = phase === 'handoff';
    $('commit').hidden = !can; $('commit').disabled = selected === null;
    $('next').hidden = can || phase === 'handoff'; text('next', t(done ? 'again' : 'next'));
    text('opp-label', t(isB ? 'opponentA' : local() ? 'opponentB' : 'opponentHand'));
    $('opp-hand').innerHTML = D.cards(v.B).map(x => `<span class="mini axis-${axis(x)}">${N[x]}</span>`).join('');
    text('hand-label', t(isB ? 'handB' : local() ? 'handA' : 'hand'));
    const msg = $('message');
    msg.classList.toggle('turn-feedback', animate);
    msg.classList.toggle('result', !can && phase !== 'handoff');
    if (phase === 'handoff') msg.textContent = t('aCommitted');
    else if (can) msg.textContent = t(isB ? 'chooseB' : local() ? 'chooseA' : 'cpuReady');
    else {
      const who = last.r === 1 ? t('point', { name: aName }) : last.r === -1 ? t('point', { name: bName }) : t('noScore');
      const result = done ? (s.d === 0 ? t('draw') : t('winner', { name: s.d > 0 ? aName : bName })) : who;
      msg.innerHTML = `<b>${result}</b><br>A ${N[last.a]} / B ${N[last.b]}<span class="equation">${N[D.INV[last.b]]} × ${N[last.old]} × ${N[last.a]} = ${N[last.q]}</span>${done ? who : ''}`;
    }
    $('hand').innerHTML = '';
    for (const a of D.HAND) {
      const legal = D.cards(v.A).includes(a), btn = document.createElement('button');
      btn.type = 'button'; btn.dataset.card = a;
      btn.className = `play-card axis-${axis(a)}${legal ? '' : ' used'}${selected === a ? ' selected' : ''}`;
      btn.disabled = !can || !legal;
      btn.setAttribute('aria-pressed', String(selected === a));
      const status = t(!legal ? 'used' : selected === a ? 'selected' : 'unused');
      btn.setAttribute('aria-label', `${N[a]} · ${status}`);
      btn.innerHTML = `<span class="card-face"><span class="card-symbol">${N[a]}</span><small>${status}</small></span>`;
      btn.onclick = () => select(a); $('hand').append(btn);
    }
    renderAnalysis(); renderHistory();
  }
  function renderAnalysis() {
    // Erase pending-selection indicators as well as hiding the panels during handoff.
    if (phase === 'handoff') { $('matrix').innerHTML = ''; $('guide').innerHTML = ''; return; }
    const v = view(), can = active(), done = phase === 'finished';
    text('matrix-caption', done ? t('matrixDone') : phase === 'chooseB' ? t('matrixB', { q: N[v.q] }) : phase === 'reveal' ? t('matrixNext') : t('matrixCaption', { name: local() ? 'A' : t('you') }));
    if (done) { $('matrix').innerHTML = `<p class="empty">${t('fiveDone')}</p>`; $('guide').innerHTML = `<p class="empty">${t('guideDone')}</p>`; return; }
    const { a, b, q, r } = D.board(v), p = D.fixed(v), read = D.fixed(D.swap(v)).Net, show = $('show-state').checked;
    let h = `<table class="matrix" aria-label="${t('matrixLabel')}"><thead><tr><th scope="col">${t('selfOpponent')}</th>` + b.map((x, j) => `<th scope="col" class="${read[j] > 0 ? 'read' : ''}" title="${read[j] > 0 ? t('readCandidate') : ''}">${N[x]}</th>`).join('') + '<th scope="col">W−L</th></tr></thead><tbody>';
    for (let i = 0; i < a.length; i++) {
      const net = r[i].reduce((x, y) => x + y, 0), wins = r[i].filter(x => x === 1).length, losses = r[i].filter(x => x === -1).length;
      h += `<tr class="${selected === a[i] ? 'chosen' : ''}"><th scope="row">${N[a[i]]}</th>` + r[i].map((x, j) => `<td class="${x === 1 ? 'win' : x === -1 ? 'lose' : 'draw'}" title="${N[q[i][j]]}: ${t(x === 1 ? 'score' : x === -1 ? 'concede' : 'neutral')}">${x === 1 ? '○' : x === -1 ? '×' : '—'}${show ? `<small>${N[q[i][j]]}</small>` : ''}</td>`).join('') + `<td class="net">${net > 0 ? '+' : ''}${net}<small>${t('counts', { w: wins, l: losses })}</small></td></tr>`;
    }
    $('matrix').innerHTML = h + `</tbody></table><p class="muted">${t('readColumns')}</p>`;
    const enabled = $('guide-toggle').checked;
    $('guide-note').hidden = !enabled; text('guide-note', t(v.t === 0 ? 'opening' : 'guideNote'));
    $('guide').innerHTML = '';
    if (!enabled) { $('guide').innerHTML = `<p class="empty">${t('guideHidden')}</p>`; return; }
    for (const key of GUIDES) {
      const row = document.createElement('div'); row.className = 'guide-row';
      const name = t(`guide-${key}`), desc = t(v.t === 4 && ['Second-best', 'Shift-axis'].includes(key) ? 'finalGuide' : `hint-${key}`);
      row.innerHTML = `<strong>${name}</strong><p>${desc}</p><div class="guide-cards"></div>`;
      a.forEach((x, i) => {
        if (p[key][i] > 0) {
          const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = N[x]; btn.disabled = !can;
          btn.className = `axis-${axis(x)}`; btn.setAttribute('aria-label', `${name} ${N[x]}`);
          btn.onclick = () => select(x); row.lastElementChild.append(btn);
        }
      });
      $('guide').append(row);
    }
  }
  function renderHistory() {
    if (!history.length) $('history').innerHTML = `<p class="empty">${t('emptyHistory')}</p>`;
    else $('history').innerHTML = `<table class="history-table"><thead><tr><th>R</th><th>A</th><th>B</th><th>${t('before')}</th><th>${t('after')}</th><th>${t('score')}</th><th>${t('total')}</th></tr></thead><tbody>` + history.map(x => `<tr><td>${x.round}</td><td>${N[x.a]}</td><td>${N[x.b]}</td><td>${N[x.old]}</td><td>${N[x.q]}</td><td class="${x.r === 1 ? 'win' : x.r === -1 ? 'lose' : 'draw'}">${x.r === 1 ? 'A +1' : x.r === -1 ? 'B +1' : '—'}</td><td>${x.sa}:${x.sb}</td></tr>`).join('') + '</tbody></table>';
    const visible = ADAPTIVE.includes(opponent); $('belief-box').hidden = !visible;
    if (visible) $('belief').innerHTML = D.MODELS.map((m, i) => `<div class="belief-row"><span>${m === 'Random' ? (language === 'ja' ? 'ランダム' : 'Random') : t(`guide-${m}`)}</span><div class="bar"><i style="width:${belief[i] * 100}%"></i></div><span>${(belief[i] * 100).toFixed(1)}%</span></div>`).join('');
  }
  $('restart').onclick = safe(() => {
    if ((s.t > 0 || phase === 'handoff' || phase === 'chooseB') && phase !== 'finished' && !confirm(t('restartConfirm'))) return;
    start();
  });
  $('opponent').onchange = safe(() => {
    if ((s.t > 0 || phase === 'handoff' || phase === 'chooseB') && phase !== 'finished' && !confirm(t('opponentConfirm'))) { $('opponent').value = opponent; return; }
    start();
  });
  $('language').onclick = safe(() => { language = language === 'ja' ? 'en' : 'ja'; L.apply(storage, language); render(); });
  $('commit').onclick = safe(commit);
  $('next').onclick = safe(() => { phase === 'finished' ? start() : begin(); focusCard(); });
  $('handoff-btn').onclick = safe(() => { phase = 'chooseB'; render(); focusCard(); });
  $('show-state').onchange = renderAnalysis; $('guide-toggle').onchange = renderAnalysis;
  L.apply(storage, language);
  try { start(); } catch (error) { fail(error); }
})();
