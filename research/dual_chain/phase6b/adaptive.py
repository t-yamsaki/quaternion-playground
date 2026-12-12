import numpy as np, json, csv
from pathlib import Path
from functools import lru_cache
from scipy.optimize import linprog
from explore import extra
from verify6a import eval_pair, lex
from phase5_reference import build
OUT=Path(__file__).parent; T=5
MODELS=['Random','Net','Safe','Second-best','Shift-axis','Read-safe','Read-strike']; MODES=MODELS[1:]
S,N,R,W,Q=build(T); P=extra(S,N,R,W,Q,T)
# Complete public histories, ordered by joint actions; swap maps to opponent perspective.
HS=[np.array([0])]; HW=[np.array([0])]
for t in range(T):
 n=6-t; HS.append(N[t][HS[t]].ravel()); HW.append((HW[t][:,None,None]*n*n+np.arange(n)[None,None,:]*n+np.arange(n)[None,:,None]).ravel())
 assert np.array_equal(HS[-1][HW[-1]],W[t+1][HS[-1]])
 assert np.array_equal(HW[-1][HW[-1]],np.arange(len(HW[-1])))
terminal=np.sign([s[3] for s in S[T]]).astype(float)
@lru_cache(None)
def lp(n,vals):
 m=np.array(vals).reshape(n,n)
 if np.ptp(m)<1e-12:return np.full(n,1/n),m[0,0]
 z=linprog(np.r_[np.zeros(n),-1],A_ub=np.c_[-m.T,np.ones(n)],b_ub=np.zeros(n),A_eq=[np.r_[np.ones(n),0]],b_eq=[1],bounds=[(0,1)]*n+[(None,None)],method='highs'); assert z.success
 p=np.maximum(z.x[:n],0);return p/p.sum(),z.x[-1]
v=terminal; eq=[None]*T; EV=[None]*T+[terminal]
for t in reversed(range(T)):
 n=6-t; z=[lp(n,tuple(np.round(m.ravel(),12))) for m in v[N[t]]]; eq[t]=np.array([p for p,_ in z]); v=np.array([x for _,x in z]); assert np.max(abs(v+v[W[t]]))<1e-8
 EV[t]=v
P['Equilibrium']=eq
# Fixed-mode continuation value versus each assumed model, including assumed 10% lapse.
EPS=.10
PM={m:[(1-EPS)*p+EPS/(6-t) for t,p in enumerate(P[m])] for m in MODELS}
V=[np.zeros((len(S[t]),len(MODES),len(MODELS))) for t in range(T)]
for i,a in enumerate(MODES):
 for j,b in enumerate(MODELS):
  v=terminal
  for t in reversed(range(T)):
   v=np.einsum('sij,si,sj->s',v[N[t]],P[a][t],PM[b][t][W[t]]);V[t][:,i,j]=v
# Posterior before current simultaneous action. Hazard transitions after observation.
def beliefs(hazard=0,update=True):
 B=[np.full((1,len(MODELS)),1/len(MODELS))]
 for t in range(T-1):
  n=6-t; s=HS[t]; likelihood=np.stack([PM[m][t][W[t][s]] for m in MODELS],axis=-1)
  x=B[-1][:,None,:]*likelihood; x/=x.sum(axis=-1,keepdims=True); x=(1-hazard)*x+hazard/len(MODELS)
  if not update:x[:]=1/len(MODELS)
  B.append(np.repeat(x[:,None,:,:],n,axis=1).reshape(-1,len(MODELS)))
 return B
B0=beliefs(update=False); B=beliefs(); BH=beliefs(.25)
def adapt(B,objective='plan',unrestricted=False):
 pol=[]; chosen=[]
 for t in range(T):
  s=HS[t]; opp=np.stack([PM[m][t][W[t][s]] for m in MODELS],axis=1); pred=np.einsum('hm,hmj->hj',B[t],opp)
  modes=np.stack([P[m][t][s] for m in MODES],axis=1)
  if objective=='plan':score=np.einsum('hkm,hm->hk',V[t][s],B[t])
  else:
   vals=np.einsum('hij,hj->hi',R[t][s],pred)
   if unrestricted:pol.append(lex(vals));continue
   score=np.einsum('hki,hi->hk',modes,vals)
  z=lex(score); chosen.append(z); pol.append(np.einsum('hk,hki->hi',z,modes))
 return pol,chosen
HP={k:[p[t][HS[t]] for t in range(T)] for k,p in P.items()}
HP['ModeMix']=[np.mean([HP[m][t] for m in MODES],axis=0) for t in range(T)]
CHO={}
for name,b,objective,unrestricted in [('Prior-Now',B0,'now',False),('Bayes-Now',B,'now',False),('Prior-Plan',B0,'plan',False),('Bayes-Plan',B,'plan',False),('Switch-Plan',BH,'plan',False),('Bayes-Action',B,'now',True)]:
 HP[name],CHO[name]=adapt(b,objective,unrestricted)
