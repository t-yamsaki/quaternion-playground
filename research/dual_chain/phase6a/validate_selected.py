import itertools,json
import numpy as np
from explore import extra, build, cards, H, FAMILIES, eval_pair, OUT
CYCLES=[['Net','Second-best','Read-safe'],['Shift-axis','Second-best','Read-safe'],['Read-strike','Safe','Shift-axis','Second-best'],['Safe','Aim-axis','Calm']]
def edges(seq):return list(zip(seq,seq[1:]+seq[:1]))
def run():
    S,N,R,W,Q=build(5); P=extra(S,N,R,W,Q,5); names=list(P)
    D=json.loads((OUT/'explore_5.json').read_text()); U=np.array(D['utility']); dist=np.array(D['distance']); result={}
    # Independently enumerate all four-family cycles, anchored at attack (no rotational duplicates).
    four={}
    for tier,sub in D['tiers'].items():
        c=[]
        for comb in itertools.product(*[[k for k in sub if FAMILIES[k]==fam] for fam in ['attack','defense','reserve','control']]):
            for perm in itertools.permutations(comb[1:]):
                seq=[comb[0],*perm]; e=[U[names.index(a),names.index(b)] for a,b in edges(seq)]
                if min(e)>1e-9:c.append(dict(names=seq,edges=e,strength=min(e)))
        four[tier]=sorted(c,key=lambda x:x['strength'],reverse=True)
    result['four_cycles']=four
    # Reweight only tie-breaks, not primary decision rules or assumed opponent model.
    # Bias shared by both players; same card ordering in own perspective.
    biases={'uniform':[1]*6,'positive_2x':[2,2,2,1,1,1],'negative_2x':[1,1,1,2,2,2],'i_axis_2x':[2,1,1,2,1,1],'j_axis_2x':[1,2,1,1,2,1],'k_axis_2x':[1,1,2,1,1,2],'fixed_order':[1,0,0,0,0,0]}
    vals={}
    for name,weight in biases.items():
        pp={k:[] for k in P}
        for t,ss in enumerate(S[:-1]):
            a=np.array([cards(s[1]) for s in ss]); w=np.array(weight)[a]
            for k in P:
                if name=='fixed_order':
                    x=(P[k][t]>0); y=np.zeros_like(P[k][t]); y[np.arange(len(ss)),x.argmax(axis=1)]=1
                else:
                    y=P[k][t]*w; y/=y.sum(axis=1,keepdims=True)
                pp[k].append(y)
        vals[name]=[]
        for seq in CYCLES:
            e=[]
            for a,b in edges(seq):
                v=eval_pair(S,N,W,pp,a,b,5); e.append(float(v[0]-v[2]))
            vals[name].append(e)
    result['cycles']=CYCLES;result['tie_bias']=vals
    result['cycle_distances']=[[float(dist[names.index(a),names.index(b)]) for a,b in edges(seq)] for seq in CYCLES]
    (OUT/'selected_validation.json').write_text(json.dumps(result,indent=2))
    print('four',[(k,len(c),sum(x['strength']>=.1-1e-10 for x in c)) for k,c in four.items()]);print('dist',result['cycle_distances'])
    for k,v in vals.items():print(k,[np.round(np.array(x)*100,2).tolist() for x in v])
if __name__=='__main__':run()
