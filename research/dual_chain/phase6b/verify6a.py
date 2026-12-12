import itertools, csv, json, argparse
from pathlib import Path
import numpy as np
from phase5_reference import build, cards, ties, rowval, both, H
OUT=Path(__file__).parent
FAMILIES={
 'Random':'baseline','Net':'attack','Strike':'attack','Guard':'defense','Safe':'defense',
 'Diverse':'reserve','Pairs':'reserve','Diverse-first':'reserve','Pairs-first':'reserve',
 'Calm':'control','Open':'control','Hold-axis':'control','Shift-axis':'control',
 'Score-switch':'adaptive','Read':'read','Read-2':'read'}
CORE=['Net','Strike','Guard','Safe','Diverse','Pairs','Diverse-first','Pairs-first','Calm','Open','Hold-axis','Shift-axis']
# Lexicographic via explicit filtering, no arbitrary weights.
def lex(*keys):
    valid=np.ones_like(keys[0],dtype=bool)
    for k in keys:
        best=np.where(valid,k,-np.inf).max(axis=1,keepdims=True)
        valid &= np.isclose(k,best,atol=1e-10,rtol=0)
    return valid/valid.sum(axis=1,keepdims=True)

def policies(S,N,R,W,Q,T,reset):
    P={k:[] for k in ["Random",*CORE,"Score-switch","Read","Read-2"]}; stats=[]
    for t,r in enumerate(R):
        n=6-t; win=(r==1).sum(axis=2); loss=(r==-1).sum(axis=2); net=win-loss
        # Each row contains counts, not a search. Axis = unsigned quaternion index.
        a=np.array([cards(s[1]) for s in S[t]]); axes=H[a]%4
        paired=(axes[:,:,None]==axes[:,None,:]).sum(axis=2)==2
        paired=paired.astype(int)
        qaxis=np.array([s[0]%4 for s in S[t]])[:,None,None]
        hold=(Q[t]%4==qaxis).sum(axis=2)
        calm=(Q[t]%4==0).sum(axis=2)
        # On the last round there is no future hand or state to preserve.
        end=t==T-1
        p={
            'Random':np.full_like(net,1/n,dtype=float), 'Net':lex(net),
            'Strike':lex(win,-loss), 'Guard':lex(-loss), 'Safe':lex(-loss,win),
            'Diverse':lex(net,paired), 'Pairs':lex(net,-paired),
            'Diverse-first':lex(paired,net) if not end else lex(net),
            'Pairs-first':lex(-paired,net) if not end else lex(net),
            'Calm':lex(calm,net) if not end else lex(net),
            'Open':lex(-calm,net) if not end else lex(net),
            'Hold-axis':lex(hold,net) if not end else lex(net),
            'Shift-axis':lex(-hold,net) if not end else lex(net),
        }
        d=np.array([s[3] for s in S[t]])[:,None]
        p['Score-switch']=np.where(d>0,p['Safe'],np.where(d<0,p['Strike'],p['Net']))
        # Read: predict opponent maximizes current net, count only those columns.
        p['Read']=lex(rowval(r,p['Net'][W[t]]))
        p['Read-2']=lex(rowval(r,p['Read'][W[t]]))
        for k in P:P[k].append(p[k])
    return P

def eval_pair(S,N,W,P,A,B,T):
    d=np.array([s[3] for s in S[T]])
    v=np.stack([d>0,d==0,d<0,d],axis=-1).astype(float)
    for t in reversed(range(T)):
        v=np.einsum('sijk,si,sj->sk',v[N[t]],P[A][t],P[B][t][W[t]])
    return v[0]

