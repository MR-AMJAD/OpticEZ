# beam walk with overshoot k on far-pinhole step: y1 at P1, y2 at P2 errors
D,a,b=300.,200.,800.
def run(k,n=4):
  a1,a2=3e-3,-5e-3;out=[]
  for i in range(n):
    a1=-a*a2/(D+a)                       # M1 centres P1
    y2=D*a1+(a+b)*(a1+a2)                # error at P2
    a2=a2-k*y2/(a+b)                     # M2 moves y2 by -k*y2
    a1=-a*a2/(D+a); y2=D*a1+(a+b)*(a1+a2)
    out.append(abs(y2))
  return out
r=a*(D+a+b)/((D+a)*(a+b))
for k in (1,1/(1-r),1.5): print(k,run(k))
