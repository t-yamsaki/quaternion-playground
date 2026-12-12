import itertools as it, json, csv, time
from pathlib import Path
import numpy as np
from scipy.optimize import linprog
import explore as ex
import verify6a as ve
from phase5_reference import M as Q8, cards
OUT=Path(__file__).parent
T=5
# Elements indexed with z-offset 4, and cosets indexed mod 4.
def group(name):
    if name=='Q8': return Q8.copy()
    if name=='C8': return np.array([[(a+b)%8 for b in range(8)] for a in range(8)])
    if name=='C2^3': return np.array([[a^b for b in range(8)] for a in range(8)])
    # a=(x,y,zbit), x=a%2, y=(a//2)%2, zbit=a//4.
    # C4xC2: x^2=z, y^2=e; D4: same + yx=xy z.
    return np.array([[(a^b)^ (4*((a&1)*(b&1)^((name=='D4')*((a>>1)&1)*(b&1)))) for b in range(8)] for a in range(8)])
H=np.array([1,2,3,5,6,7]); ex.H=H;ve.H=H

def validate(M):
    assert np.array_equal(M[0],np.arange(8)) and np.array_equal(M[:,0],np.arange(8))
    assert all(len(set(row))==8 for row in M) and all(len(set(row))==8 for row in M.T)
    assert all(M[M[a,b],c]==M[a,M[b,c]] for a,b,c in it.product(range(8),repeat=3))
    inv=np.argmax(M==0,axis=1); assert np.all(M[inv,np.arange(8)]==0)
    assert np.array_equal(M[4],np.arange(8)^4) and np.array_equal(M[:,4],np.arange(8)^4)
    return inv

def autos(M):
    out=[]
    for p in it.permutations(H):
        a=np.array([0,*p[:3],4,*p[3:]])
        if np.array_equal(a[M],M[a[:,None],a[None,:]]):out.append(a)
    return out

def maps(M,inv,protocol):
    if protocol=='native': pairs=[(i,int(inv[i])) for i in range(8) if i<inv[i]]
    else:pairs=[(i,i+4) for i in (1,2,3)]
    fs=[]
    for signs in it.product([1,-1],repeat=len(pairs)):
        f=np.zeros(8,int)
        for (a,b),s in zip(pairs,signs):f[a]=s;f[b]=-s
        fs.append(tuple(f))
    aa=autos(M); remaining=set(fs); reps=[]
    # prefer + on all unsigned axes if available
    for f in fs:
        if f not in remaining:continue
        orbit={tuple(np.array(f)[a]) for a in aa}; assert orbit<=set(fs)
        remaining-=orbit;reps.append((np.array(f),len(orbit)))
    return reps

def build(M,inv,f,reset=False):
    fb=-f[inv]; dual=not np.array_equal(f,fb); fs=[f,fb] if dual else [f]
    S=[[(0,63,63,0,k) for k in range(len(fs))]]; N=[];R=[];Q=[];W=[]
    for t in range(T):
        n=6-t;dest={}; tr=np.empty((len(S[t]),n,n),int);r=np.empty_like(tr);qn=np.empty_like(tr)
        for s,(q,A,B,d,k) in enumerate(S[t]):
            for i,a in enumerate(cards(A)):
                for j,b in enumerate(cards(B)):
                    v=M[M[inv[H[b]],q],H[a]]; p=fs[k][v]; key=(0 if reset else v,A^(1<<a),B^(1<<b),d+p,k)
                    tr[s,i,j]=dest.setdefault(key,len(dest));r[s,i,j]=p;qn[s,i,j]=v
        S.append(list(dest));N.append(tr);R.append(r);Q.append(qn)
    for ss in S:
        idx={s:i for i,s in enumerate(ss)};W.append(np.array([idx[(inv[q],B,A,-d,1-k if dual else k)] for q,A,B,d,k in ss]))
    for t in range(T):
        assert np.array_equal(N[t][W[t]].transpose(0,2,1),W[t+1][N[t]])
        assert np.array_equal(R[t][W[t]].transpose(0,2,1),-R[t])
    return S,N,R,W,Q,dual