def matrix(S,N,W,P,T,check=False):
    names=list(P); n=len(names); res=np.zeros((n,n,4))
    for i,a in enumerate(names):
        for j in range(i,n):
            b=names[j]; v=eval_pair(S,N,W,P,a,b,T)
            if check:
                rev=eval_pair(S,N,W,P,b,a,T)
                assert np.max(np.abs(rev-v[[2,1,0,3]]*[1,1,1,-1]))<1e-10
            res[i,j]=v;res[j,i]=v[[2,1,0,3]]*[1,1,1,-1]
    assert np.max(np.abs(res[:,:,:3].sum(axis=2)-1))<1e-10
    return res,res[:,:,0]-res[:,:,2]

def cycles(U,names,subset=None):
    out=[]; subset=names if subset is None else subset
    for a,b,c in itertools.combinations([names.index(k) for k in subset],3):
        for x,y,z in [(a,b,c),(a,c,b)]:
            edges=[U[x,y],U[y,z],U[z,x]]
            if min(edges)>1e-9:out.append(dict(names=[names[k] for k in (x,y,z)],edges=list(map(float,edges)),strength=float(min(edges)),families=len(set(FAMILIES[names[k]] for k in (x,y,z)))))
    return sorted(out,key=lambda x:x['strength'],reverse=True)

def brief(c):return dict(total=len(c),strong=sum(x['strength']>=.1-1e-10 for x in c),cross_family=sum(x['families']==3 for x in c),strong_cross_family=sum(x['families']==3 and x['strength']>=.1-1e-10 for x in c),top=c[:10])

def run(T,reset=False):
    S,N,R,W,Q=build(T,reset); P=policies(S,N,R,W,Q,T,reset); names=list(P); res,U=matrix(S,N,W,P,T,check=True)
    # Compare action distributions, weighting states by probability under random self-play.
    weights=[np.ones(1)]
    for t in range(T):
        weights.append(np.bincount(N[t].ravel(),weights=np.repeat(weights[t]/(6-t)**2,(6-t)**2),minlength=len(S[t+1])))
    dist=np.zeros_like(U)
    for i,a in enumerate(names):
        for j,b in enumerate(names):
            dist[i,j]=sum(np.dot(weights[t],np.abs(P[a][t]-P[b][t]).sum(axis=1)/2) for t in range(T))/T
    # independent full-game best response to each fixed strategy
    br={}
    for k in names:
        v=np.sign([s[3] for s in S[T]]).astype(float)
        for t in reversed(range(T)):v=rowval(v[N[t]],P[k][t][W[t]]).max(axis=1)
        br[k]=float(v[0])
    noise=[]
    for eps in [0,.05,.1,.2,.3,.5]:
        p={k:[(1-eps)*x+eps/(6-t) for t,x in enumerate(P[k])] for k in names}
        _,u=matrix(S,N,W,p,T)
        noise.append(dict(eps=eps,utility=u.tolist(),all=brief(cycles(u,names)),core=brief(cycles(u,names,CORE))))
    out=dict(names=names,families=FAMILIES,core=CORE,states=[len(s) for s in S],results=res.tolist(),utility=U.tolist(),distance=dist.tolist(),best_response=br,cycles=cycles(U,names),core_cycles=cycles(U,names,CORE),noise=noise)
    suffix=f'{T}'+('_reset' if reset else '')
    (OUT/f'results_{suffix}.json').write_text(json.dumps(out,indent=2))
    with (OUT/f'matchups_{suffix}.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['A','B','win','draw','loss','score_diff','utility','policy_TV']);
        for i,a in enumerate(names):
            for j,b in enumerate(names):w.writerow([a,b,*res[i,j],U[i,j],dist[i,j]])
    print(suffix, 'states',out['states'],'core',brief(out['core_cycles']),'all',brief(out['cycles']),flush=True)
    print('noise',[(x['eps'],x['core']['total'],x['core']['strong'],x['core']['strong_cross_family'],x['all']['strong']) for x in noise],flush=True)
    print('means',dict(zip(names,np.round(U.mean(axis=1)*100,2))),flush=True)
    print('BR',br,flush=True)
    return out
if __name__=='__main__':
    for T,reset in [(5,False),(3,False),(4,False),(5,True)]:run(T,reset)
