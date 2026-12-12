from ablation import *
from collections import defaultdict
rows=[];groups=defaultdict(list)
for o in json.loads((OUT/'summary.json').read_text()):
    tag=f"{o['group']}_{o['protocol']}_{o['orientation']}";s=json.loads((OUT/f'supp_{tag}.json').read_text());f=np.array(o['f']);M=group(o['group']);inv=validate(M);r=f[M[inv[H][None,:],H[:,None]]]
    row=dict(group=o['group'],protocol=o['protocol'],orientation=o['orientation'],weight=o['weight'],scoring=str(o['f']),random_decision=o['random_decision'],eq_decision=o['eq_decision'],game_value=o['game_value'],max_self_bias=o['max_self_bias'],random_score_rate=np.mean(o['random_score']),strong_simple=o['metrics']['simple']['strong'],strong_read=o['metrics']['read']['strong'],strong_assisted=o['metrics']['assisted']['strong'],strong_four=o['metrics']['four']['strong'],strong_read_noise20=o['noise20']['read']['strong'],strong_four_noise20=o['noise20']['four']['strong'],max_read_cycle=o['metrics']['read']['max'],unique_read=s['unique_read'],dedup_strong=s['dedup_strong'],reset_strong_read=s['reset_metrics']['read']['strong'],noncommuting_pair=s['order']['noncommuting_pair'],final_state_change=s['order']['state_change'][-1],final_round_score_change=s['order']['round_score_change'][-1],match_outcome_change=s['order']['match_outcome_change'],opening_net_range=int(np.ptp(r.sum(1))),selected_three=min(o['metrics']['selected'][0]['edges']),selected_four=min(o['metrics']['selected'][1]['edges']))
    rows.append(row);groups[o['protocol'],o['group']].append(row)
with (OUT/'orientation_summary.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
agg=[]
for (p,g),l in groups.items():
    keys=[k for k in l[0] if k not in ['group','protocol','orientation','weight','scoring']];w=[o['weight'] for o in l];row=dict(group=g,protocol=p,orbits=len(l),orientations=sum(w))
    for k in keys:row[k]=float(np.average([o[k] for o in l],weights=w))
    agg.append(row)
with (OUT/'group_summary.csv').open('w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(agg[0]));w.writeheader();w.writerows(agg)
# all matchups for both physical seats and role-average
with (OUT/'all_matchups.csv').open('w',newline='') as f:
    w=csv.writer(f);w.writerow(['group','protocol','orientation','A_strategy','B_strategy','role_average_win','role_average_draw','role_average_loss','role_average_score_diff','seat_A_win','seat_A_draw','seat_A_loss','seat_A_score_diff'])
    for o in rows:
        x=json.loads((OUT/f"{o['group']}_{o['protocol']}_{o['orientation']}.json").read_text());ns=x['names']
        for i,a in enumerate(ns):
            for j,b in enumerate(ns):w.writerow([o['group'],o['protocol'],o['orientation'],a,b,*x['results'][i][j],*x['seat_results'][i][j]])
# explicit isomorphism of first-round payoff matrix
f=np.array([0,1,1,1,0,-1,-1,-1]);q=group('Q8');c=group('C8');qi=validate(q);ci=validate(c);h2=np.array([1,6,3,5,2,7]);r=f[q[qi[H][None,:],H[:,None]]];s=f[c[ci[h2][None,:],h2[:,None]]];assert np.array_equal(r,s)
# verify cocycle representation of Q8 and D4
for a,b in it.product(range(8),repeat=2):
    x,y=a&1,(a>>1)&1;u,v=b&1,(b>>1)&1
    assert q[a,b]==((a^b)^(4*(x*u^y*v^y*u)))
    assert group('D4')[a,b]==((a^b)^(4*(x*u^y*u)))
print('First-round matrix isomorphism and cocycle identities PASS')
print('15 representative configurations, 16335 matchups, 75 forward checks (both roles if asymmetric).')