for e in [.25,.5]:HP[f'Guarded-{int(e*100)}']=[(1-e)*a+e*b for a,b in zip(HP['Bayes-Plan'],HP['Equilibrium'])]
HP['Mix-Net-Reserve']=[.5*(a+b) for a,b in zip(HP['Net'],HP['Second-best'])]
for name,a,b in [('Switch-N-R','Net','Second-best'),('Switch-R-N','Second-best','Net'),('Switch-Read-Control','Read-safe','Shift-axis'),('Switch-Control-Read','Shift-axis','Read-safe')]:HP[name]=[HP[a if t<2 else b][t] for t in range(T)]
for m in ['Net','Second-best','Read-safe','Shift-axis']:HP['Noise20-'+m]=[.8*p+.2/(6-t) for t,p in enumerate(HP[m])]
HP['First-Net']=[np.eye(6-t)[p.argmax(axis=1)] for t,p in enumerate(HP['Net'])]
for k,p in HP.items():
 for t,x in enumerate(p):assert x.shape==(len(HS[t]),6-t) and np.max(abs(x.sum(axis=1)-1))<1e-9 and x.min()>=-1e-12
# Exact forward probability propagation on histories, no simulation.
def pair(a,b,details=False):
 w=np.ones(1); stats=[]
 for t in range(T):
  if details:
   posterior=B[t]; truth=MODELS.index(b) if b in MODELS else None
   stats.append(dict(round=t+1,entropy=float(w@(-np.sum(posterior*np.log(posterior),axis=1))),true_prob=float(w@posterior[:,truth]) if truth is not None else None,top_accuracy=float(w@((posterior[:,truth]>=posterior.max(axis=1)-1e-10)/np.isclose(posterior,posterior.max(axis=1,keepdims=True),atol=1e-10,rtol=0).sum(axis=1))) if truth is not None else None,mode=(w@CHO[a][t]).tolist() if a in CHO and CHO[a] else None))
  w=(w[:,None,None]*HP[a][t][:,:,None]*HP[b][t][HW[t]][:,None,:]).ravel()
 assert abs(w.sum()-1)<1e-9
 d=np.array([s[3] for s in S[T]])[HS[T]]; res=np.array([w@(d>0),w@(d==0),w@(d<0),w@d]);return (res,stats) if details else res
# Exact best response to arbitrary history-dependent policy.
def exploit(b):
 v=terminal[HS[T]]
 for t in reversed(range(T)):
  n=6-t; v=np.einsum('hij,hj->hi',v.reshape(-1,n,n),HP[b][t][HW[t]]).max(axis=1)
 return float(v[0])
# Additional follow-up: true Bayes backward induction, and security-constrained mode choice.
def bayes_dp(belief,restricted=True):
 v=terminal[HS[T]]; pol=[None]*T; choice=[None]*T
 for t in reversed(range(T)):
  n=6-t; s=HS[t]; opp=np.stack([PM[m][t][W[t][s]] for m in MODELS],axis=1); pred=np.einsum('hm,hmj->hj',belief[t],opp)
  vals=np.einsum('hij,hj->hi',v.reshape(-1,n,n),pred)
  if restricted:
   modes=np.stack([P[m][t][s] for m in MODES],axis=1); score=np.einsum('hki,hi->hk',modes,vals); z=lex(score); choice[t]=z; pol[t]=np.einsum('hk,hki->hi',z,modes)
  else:pol[t]=lex(vals)
  v=np.einsum('hi,hi->h',pol[t],vals)
 return pol,choice,float(v[0])
for name,bel,restricted in [('Prior-DP',B0,True),('Bayes-DP',B,True),('Prior-DP-Action',B0,False),('Bayes-DP-Action',B,False),('Switch-DP',BH,True),('Switch-DP-Action',BH,False),('FastSwitch-DP-Action',beliefs(.5),False)]:
 HP[name],CHO[name],val=bayes_dp(bel,restricted); print('assumed model value',name,val,flush=True)
# Choose a mode only if it preserves the local minimax continuation guarantee.
# Equilibrium always remains a feasible fallback; choose based on Bayes expected future utility.
def safe_select():
 v=terminal[HS[T]]; pol=[None]*T; frac=[]
 for t in reversed(range(T)):
  n=6-t;s=HS[t];opp=np.stack([PM[m][t][W[t][s]] for m in MODELS],axis=1);pred=np.einsum('hm,hmj->hj',B[t],opp)
  vals=np.einsum('hij,hj->hi',v.reshape(-1,n,n),pred)
  modes=np.stack([P[m][t][s] for m in MODES+['Equilibrium']],axis=1)
  security=np.einsum('hki,hij->hkj',modes,EV[t+1][N[t][s]]).min(axis=2)
  feasible=security>=EV[t][s,None]-1e-10;assert feasible[:,-1].all()
  score=np.where(feasible,np.einsum('hki,hi->hk',modes,vals),-99);z=lex(score);pol[t]=np.einsum('hk,hki->hi',z,modes);v=np.einsum('hi,hi->h',pol[t],vals)
  frac.append(float(feasible[:,:-1].any(axis=1).mean()))
 print('safe-select assumed value',v[0], 'feasible fraction by round',frac[::-1],flush=True)
 return pol