def matrix(S,N,W,P,dual):
    names=list(P);n=len(names); res=np.zeros((n,n,4));seat=np.zeros_like(res)
    d=np.array([s[3] for s in S[T]]);term=np.stack([d>0,d==0,d<0,d],axis=-1).astype(float)
    for i,a in enumerate(names):
        for j in range(i,n):
            b=names[j];v=term
            for t in reversed(range(T)):v=np.einsum('sijk,si,sj->sk',v[N[t]],P[a][t],P[b][t][W[t]])
            flip=lambda x:x[[2,1,0,3]]*[1,1,1,-1]
            x=v[0];y=v[1] if dual else x
            res[i,j]=(x+y)/2;res[j,i]=flip(res[i,j]);seat[i,j]=x;seat[j,i]=flip(y)
            if i==j:assert np.max(np.abs(x-flip(y)))<1e-9
    assert np.max(np.abs(res[:,:,:3].sum(axis=2)-1))<1e-9
    return res,seat

def eq(S,N,W):
    from functools import lru_cache
    @lru_cache(None)
    def solve(n,vals):
        m=np.array(vals).reshape(n,n)
        if np.ptp(m)<1e-11:return np.full(n,1/n),m[0,0]
        r=linprog(np.r_[np.zeros(n),-1],A_ub=np.c_[-m.T,np.ones(n)],b_ub=np.zeros(n),A_eq=[np.r_[np.ones(n),0]],b_eq=[1],bounds=[(0,1)]*n+[(None,None)],method='highs')
        assert r.success
        p=np.maximum(r.x[:n],0);return p/p.sum(),r.x[-1]
    v=np.sign([s[3] for s in S[T]]).astype(float);P=[None]*T
    for t in reversed(range(T)):
        n=6-t; pv=[solve(n,tuple(np.round(m.ravel(),12))) for m in v[N[t]]];P[t]=np.array([x[0] for x in pv]);nv=np.array([x[1] for x in pv]);assert np.max(np.abs(nv+nv[W[t]]))<1e-8;v=(nv-nv[W[t]])/2
    return P,v.tolist()

CORE=ve.CORE
SIMPLE=CORE+['Score-switch']+list(ex.EXTRA)[:8]
READ=SIMPLE+['Read','Read-2']+list(ex.EXTRA)[8:13]
ASSISTED=READ+list(ex.EXTRA)[13:]
CYCLES=[['Net','Second-best','Read-safe'],['Read-strike','Safe','Shift-axis','Second-best'],['Shift-axis','Second-best','Read-safe']]
def metrics(U,names):
    out={}
    for k,sub in [('core',CORE),('simple',SIMPLE),('read',READ),('assisted',ASSISTED)]:
        c=ve.cycles(U,names,sub);out[k]={'total':len(c),'strong':sum(x['strength']>=.1-1e-10 for x in c),'max':c[0]['strength'] if c else 0,'top':c[:1]}
    c4=[]
    fs=[[n for n in READ if ve.FAMILIES[n]==f] for f in ['attack','defense','reserve','control']]
    for a,b,c,d in it.product(*fs):
        for perm in it.permutations([b,c,d]):
            cyc=[a,*perm];ids=[names.index(x) for x in cyc];val=min(U[x,y] for x,y in zip(ids,ids[1:]+ids[:1]));
            if val>1e-9:c4.append((float(val),cyc))
    out['four']={'total':len(c4),'strong':sum(x[0]>=.1-1e-10 for x in c4),'max':max([x[0] for x in c4],default=0)}
    out['selected']=[{'names':c,'edges':[float(U[names.index(a),names.index(b)]) for a,b in zip(c,c[1:]+c[:1])]} for c in CYCLES]
    return out

