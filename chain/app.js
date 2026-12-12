/* UI controller. CPU commits before any human card is selected. */
(()=>{'use strict';
const D=globalThis.Dual,$=id=>document.getElementById(id),N=D.NAMES;
const DESC={'Random':'6枚の中からランダムに選ぶ。ルールを覚えるのに最適。','Read-safe':'あなたが目先の得点を狙うと仮定し、失点を避ける。','Read-strike':'あなたが目先の得点を狙うと仮定し、得点を狙う。','Bayes-Plan':'公開された行動から学習し、6種類の戦略を切り替える。','Switch-DP-Action':'相手の戦略変更と将来の学習まで考慮し、カードを直接最適化。','Safe-Select':'ミニマックスの安全性を保つ範囲で相手に適応する。','local':'端末を交代しながら、互いのカードを見ずに選択する。'};
const GUIDE=[['Net','攻撃 / Attack','勝ち数 − 負け数を最大化'],['Safe','防御 / Defense','負け数を最小化。同点なら勝ち数が多い手'],['Second-best','温存 / Reserve','得点差が非負の次善手があれば使う'],['Shift-axis','状態操作 / Control','共有状態の軸を変える手を優先'],['Read-safe','読み防御 / Read','相手の攻撃候補に負けにくい手'],['Read-strike','読み攻撃 / Read','相手の攻撃候補に勝ちやすい手']];
let s,opponent,phase,selected,cpuCard,localA,history,belief;
const active=()=>phase==='chooseA'||phase==='chooseB';
const view=()=>phase==='chooseB'?D.swap(s):s;
const local=()=>opponent==='local';
function fail(e){$('error').hidden=false;$('error').textContent='エラー: '+e.message;console.error(e);}
function start(){opponent=$('opponent').value;s=D.initial();history=[];belief=D.MODELS.map(()=>1/7);$('error').hidden=true;begin();}
function begin(){phase='chooseA';selected=null;localA=null;cpuCard=local()?null:D.choose(opponent,D.swap(s));render();}
function select(a){if(!active()||!D.cards(view().A).includes(a))return;selected=a;render();$('hand').querySelector(`[data-card="${a}"]`)?.focus();}
function commit(){if(!active()||selected===null)return;if(phase==='chooseA'&&local()){localA=selected;selected=null;phase='handoff';render();return;}
 const a=local()?localA:selected,b=local()?selected:cpuCard;const old=s;
 s=D.step(s,a,b);history.push({round:s.t,a,b,old:old.q,q:s.q,r:D.PTS[s.q],sa:s.sa,sb:s.sb});
 if(['Bayes-Plan','Switch-DP-Action','Safe-Select'].includes(opponent))belief=D.updateBelief(belief,old,a,opponent==='Switch-DP-Action'?.25:0);
 phase=s.t===D.ROUNDS?'finished':'reveal';selected=null;cpuCard=null;localA=null;render();}
function text(id,v){$(id).textContent=v;}
function render(){const v=view(),isB=phase==='chooseB',can=active(),done=phase==='finished',last=history.at(-1);const aName=local()?'プレイヤーA':'あなた',bName=local()?'プレイヤーB':'CPU';
 text('cpu-desc',DESC[opponent]);text('a-name',aName);text('b-name',bName);text('sa',s.sa);text('sb',s.sb);text('a-left',`残り${D.cards(s.A).length}枚`);text('b-left',`残り${D.cards(s.B).length}枚`);text('q',N[s.q]);text('q-meaning',D.PTS[s.q]===1?'A側の得点状態':D.PTS[s.q]===-1?'B側の得点状態':'無得点の状態');
 text('round',`Round ${can||phase==='handoff'?s.t+1:s.t} / 5`);text('status-tag',done?'対戦終了':phase==='reveal'?'結果公開':phase==='handoff'?'端末交代':'カード選択');$('rounddots').innerHTML=Array.from({length:5},(_,i)=>`<span class="${i<s.t?'done':i===s.t&&!done?'active':''}"></span>`).join('');
 $('handoff').hidden=phase!=='handoff';$('play-area').hidden=phase==='handoff';$('analysis-area').hidden=phase==='handoff';$('commit').hidden=!can;$('commit').disabled=selected===null;$('next').hidden=can||phase==='handoff';text('next',done?'もう一度遊ぶ':'次のラウンド →');
 text('opp-label',isB?'Aの残り手札':local()?'Bの残り手札':'相手の残り手札');$('opp-hand').innerHTML=D.cards(v.B).map(x=>`<span class="mini">${N[x]}</span>`).join('');text('hand-label',isB?'Bの手札':local()?'Aの手札':'あなたの手札');
 const msg=$('message');msg.classList.toggle('result',!can&&phase!=='handoff');if(phase==='handoff')msg.textContent='Aの選択を確定しました。';else if(can)msg.textContent=isB?'Bのカードを選択してください。勝敗表はB視点です。':local()?'Aのカードを選択してください。':'CPUはカードを選択済み。あなたの手を選んでください。';else{const who=last.r===1?aName+'に1点':last.r===-1?bName+'に1点':'得点なし';const result=done?(s.d===0?'引き分け':s.d>0?aName+'の勝利！':bName+'の勝利！'):who;msg.innerHTML=`<b>${result}</b><br>A ${N[last.a]} / B ${N[last.b]}　·　${N[D.INV[last.b]]} × ${N[last.old]} × ${N[last.a]} = ${N[last.q]}${done?'　·　'+who:''}`;}
 $('hand').innerHTML='';for(const a of D.HAND){const legal=D.cards(v.A).includes(a),btn=document.createElement('button');btn.type='button';btn.dataset.card=a;btn.className=(legal?'':'used')+(selected===a?' selected':'')+(!can&&last?.a===a?' revealed':'');btn.disabled=!can||!legal;btn.setAttribute('aria-pressed',String(selected===a));btn.setAttribute('aria-label',N[a]+(legal?'':' 使用済み'));btn.innerHTML=`<strong>${N[a]}</strong><small>${legal?(selected===a?'選択中':'未使用'):'使用済み'}</small>`;btn.onclick=()=>select(a);$('hand').append(btn);}
 renderAnalysis();renderHistory();}
function renderAnalysis(){if(phase==='handoff')return;const v=view(),can=active(),done=phase==='finished';text('matrix-caption',done?'対戦終了。残り1枚は使用しません。':phase==='chooseB'?'行＝B、列＝A。B視点の共有状態 '+N[v.q]+' からの得点。':phase==='reveal'?'次ラウンドの勝敗関係（更新済み）':'行＝'+(local()?'A':'あなた')+'、列＝相手。今の共有状態からの結果。');
 if(done){$('matrix').innerHTML='<p class="empty">5ラウンド終了</p>';$('guide').innerHTML='<p class="empty">次の対戦で利用できます。</p>';return;}
 const {a,b,q,r}=D.board(v),p=D.fixed(v),read=D.fixed(D.swap(v)).Net,show=$('show-state').checked;
 let h='<table class="matrix" aria-label="現在の勝敗表"><thead><tr><th scope="col">自＼相</th>'+b.map((x,j)=>`<th scope="col" class="${read[j]>0?'read':''}" title="${read[j]>0?'相手の攻撃候補':''}">${N[x]}</th>`).join('')+'<th scope="col">W−L</th></tr></thead><tbody>';
 for(let i=0;i<a.length;i++){const net=r[i].reduce((x,y)=>x+y,0),wins=r[i].filter(x=>x===1).length,losses=r[i].filter(x=>x===-1).length;h+=`<tr class="${selected===a[i]?'chosen':''}"><th scope="row">${N[a[i]]}</th>`+r[i].map((x,j)=>`<td class="${x===1?'win':x===-1?'lose':'draw'}" title="${N[q[i][j]]}：${x===1?'得点':x===-1?'失点':'無得点'}">${x===1?'○':x===-1?'×':'—'}${show?`<small>${N[q[i][j]]}</small>`:''}</td>`).join('')+`<td class="net">${net>0?'+':''}${net}<small>${wins}勝${losses}敗</small></td></tr>`;} $('matrix').innerHTML=h+'</tbody></table><p class="muted">黄色の列：相手が目先の得点差を最大化する場合の候補</p>';
 const enabled=$('guide-toggle').checked;$('guide-note').hidden=!enabled;text('guide-note',v.t===0?'初手は全カードが2勝・2敗・2分。戦略の違いは第2ラウンド以降に現れます。':'候補はあくまで判断の補助。複数候補は同評価です。クリックで手札を選択できます。');$('guide').innerHTML='';if(!enabled){$('guide').innerHTML='<p class="empty">ガイドは非表示です。</p>';return;}
 for(const [key,name,desc] of GUIDE){const row=document.createElement('div');row.className='guide-row';row.innerHTML=`<div><strong>${name}</strong><p>${v.t===4&&['Second-best','Shift-axis'].includes(key)?'最終ラウンドは目先の得点差を優先':desc}</p></div><div class="guide-cards"></div>`;a.forEach((x,i)=>{if(p[key][i]>0){const btn=document.createElement('button');btn.type='button';btn.textContent=N[x];btn.disabled=!can;btn.setAttribute('aria-label',name+' '+N[x]);btn.onclick=()=>select(x);row.lastElementChild.append(btn);}});$('guide').append(row);}}
function renderHistory(){if(!history.length)$('history').innerHTML='<p class="empty">まだ公開されたカードはありません。</p>';else $('history').innerHTML='<table class="history-table"><thead><tr><th>R</th><th>A</th><th>B</th><th>前状態</th><th>新状態</th><th>得点</th><th>累計 A:B</th></tr></thead><tbody>'+history.map(x=>`<tr><td>${x.round}</td><td>${N[x.a]}</td><td>${N[x.b]}</td><td>${N[x.old]}</td><td>${N[x.q]}</td><td class="${x.r===1?'win':x.r===-1?'lose':'draw'}">${x.r===1?'A +1':x.r===-1?'B +1':'—'}</td><td>${x.sa}:${x.sb}</td></tr>`).join('')+'</tbody></table>';
 const visible=['Bayes-Plan','Switch-DP-Action','Safe-Select'].includes(opponent);$('belief-box').hidden=!visible;if(visible)$('belief').innerHTML=D.MODELS.map((m,i)=>`<div class="belief-row"><span>${m}</span><div class="bar"><i style="width:${belief[i]*100}%"></i></div><span>${(belief[i]*100).toFixed(1)}%</span></div>`).join('');}
 function safe(fn){return()=>{try{fn();}catch(e){fail(e);}};}
 $('restart').onclick=safe(()=>{if((s.t>0||phase==='handoff'||phase==='chooseB')&&phase!=='finished'&&!confirm('現在の対戦を終了して新しい対戦を始めますか？'))return;start();});
 $('opponent').onchange=safe(()=>{if((s.t>0||phase==='handoff'||phase==='chooseB')&&phase!=='finished'&&!confirm('対戦相手を変更して最初から始めますか？')){$('opponent').value=opponent;return;}start();});
 $('commit').onclick=safe(commit);$('next').onclick=safe(()=>phase==='finished'?start():begin());$('handoff-btn').onclick=safe(()=>{phase='chooseB';render();});$('show-state').onchange=renderAnalysis;$('guide-toggle').onchange=renderAnalysis;
 try{start();}catch(e){fail(e);}
})();