HP['Safe-Select']=safe_select()
# Private match-level coin: convert mixture of two policies to equivalent behavioral policy.
def match_mix(a,b,weight):
 x=np.array([1-weight]); y=np.array([weight]); pol=[]
 for t in range(T):
  n=6-t; pa=HP[a][t];pb=HP[b][t]; den=x+y
  pol.append(np.divide(x[:,None]*pa+y[:,None]*pb,den[:,None],out=np.full_like(pa,1/n),where=den[:,None]>0))
  x=np.repeat((x[:,None]*pa)[:,:,None],n,axis=2).ravel();y=np.repeat((y[:,None]*pb)[:,:,None],n,axis=2).ravel()
 return pol
for w in [.5,.8]:HP[f'MatchGuard-{int(w*100)}']=match_mix('Bayes-Plan','Equilibrium',w)

if __name__=='__main__':
 groups={'known':MODELS,'heldout':['Strike','Guard','Score-switch','Read-2','Aim-axis','Next-control','Mix-Net-Reserve','First-Net'],'switch':['Switch-N-R','Switch-R-N','Switch-Read-Control','Switch-Control-Read'],'noise':['Noise20-Net','Noise20-Second-best','Noise20-Read-safe','Noise20-Shift-axis'],'equilibrium':['Equilibrium']}
 candidates=['Random',*MODES,'ModeMix','Prior-Now','Bayes-Now','Prior-Plan','Bayes-Plan','Switch-Plan','Bayes-Action','Guarded-25','Guarded-50','Equilibrium','Prior-DP','Bayes-DP','Prior-DP-Action','Bayes-DP-Action','Switch-DP','Switch-DP-Action','FastSwitch-DP-Action','Safe-Select','MatchGuard-50','MatchGuard-80']
 opponents=list(dict.fromkeys(sum(groups.values(),[])+candidates)); results={}; details={}
 for a in candidates:
  results[a]={}
  for b in opponents:
   if a=='Bayes-Plan' and b in MODELS:r,st=pair(a,b,True);details[b]=st
   else:r=pair(a,b)
   results[a][b]=r.tolist()
  print(a, {g:round(100*np.mean([results[a][b][0]-results[a][b][2] for b in bs]),2) for g,bs in groups.items()},flush=True)
 for a,b in [('Net','Second-best'),('Read-safe','Net'),('Safe','Shift-axis'),('Read-strike','Safe')]:assert np.max(abs(np.array(results[a][b])-eval_pair(S,N,W,P,a,b,T)))<1e-10
 for a,b in [('Bayes-Plan','Switch-N-R'),('Bayes-Plan','Bayes-Now'),('Guarded-25','Read-safe'),('Equilibrium','Bayes-Plan')]:assert np.max(abs(pair(b,a)-np.array(results[a][b])[[2,1,0,3]]*[1,1,1,-1]))<1e-10
 br={a:exploit(a) for a in candidates};assert br['Equilibrium']<1e-8 and br['Safe-Select']<1e-8
 for a,w in [('MatchGuard-50',.5),('MatchGuard-80',.8)]:
  assert br[a]<=(1-w)*br['Bayes-Plan']+1e-8
  for b in groups['known']+groups['heldout']:assert np.max(abs(np.array(results[a][b])-((1-w)*np.array(results['Bayes-Plan'][b])+w*np.array(results['Equilibrium'][b]))))<1e-9
 oracle={b:exploit(b) for b in opponents}; print('exploit',br,flush=True)
 # Validate Bayesian DP against actual stationary model with assumed noise.
 for m in MODELS:HP['Matched10-'+m]=[p[HS[t]] for t,p in enumerate(PM[m])]
 matched={a:float(np.mean([pair(a,'Matched10-'+m)@np.array([1,0,-1,0]) for m in MODELS])) for a in ['Prior-DP','Bayes-DP','Prior-DP-Action','Bayes-DP-Action','Safe-Select','Switch-DP','Switch-DP-Action','FastSwitch-DP-Action']}
 for a,b in [('Bayes-DP',True),('Bayes-DP-Action',False)]:assert abs(matched[a]-bayes_dp(B,b)[2])<1e-9
 print('matched prior values',matched,flush=True)
 out=dict(matched=matched,models=MODELS,modes=MODES,groups=groups,candidates=candidates,opponents=opponents,history_counts=list(map(len,HS)),results=results,learning=details,exploitability=br,oracle=oracle)
 (OUT/'results.json').write_text(json.dumps(out,indent=2))
 with (OUT/'matchups.csv').open('w',newline='') as f:
  w=csv.writer(f);w.writerow(['A','B','win','draw','loss','score_diff','utility']);
  for a,rr in results.items():
   for b,r in rr.items():w.writerow([a,b,*r,r[0]-r[2]])
