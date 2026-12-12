import numpy as np, json, csv
from verify6a import *
# Second-stage exploratory library. Explicitly distinguish these from initial core.
EXTRA={
 'Spend-early':'reserve','Save-early':'reserve','Keep-answer':'reserve','Spend-answer':'reserve','Second-best':'reserve',
 'Lead-calm':'control','Trail-open':'control','Aim-axis':'control',
 'Read-strike':'attack','Read-safe':'defense','Read-diverse':'reserve','Read-calm':'control','Read-open':'control',
 'Next-attack':'attack','Next-defense':'defense','Next-control':'control','Next-reserve':'reserve',
}
FAMILIES.update(EXTRA)

def extra(S,N,R,W,Q,T,reset=False):
    P=policies(S,N,R,W,Q,T,reset)
    for k in EXTRA:P[k]=[]
    for t,r in enumerate(R):
        n=6-t; win=(r==1).sum(axis=2); loss=(r==-1).sum(axis=2); net=win-loss
        a=np.array([cards(s[1]) for s in S[t]]); b=np.array([cards(s[2]) for s in S[t]])
        ax=H[a]%4; bx=H[b]%4
        paired=((ax[:,:,None]==ax[:,None,:]).sum(axis=2)==2).astype(int)
        answer=(ax[:,:,None]==bx[:,None,:]).sum(axis=2)
        calm=(Q[t]%4==0).sum(axis=2); d=np.array([s[3] for s in S[t]])[:,None]
        end=t==T-1
        # Spend/save early: prioritize resource only in first two rounds; otherwise net.
        # Keep-answer: keep cards matching axes still common in opponent's hand.
        # Second-best: save highest net card if a strictly lower nonnegative net exists.
        best=net.max(axis=1,keepdims=True); viable=(net<best)&(net>=0)
        second=np.where(viable.any(axis=1,keepdims=True),np.where(viable,net,-99),net)
        # Aim for state axis for which you have more remaining cards than opponent.
        axes=np.arange(4); ca=(ax[:,:,None]==axes).sum(axis=1); cb=(bx[:,:,None]==axes).sum(axis=1)
        qax=Q[t]%4
        gap=np.take_along_axis((ca-cb)[:,None,:],qax,axis=2)-(ax[:,:,None]==qax)+(bx[:,None,:]==qax)
        aim=gap.sum(axis=2)
        # Read policies all share the same predicted reply set: opponent Net maximizers.
        opp=P['Net'][t][W[t]]; ew=rowval(r==1,opp); el=rowval(r==-1,opp); en=ew-el; ec=rowval(Q[t]%4==0,opp)
        p={
            'Spend-early':lex(paired,net) if t<2 and not end else lex(net),
            'Save-early':lex(-paired,net) if t<2 and not end else lex(net),
            'Keep-answer':lex(net,-answer) if not end else lex(net),
            'Spend-answer':lex(net,answer) if not end else lex(net),
            'Second-best':lex(second) if not end else lex(net),
            'Lead-calm':np.where(d>0,lex(calm,net),lex(net)) if not end else lex(net),
            'Trail-open':np.where(d<0,lex(-calm,net),lex(net)) if not end else lex(net),
            'Aim-axis':lex(aim,net) if not end else lex(net),
            'Read-strike':lex(ew,-el),'Read-safe':lex(-el,ew),
            'Read-diverse':lex(en,paired) if not end else lex(en),
            'Read-calm':lex(ec,en) if not end else lex(en),'Read-open':lex(-ec,en) if not end else lex(en),
        }
        # One-round lookahead: for each likely opponent reply, evaluate next matrix using counts.
        # UI-assisted, no recursion; tie breaks prefer immediate net. Next-* are NOT core.
        if not end:
            rr=R[t+1]; next_net=rr.mean(axis=2); next_win=(rr==1).mean(axis=2); next_loss=(rr==-1).mean(axis=2)
            ownbest=next_net.max(axis=1); safe=(-next_loss).max(axis=1); attack=next_win.max(axis=1)
            oppbest=rr.mean(axis=1).min(axis=1)
            p['Next-attack']=lex(en+rowval(attack[N[t]],opp),en)
            p['Next-defense']=lex(en+rowval(safe[N[t]],opp),en)
            p['Next-control']=lex(en+rowval(oppbest[N[t]],opp),en)
            p['Next-reserve']=lex(en+rowval(ownbest[N[t]],opp),en)
        else:
            for k in ['Next-attack','Next-defense','Next-control','Next-reserve']:p[k]=lex(en)
        for k in EXTRA:P[k].append(p[k])
    return P

def run_explore(T=5,reset=False):
    S,N,R,W,Q=build(T,reset); P=extra(S,N,R,W,Q,T,reset); names=list(P)
    # Three tiers: simple expanded (no opponent model), read (current matrix only), assisted (next matrix).
    simple=CORE+['Score-switch']+list(EXTRA)[:8]
    read=simple+['Read','Read-2']+list(EXTRA)[8:13]
    tiers={'simple':simple,'read':read,'assisted':read+list(EXTRA)[13:]}
    res,U=matrix(S,N,W,P,T,check=True)
    # weighted TV as in stage 1
    weights=[np.ones(1)]
    for t in range(T):weights.append(np.bincount(N[t].ravel(),weights=np.repeat(weights[t]/(6-t)**2,(6-t)**2),minlength=len(S[t+1])))
    dist=np.zeros_like(U)
    for i,a in enumerate(names):
        for j,b in enumerate(names):dist[i,j]=sum(np.dot(weights[t],np.abs(P[a][t]-P[b][t]).sum(axis=1)/2) for t in range(T))/T
    noise=[]
    for eps in [0,.05,.1,.2,.3,.5]:
        pp={k:[(1-eps)*x+eps/(6-t) for t,x in enumerate(P[k])] for k in names}; _,u=matrix(S,N,W,pp,T)
        noise.append(dict(eps=eps,utility=u.tolist(),**{k:brief(cycles(u,names,sub)) for k,sub in tiers.items()}))
    out=dict(names=names,families=FAMILIES,tiers=tiers,states=[len(s) for s in S],results=res.tolist(),utility=U.tolist(),distance=dist.tolist(),cycles={k:cycles(U,names,sub) for k,sub in tiers.items()},noise=noise)
    suffix=f'{T}'+('_reset' if reset else '')
    (OUT/f'explore_{suffix}.json').write_text(json.dumps(out,indent=2))
    with (OUT/f'explore_matchups_{suffix}.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['A','B','win','draw','loss','score_diff','utility','policy_TV']);
        for i,a in enumerate(names):
            for j,b in enumerate(names):w.writerow([a,b,*res[i,j],U[i,j],dist[i,j]])
    for k,sub in tiers.items():
        c=out['cycles'][k]; print(suffix,k,len(sub),brief(c),flush=True)
        print('cross',[(x['names'],np.round(np.array(x['edges'])*100,2)) for x in c if x['families']==3][:8],flush=True)
    return out
if __name__=='__main__':
    for T,reset in [(5,False),(4,False),(3,False),(5,True)]:run_explore(T,reset)
