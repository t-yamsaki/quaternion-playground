import json,numpy as np
import adaptive as a
TV=[]; changes=[]; used=[]; logloss=[]
for b in a.MODELS:
 w=np.ones(1);tv=[];ch=[];usage=[];prev=None;ll=[]
 for t in range(a.T):
  n=6-t; z=a.CHO['Bayes-Plan'][t]; pol=a.HP['Bayes-Plan'][t]; tv.append(float(w@(np.abs(pol-a.HP['Prior-Plan'][t]).sum(axis=1)/2)));usage.append(w@z)
  if prev is not None:ch.append(float(w@(1-(prev*z).sum(axis=1))))
  modes=np.stack([a.HP[m][t] for m in a.MODES],axis=1);post=np.divide(z[:,:,None]*modes,pol[:,None,:],out=np.zeros_like(modes),where=pol[:,None,:]>0)
  prev=np.repeat(post.transpose(0,2,1)[:,:,None,:],n,axis=2).reshape(-1,len(a.MODES))
  true=a.HP[b][t][a.HW[t]]; pred=np.stack([a.PM[m][t][a.W[t][a.HS[t]]] for m in a.MODELS],axis=1)
  p=np.einsum('hm,hmj->hj',a.B[t],pred); p0=pred.mean(axis=1)
  ll.append([float(w@(-np.sum(true*np.log(q),axis=1))) for q in [p0,p]])
  w=(w[:,None,None]*pol[:,:,None]*true[:,None,:]).ravel()
 TV.append(tv);changes.append(ch);used.append(usage);logloss.append(ll)
assert all(np.allclose(a.P[m][0],1/6) for m in a.MODELS)
metrics=dict(action_tv_by_round=np.mean(TV,axis=0).tolist(),mode_switch_probability=np.mean(changes,axis=0).tolist(),mode_usage=np.mean(used,axis=0).tolist(),logloss_prior_bayes=np.mean(logloss,axis=0).tolist())
(a.OUT/'mode_metrics.json').write_text(json.dumps(metrics,indent=2));print(json.dumps(metrics,indent=2))
