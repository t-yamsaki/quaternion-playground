import numpy as np,json
from explore import extra,build,OUT
from phase5_reference import M
vec=np.vstack([np.eye(4,dtype=int),-np.eye(4,dtype=int)])
for a in range(8):
 for b in range(8):
  x,y=vec[a],vec[b]; q=np.r_[x[0]*y[0]-x[1:]@y[1:],x[0]*y[1:]+y[0]*x[1:]+np.cross(x[1:],y[1:])]; assert np.array_equal(q,vec[M[a,b]])
S,N,R,W,Q=build(5);P=extra(S,N,R,W,Q,5); D=json.loads((OUT/'explore_5.json').read_text()); n=D['names']
for a,b in [('Net','Second-best'),('Second-best','Read-safe'),('Read-safe','Net'),('Read-strike','Safe'),('Safe','Shift-axis'),('Shift-axis','Second-best'),('Second-best','Read-strike'),('Random','Random')]:
 v=np.ones(1)
 for t in range(5):
  mass=v[:,None,None]*P[a][t][:,:,None]*P[b][t][W[t]][:,None,:]
  v=np.bincount(N[t].ravel(),weights=mass.ravel(),minlength=len(S[t+1]))
 d=np.array([s[3] for s in S[-1]]); got=[v[d>0].sum(),v[d==0].sum(),v[d<0].sum(),v@d]; assert np.allclose(got,D['results'][n.index(a)][n.index(b)],atol=1e-12,rtol=0)
 print(a,b,got)
print('independent forward propagation and quaternion vector check passed')
