from ablation import *

def order_metrics(M,inv,f):
    # Every possible 5-card sequence, uniform without replacement. Swap A's first two cards.
    a=np.array(list(it.permutations(H,5)));b=a.copy();a2=a.copy();a2[:,[0,1]]=a2[:,[1,0]]
    def paths(a):
        q=np.zeros((len(a),len(b)),int);out=[];qs=[]
        for t in range(5):
            q=M[M[inv[b[None,:,t]],q],a[:,None,t]];qs.append(q);out.append(f[q])
        return np.array(qs),np.array(out)
    q,r=paths(a);q2,r2=paths(a2)
    return dict(noncommuting_pair=float(np.mean([M[x,y]!=M[y,x] for x,y in it.permutations(H,2)])),state_change=np.mean(q!=q2,axis=(1,2)).tolist(),round_score_change=np.mean(r!=r2,axis=(1,2)).tolist(),match_outcome_change=float(np.mean(np.sign(r.sum(axis=0))!=np.sign(r2.sum(axis=0)))))

def forward(S,N,W,P,A,B,root):
    w=np.zeros(len(S[0]));w[root]=1
    for t in range(T):
        ww=w[:,None,None]*P[A][t][:,:,None]*P[B][t][W[t]][:,None,:]
        w=np.bincount(N[t].ravel(),weights=ww.ravel(),minlength=len(S[t+1]))
    d=np.array([s[3] for s in S[T]]);return np.array([w[d>0].sum(),w[d==0].sum(),w[d<0].sum(),w@d])

def dedup(P,sub):
    reps=[]
    for k in sub:
        if not any(all(np.allclose(x,y,atol=1e-12,rtol=0) for x,y in zip(P[k],P[j])) for j in reps):reps.append(k)
    return reps

def run_supp(name,protocol,f,weight,idx):
    tag=f'{name}_{protocol}_{idx}';o=json.loads((OUT/f'{tag}.json').read_text());M=group(name);inv=validate(M)
    S,N,R,W,Q,dual=build(M,inv,f);P=ex.extra(S,N,R,W,Q,T);names=list(P);res=np.array(o['results']);seat=np.array(o['seat_results']);U=res[:,:,0]-res[:,:,2]
    for a,b in [('Random','Random'),('Net','Second-best'),('Read-strike','Safe'),('Shift-axis','Second-best'),('Read-safe','Net')]:
        i,j=names.index(a),names.index(b);x=forward(S,N,W,P,a,b,0);y=forward(S,N,W,P,a,b,1) if dual else x
        assert np.max(np.abs((x+y)/2-res[i,j]))<1e-9
        assert np.max(np.abs(x-seat[i,j]))<1e-9
    sub=dedup(P,READ);c=ve.cycles(U,names,sub);out=dict(group=name,protocol=protocol,orientation=idx,weight=weight,order=order_metrics(M,inv,f),unique_read=len(sub),dedup_strong=sum(x['strength']>=.1-1e-10 for x in c))
    # Reset control, identical group/score/hand depletion; no LP needed.
    S,N,R,W,Q,dual=build(M,inv,f,True);P=ex.extra(S,N,R,W,Q,T,True);r,_=matrix(S,N,W,P,dual);u=r[:,:,0]-r[:,:,2];out['reset_metrics']=metrics(u,names);out['reset_random_decision']=float(1-r[0,0,1]);
    (OUT/f'supp_{tag}.json').write_text(json.dumps(out));print(tag,'unique',len(sub),'strong',out['dedup_strong'],'reset',out['reset_metrics']['read']['strong'],'order',out['order'],flush=True)

if __name__=='__main__':
    for name in ['Q8','C8','C4xC2','D4','C2^3']:
        M=group(name);inv=validate(M)
        for protocol in ['native','matched']:
            for idx,(f,w) in enumerate(maps(M,inv,protocol)):
                run_supp(name,protocol,f,w,idx)
