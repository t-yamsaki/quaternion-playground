/* Dual Chain v0.2 — pure game engine and Phase 6A policies. */
(function(root){
'use strict';
const NAMES=['1','+i','+j','+k','−1','−i','−j','−k'];
const HAND=[1,2,3,5,6,7], INV=[0,5,6,7,4,1,2,3], PTS=[0,1,1,1,0,-1,-1,-1];
const BASE=[[0,1,2,3],[1,4,3,6],[2,7,4,1],[3,2,5,4]];
const MODELS=['Random','Net','Safe','Second-best','Shift-axis','Read-safe','Read-strike'];
const ROUNDS=5;
const mul=(a,b)=>BASE[a%4][b%4]^(a&4)^(b&4);
const transition=(q,a,b)=>mul(mul(INV[b],q),a);
const cards=m=>HAND.filter((_,i)=>m&(1<<i));
const initial=()=>({q:0,A:63,B:63,d:0,sa:0,sb:0,t:0,hA:0,hB:0});
const swap=s=>({q:INV[s.q],A:s.B,B:s.A,d:s.d===0?0:-s.d,sa:s.sb,sb:s.sa,t:s.t,hA:s.hB,hB:s.hA});
function step(s,a,b){
 const aa=cards(s.A),bb=cards(s.B),i=aa.indexOf(a),j=bb.indexOf(b),n=aa.length;
 if(s.t>=ROUNDS||i<0||j<0)throw Error('Illegal move');
 const q=transition(s.q,a,b),r=PTS[q];
 return {q,A:s.A^(1<<HAND.indexOf(a)),B:s.B^(1<<HAND.indexOf(b)),d:s.d+r,sa:s.sa+(r===1?1:0),sb:s.sb+(r===-1?1:0),t:s.t+1,hA:s.hA*n*n+i*n+j,hB:s.hB*n*n+j*n+i};
}
const sum=a=>a.reduce((x,y)=>x+y,0);
function lex(...keys){let ids=keys[0].map((_,i)=>i);for(const k of keys){const best=Math.max(...ids.map(i=>k[i]));ids=ids.filter(i=>Math.abs(k[i]-best)<=1e-10);}return keys[0].map((_,i)=>ids.includes(i)?1/ids.length:0);}
function board(s){const a=cards(s.A),b=cards(s.B);const q=a.map(x=>b.map(y=>transition(s.q,x,y)));const r=q.map(row=>row.map(x=>PTS[x]));return {a,b,q,r};}
function fixed(s){
 const {a,b,q,r}=board(s),n=a.length,win=r.map(row=>row.filter(v=>v===1).length),loss=r.map(row=>row.filter(v=>v===-1).length),net=win.map((w,i)=>w-loss[i]);
 const best=Math.max(...net),viable=net.map(v=>v<best&&v>=0),second=viable.some(Boolean)?net.map((v,i)=>viable[i]?v:-99):net;
 const hold=q.map(row=>row.filter(v=>v%4===s.q%4).length),end=s.t===ROUNDS-1;
 const oppnet=b.map((_,j)=>-sum(r.map(row=>row[j]))),opp=lex(oppnet);
 const ew=r.map(row=>sum(row.map((v,j)=>v===1?opp[j]:0))),el=r.map(row=>sum(row.map((v,j)=>v===-1?opp[j]:0)));
 return {'Random':a.map(()=>1/n),'Net':lex(net),'Safe':lex(loss.map(v=>-v),win),'Second-best':lex(end?net:second),'Shift-axis':end?lex(net):lex(hold.map(v=>-v),net),'Read-safe':lex(el.map(v=>-v),ew),'Read-strike':lex(ew,el.map(v=>-v))};
}
function updateBelief(prior,s,observed,hazard=0){
 const p=fixed(s),idx=cards(s.A).indexOf(observed),n=cards(s.A).length;
 if(idx<0)throw Error('Illegal observation');
 const post=MODELS.map((m,i)=>prior[i]*(.9*p[m][idx]+.1/n)),z=sum(post);
 return post.map(x=>(1-hazard)*x/z+hazard/MODELS.length);
}
const decoded=new Map();
function policy(name,s){
 if(MODELS.includes(name))return fixed(s)[name];
 const key=name+':'+s.t;let layer=decoded.get(key);
 if(!layer){const raw=root.DUAL_POLICIES?.[name]?.[s.t];if(!raw)throw Error('Policy data unavailable: '+name);const bytes=Uint8Array.from(atob(raw.indices),c=>c.charCodeAt(0));layer={...raw,bytes};decoded.set(key,layer);}
 if(s.hA<0||s.hA>=layer.count)throw Error('Invalid history index');
 const i=s.hA*layer.width,k=layer.bytes[i]+(layer.width===2?256*layer.bytes[i+1]:0);
 return layer.rows[k].slice();
}
function sample(p,rng=Math.random){let x=rng();for(let i=0;i<p.length;i++){x-=p[i];if(x<0)return i;}return p.findLastIndex(v=>v>0);}
function choose(name,s,rng=Math.random){return cards(s.A)[sample(policy(name,s),rng)];}
root.Dual={NAMES,HAND,INV,PTS,MODELS,ROUNDS,mul,transition,cards,initial,swap,step,board,fixed,policy,choose,updateBelief,sample};
if(typeof module!=='undefined')module.exports=root.Dual;
})(globalThis);
