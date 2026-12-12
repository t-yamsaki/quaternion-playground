import itertools, csv, json, sys
from pathlib import Path
import numpy as np
from scipy.optimize import linprog
from functools import lru_cache
from collections import Counter

OUT=Path(__file__).parent
H=np.array([1,2,3,5,6,7]); base=np.array([[0,1,2,3],[1,4,3,6],[2,7,4,1],[3,2,5,4]])
M=np.array([[base[a%4,b%4]^(a&4)^(b&4) for b in range(8)] for a in range(8)])
inv=np.array([0,5,6,7,4,1,2,3]); pts=np.array([0,1,1,1,0,-1,-1,-1])
assert all(M[M[a,b],c]==M[a,M[b,c]] for a,b,c in itertools.product(range(8),repeat=3))
assert all(M[a,inv[a]]==0 for a in range(8))
@lru_cache(None)
def cards(m):return tuple(i for i in range(6) if m>>i&1)

def build(T,reset=False):
    states=[[(0,63,63,0)]]; nxt=[]; rewards=[]; swap=[]; qs=[]
    for t in range(T):
        n=6-t; dest={}; trans=np.empty((len(states[t]),n,n),int); r=np.empty_like(trans); qn=np.empty_like(trans)
        for s,(q,A,B,d) in enumerate(states[t]):
            for i,a in enumerate(cards(A)):
                for j,b in enumerate(cards(B)):
                    v=M[M[inv[H[b]],q],H[a]]; p=pts[v]; key=(0 if reset else v,A^(1<<a),B^(1<<b),d+p)
                    trans[s,i,j]=dest.setdefault(key,len(dest)); r[s,i,j]=p; qn[s,i,j]=v
        states.append(list(dest)); nxt.append(trans); rewards.append(r); qs.append(qn)
    for ss in states:
        idx={s:i for i,s in enumerate(ss)}; swap.append(np.array([idx[(inv[q],B,A,-d)] for q,A,B,d in ss]))
    for t in range(T):
        assert np.array_equal(nxt[t][swap[t]].transpose(0,2,1),swap[t+1][nxt[t]])
        assert np.array_equal(rewards[t][swap[t]].transpose(0,2,1),-rewards[t])
    return states,nxt,rewards,swap,qs

def ties(x):
    z=np.isclose(x,x.max(axis=1,keepdims=True),atol=1e-10,rtol=0).astype(float);return z/z.sum(axis=1,keepdims=True)
def rowval(mat,opp):return np.einsum('sij,sj->si',mat,opp)
def both(mat,a,b):return np.einsum('sij,si,sj->s',mat,a,b)

