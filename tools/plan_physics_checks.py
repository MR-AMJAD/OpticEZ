import numpy as np
from scipy.stats import ncx2
# 1 mirror tilt, 45 deg
d=np.array([1.,0,0]);n=np.array([-1.,1,0])/2**.5;z=np.array([0,0,1.]);h=1e-5
def refl(n):n=n/np.linalg.norm(n);return d-2*(d@n)*n
t=np.cross(z,n)
print('yaw gain',np.linalg.norm(refl(n+h*t)-refl(n))/h,'pitch gain',np.linalg.norm(refl(n+h*z)-refl(n))/h)
# 2 walk
def r(D,a,b):return a*(D+a+b)/((D+a)*(a+b))
for g in [(300,200,800),(300,100,900),(300,500,500),(100,200,800),(600,200,800)]:
  D,a,b=g;a1,a2=3e-3,-5e-3;l=[]
  for i in range(5):
    a1=-a*a2/(D+a);a2=-(D+a+b)*a1/(a+b);l.append(abs(D*a1+a*(a1+a2)))
  b1,b2=3e-3,-5e-3;m=[]
  for i in range(4):
    b1=-(a+b)*b2/(D+a+b); b2=-(D+a)*b1/a; m.append(abs(D*b1+(a+b)*(b1+b2)))
  print(g,'r',round(r(*g),3),'sim',l[2]/l[1],'wrong order',m[2]/m[1],1/r(*g))
q=r(300,200,800);print('rounds 5mm->0.1mm',np.log(50)/np.log(1/q))
# 3 aperture T, and two-pinhole product vs diffraction
lam=633e-9
def T(R,w,dl):return ncx2.cdf(4*R*R/w/w,2,4*dl*dl/w/w) if dl else 1-np.exp(-2*R*R/w/w)
w0=.5e-3;zR=np.pi*w0**2/lam;L=.8;w2=w0*np.sqrt(1+(L/zR)**2);print('zR',zR,'w at P2',w2)
N=2048;W=16e-3;x=(np.arange(N)-N/2)*W/N;X,Y=np.meshgrid(x,x);f=np.fft.fftfreq(N,W/N);FX,FY=np.meshgrid(f,f)
H=np.exp(-1j*np.pi*lam*L*(FX**2+FY**2))
def disc(R,s=8):
  o=(np.arange(s)-s/2+.5)*W/N/s;A=0
  for u in o:
    for v in o:A=A+((X+u)**2+(Y+v)**2<R*R)
  return A/s/s
for R in (.5e-3,.75e-3,1e-3):
  A=disc(R);F0=R*R/lam/L
  for y1,y2 in [(0,0),(.25e-3,0),(.5e-3,0),(.5e-3,.5e-3),(.5e-3,-.5e-3),(1e-3,0),(1e-3,1e-3)]:
    th=(y2-y1)/L
    u=np.sqrt(2/np.pi)/w0*np.exp(-((X-y1)**2+Y**2)/w0**2+2j*np.pi/lam*th*X)
    dA=(W/N)**2;v=u*np.sqrt(A);t1=(abs(v)**2).sum()*dA
    o=np.fft.ifft2(np.fft.fft2(v)*H);t=(abs(o)**2*A).sum()*dA
    print(f'R={R*1e3} F={F0:.2f} y1={y1*1e3} y2={y2*1e3} T1 num {t1:.4f} formula {T(R,w0,abs(y1)):.4f} | total diffr {t:.4f} product {T(R,w0,abs(y1))*T(R,w2,abs(y2)):.4f}')
# 4 4f
P=lambda z:np.array([[1,z],[0,1.]]);Ln=lambda f:np.array([[1,0],[-1/f,1.]])
f1,f2=50.,200.
def M(e1,e2,D):return P(f2+e2)@Ln(f2)@P(f1+f2+D)@Ln(f1)@P(f1+e1)
for e in [(0,0,0),(1,0,0),(0,10,0),(0,0,5),(1,10,0)]:
  m=M(*e);print('4f',e,m.round(5).tolist(),'B pred',-(f2/f1)*e[0]-(f1/f2)*e[1],'C pred',e[2]/f1/f2)
# telescope: R_out for lens spacing error
D=2.;m=Ln(f2)@P(f1+f2+D)@Ln(f1);print('Rout',m[0,0]/m[1,0],'pred',-f2*f2/D)
# fiber
wf=2.15e-6;fl=11e-3
print('fiber: 1/e shift um',wf*1e6,'beam angle at lens urad',wf/fl*1e6,'1/e angle mrad',lam/np.pi/wf*1e3,'beam offset mm',lam/np.pi/wf*fl*1e3,'zR um',np.pi*wf**2/lam*1e6)
# overlap numeric check
x=np.linspace(-15e-6,15e-6,4001);g=lambda x:np.exp(-x*x/wf**2);k=2*np.pi/lam
for s,a in((1e-6,0),(0,.04),(1e-6,.04)):
  o=abs(np.sum(g(x)*g(x-s)*np.exp(1j*k*a*x)))**2/np.sum(g(x)**2)**2
  print('eta',o,np.exp(-(s/wf)**2-(np.pi*wf*a/lam)**2))