def run(name,protocol,f,weight,idx,reset=False):
    M=group(name);inv=validate(M);S,N,R,W,Q,dual=build(M,inv,f,reset)
    P=ex.extra(S,N,R,W,Q,T,reset);names=list(P);res,seat=matrix(S,N,W,P,dual);U=res[:,:,0]-res[:,:,2];su=seat[:,:,0]-seat[:,:,2]
    # Planning value vs random: best response in final match utility, no current-action information.
    v=np.sign([s[3] for s in S[T]]).astype(float)
    for t in reversed(range(T)):v=(v[N[t]].mean(axis=2)).max(axis=1)
    br=float(np.mean(v[:2] if dual else v[:1]));
    # role-specific game value and equilibrium decision rate
    ep,ev=eq(S,N,W);er,es=matrix(S,N,W,{'Eq':ep},dual)
    assert abs(es[0,0,0]-es[0,0,2]-ev[0])<1e-8
    # Random-state weighted probability of score and q distribution, and policy equivalence
    w=np.zeros(len(S[0]));w[0]=1;score=[]
    for t in range(T):
        score.append(float(np.dot(w,(R[t]!=0).mean(axis=(1,2)))));w=np.bincount(N[t].ravel(),weights=np.repeat(w/(6-t)**2,(6-t)**2),minlength=len(S[t+1]))
    out=dict(group=name,protocol=protocol,reset=reset,orientation=idx,weight=weight,f=f.tolist(),states=[len(s) for s in S],names=names,results=res.tolist(),seat_results=seat.tolist(),metrics=metrics(U,names),random_decision=float(1-res[0,0,1]),random_score=score,random_seat_bias=float(su[0,0]),max_self_bias=float(np.max(np.abs(np.diag(su)))),game_value=ev[0],eq_decision=float(1-er[0,0,1]),br_random=br)
    # 20% action noise, same policy set, no retraining
    pp={k:[.8*x+.2/(6-t) for t,x in enumerate(P[k])] for k in names};nr,_=matrix(S,N,W,pp,dual);out['noise20']=metrics(nr[:,:,0]-nr[:,:,2],names)
    tag=f'{name}_{protocol}_{idx}'+('_reset' if reset else '')
    (OUT/f'{tag}.json').write_text(json.dumps(out))
    print(tag,'weight',weight,'states',sum(out['states']),'random',round(out['random_decision'],3),'eq',round(out['eq_decision'],3),'value',round(ev[0],3),'bias',round(su[0,0],3),'strong',[out['metrics'][k]['strong'] for k in ['simple','read','assisted','four']], 'max',round(out['metrics']['read']['max'],3),flush=True)
    return out

if __name__=='__main__':
    import sys
    for name in ['Q8','C8','C4xC2','D4','C2^3']:
        M=group(name);inv=validate(M);print(name,'auto',len(autos(M)),'native',[(f.tolist(),w) for f,w in maps(M,inv,'native')],'matched',[(f.tolist(),w) for f,w in maps(M,inv,'matched')],flush=True)
    if '--list' in sys.argv:sys.exit()
    allout=[]
    for name in ['Q8','C8','C4xC2','D4','C2^3']:
        M=group(name);inv=validate(M)
        for protocol in ['native','matched']:
            for idx,(f,weight) in enumerate(maps(M,inv,protocol)):
                tag=f'{name}_{protocol}_{idx}'
                if (OUT/f'{tag}.json').exists():o=json.loads((OUT/f'{tag}.json').read_text())
                else:o=run(name,protocol,f,weight,idx)
                allout.append(o)
    # Q8 regression vs previous artifact
    ref=json.loads((OUT/'phase6a_reference_results.json').read_text());o=allout[0];assert o['names']==ref['names'];assert np.max(np.abs(np.array(o['results'])-np.array(ref['results'])))<1e-9
    print('Q8 regression PASS',flush=True)
    (OUT/'summary.json').write_text(json.dumps([{k:v for k,v in o.items() if k not in ['results','seat_results','names']} for o in allout],indent=2))