def run(T=5,eq=True,reset=False):
    S,N,R,W,Q=build(T,reset); print('states',T,[len(x) for x in S],flush=True)
    policies={}; policies['Random']=[np.full((len(S[t]),6-t),1/(6-t)) for t in range(T)]
    policies['Greedy']=[ties(r.mean(axis=2)) for r in R]
    policies['Counter']=[ties(rowval(r,policies['Greedy'][t][W[t]])) for t,r in enumerate(R)]
    policies['Guard']=[ties(r.min(axis=2)) for r in R]
    # Risk-averse immediate score: worst-case primary, mean secondary.
    policies['Guard+']=[ties(r.min(axis=2)*10+r.mean(axis=2)) for r in R]
    # Resource/state management: next-round opponent's best immediate expected gain vs uniform A.
    # Maximize immediate expected score plus half of next state's defensive potential.
    oppbest=[r.mean(axis=1).min(axis=1) for r in R]
    policies['Denial']=[ties((r+(0.5*oppbest[t+1][N[t]] if t+1<T else 0)).mean(axis=2)) for t,r in enumerate(R)]
    # Next-round offensive opportunity vs uniform opponent, weighted by 0.5.
    ownbest=[r.mean(axis=2).max(axis=1) for r in R]
    policies['Opportunity']=[ties((r+(0.5*ownbest[t+1][N[t]] if t+1<T else 0)).mean(axis=2)) for t,r in enumerate(R)]
    def plan(model,depth,terminal='score'):
        # Receding horizon. For score, maximize cumulative score differential; for win, terminal sign.
        p=[]
        for t in range(T):
            end=min(T,t+depth); v=np.sign([s[3] for s in S[end]]).astype(float) if terminal=='win' else np.zeros(len(S[end]))
            for k in reversed(range(t,end)):
                mat=v[N[k]]+(R[k] if terminal=='score' else 0)
                vals=rowval(mat,policies[model][k][W[k]]); v=vals.max(axis=1)
            p.append(ties(vals))
        return p
    policies['Plan2-G']=plan('Greedy',2)
    policies['PlanFull-G']=plan('Greedy',T)
    policies['PlanFull-R']=plan('Random',T)
    policies['PlanWin-G']=plan('Greedy',T,'win')
    policies['PlanWin-R']=plan('Random',T,'win')
    policies['PlanWin-C']=plan('Counter',T,'win')
    policies['PlanWin-P']=plan('PlanFull-G',T,'win')
    # Optional mixed equilibrium, terminal match outcome. Symmetry reduces LP count.
    if eq:
        v=np.sign([s[3] for s in S[T]]).astype(float); ep=[None]*T
        @lru_cache(None)
        def solve(shape,vals):
            m=np.array(vals).reshape(shape); n=m.shape[0]
            if np.allclose(m,m[0,0],atol=1e-11,rtol=0):return np.full(n,1/n),float(m[0,0])
            # row maximin
            res=linprog(np.r_[np.zeros(n),-1],A_ub=np.c_[-m.T,np.ones(n)],b_ub=np.zeros(n),A_eq=[np.r_[np.ones(n),0]],b_eq=[1],bounds=[(0,1)]*n+[(None,None)],method='highs')
            if not res.success:raise RuntimeError(res.message)
            p=np.maximum(res.x[:n],0);p/=p.sum();return p,float(res.x[-1])
        for t in reversed(range(T)):
            mat=v[N[t]]; n=6-t; p=np.empty((len(S[t]),n)); nv=np.empty(len(S[t]));
            for i,m in enumerate(mat):
                p[i],nv[i]=solve(m.shape,tuple(np.round(m.ravel(),12)))
            # enforce symmetric game values to remove rounding drift; same row policy for both sides via swap
            assert np.max(np.abs(nv+nv[W[t]]))<1e-8
            v=(nv-nv[W[t]])/2; ep[t]=p
            print('equilibrium layer',t,'LP cache',solve.cache_info(),flush=True)
        policies['Equilibrium']=ep
        print('equilibrium value',v[0],flush=True)
    names=list(policies); n=len(names); results=np.zeros((n,n,3)); sd=np.zeros((n,n))
    terminal=np.array([s[3] for s in S[T]]); term=np.stack([terminal>0,terminal==0,terminal<0,terminal],axis=-1).astype(float)
    for i,a in enumerate(names):
        for j in range(i,n):
            b=names[j]; v=term
            for t in reversed(range(T)):
                v=np.einsum('sijk,si,sj->sk',v[N[t]],policies[a][t],policies[b][t][W[t]])
            results[i,j]=v[0,:3]; sd[i,j]=v[0,3]; results[j,i]=v[0,[2,1,0]];sd[j,i]=-v[0,3]
    U=results[:,:,0]-results[:,:,2]; assert np.max(np.abs(U+U.T))<1e-9; assert np.max(np.abs(results.sum(axis=-1)-1))<1e-9
    if eq:assert U[-1,:].min()>-1e-8
    cycles=[]
    for a,b,c in itertools.combinations(range(n),3):
        for x,y,z in [(a,b,c),(a,c,b)]:
            w=[U[x,y],U[y,z],U[z,x]]
            if min(w)>1e-9:cycles.append((float(min(w)),[names[k] for k in (x,y,z)],[float(k) for k in w]))
    cycles.sort(reverse=True)
    print('names',names); print('U percent\n',np.round(U*100,2)); print('cycles',len(cycles),cycles[:15]); print('self',np.round(results[np.arange(n),np.arange(n)]*100,2)); print('vs greedy',np.round(results[:,1]*100,2));print('means',np.round(U.mean(axis=1)*100,2));
    # Empirical metagame equilibrium (restricted to non-equilibrium strategies), not game equilibrium.
    k=n-int(eq); m=U[:k,:k]; res=linprog(np.r_[np.zeros(k),-1],A_ub=np.c_[-m.T,np.ones(k)],b_ub=np.zeros(k),A_eq=[np.r_[np.ones(k),0]],b_eq=[1],bounds=[(0,1)]*k+[(None,None)],method='highs');print('meta',[(names[i],round(x,5)) for i,x in enumerate(res.x[:k]) if x>1e-7]);
    with open(OUT/f'matchups_{T}{"_reset" if reset else ""}.csv','w',newline='') as f:
        w=csv.writer(f);w.writerow(['strategy_A','strategy_B','win','draw','loss','utility','expected_score_difference']);
        for i,a in enumerate(names):
            for j,b in enumerate(names):w.writerow([a,b,*results[i,j],U[i,j],sd[i,j]])
    (OUT/f'results_{T}{"_reset" if reset else ""}.json').write_text(json.dumps(dict(names=names,states=[len(s) for s in S],results=results.tolist(),utility=U.tolist(),score_difference=sd.tolist(),cycles=cycles,meta=res.x[:k].tolist()),indent=2))
    # Independent best responses to each policy, including full-game equilibrium.
    br=[]
    for name in names:
        v=np.sign(terminal).astype(float)
        for t in reversed(range(T)):
            v=rowval(v[N[t]],policies[name][t][W[t]]).max(axis=1)
        br.append(float(v[0]))
    print('best-response utility',dict(zip(names,np.round(np.array(br)*100,3))))
    if eq:assert br[-1]<1e-8
    # Implementation noise: fixed policy with independent epsilon-uniform action at each decision.
    noise=[]
    for eps in [0,.05,.1,.2,.3,.5]:
        ps={a:[(1-eps)*p+eps/(6-t) for t,p in enumerate(policies[a])] for a in names}
        mat=np.zeros((n,n))
        for i,a in enumerate(names):
            for j in range(i+1,n):
                b=names[j]; v=np.sign(terminal).astype(float)
                for t in reversed(range(T)):v=both(v[N[t]],ps[a][t],ps[b][t][W[t]])
                mat[i,j]=v[0];mat[j,i]=-v[0]
        cc=[]
        for a,b,c in itertools.combinations(range(n),3):
            for x,y,z in [(a,b,c),(a,c,b)]:
                w=[mat[x,y],mat[y,z],mat[z,x]]
                if min(w)>1e-9:cc.append(min(w))
        x,y,z=map(names.index,['PlanFull-G','PlanWin-R','PlanWin-C']); w=[mat[x,y],mat[y,z],mat[z,x]]
        noise.append(dict(epsilon=eps,cycles=len(cc),strong_cycles=int(sum(x>=.1 for x in cc)),max_strength=max(cc,default=0),main_cycle=w,utility=mat.tolist()))
        print('noise',eps,len(cc),sum(x>=.1 for x in cc),np.round(np.array(w)*100,2))
    (OUT/f'robustness_{T}{"_reset" if reset else ""}.json').write_text(json.dumps(dict(best_response=br,noise=noise),indent=2))
    return names,U,results
if __name__=='__main__':
    run(int(sys.argv[1]) if len(sys.argv)>1 else 5, '--no-eq' not in sys.argv, '--reset' in sys.argv)
