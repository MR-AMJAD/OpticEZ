"""Independent 2-D field integral and Level 7 incident/return power tests."""
from pathlib import Path
import math, subprocess, json
import numpy as np
from scipy.integrate import quad_vec
root=Path(__file__).resolve().parents[1]
js="""
const AT=global.AT=require('./tests/engine_node.js');
require('./src/ui/facet_return.js');
const {read,calculate}=AT.facetReturn, rows=[],assert=require('assert/strict');
const R=(.45/2.45)**2;
function near(x,y){assert.ok(Math.abs(x-y)<2e-14,JSON.stringify([x,y]));}
for(const beam of AT.opticsChoices.beam)for(const lambda of AT.opticsChoices.lambda)for(const coupler of AT.opticsChoices.coupler){
  const b=AT.createBench({level:7,difficulty:'guided',seed:43,optics:{...AT.opticsDefault,lambda,beam,coupler}});
  const cfg=b.cfg, P=b.laserPower();
  assert.equal(cfg.fiber.f,coupler);assert.equal(lambda,cfg.laser.lambda);
  const before=JSON.stringify(b.state());
  for(const coated of [false,true])for(const iso of [false,true]){
    const p=read(b,coated,iso),r=coated?.001:R;
    near(p.incident,P);near(p.reflected,P*r);
    near(p.guided,b.face(1).power*(1-r));
    near(p.returned,read(b,coated,false).returned*(iso?.001:1));
    assert.ok(p.returned<=p.reflected && p.reflected+p.guided<=P+1e-16);
  }
  assert.equal(JSON.stringify(b.state()),before);
  b.setBlocked(true);for(const k of ['incident','reflected','guided','returned'])assert.equal(read(b,false,false)[k],0);
  b.setBlocked(false);b.setCard(.1);assert.equal(read(b,false,false).reflected,0);
  b.setCard(null);b.setLaser('full');near(read(b,false,false).reflected,b.laserPower()*R);
  for(const phase of ['initial','aligned']){
    if(phase==='aligned') AT.expert.play(b,'right',1500);
    const [x,y,u,v,z]=b.values(),D=b.lay.sM2-b.lay.sM1,L=cfg.fiber.at;
    const ang=(a,c)=>a+c-(D*a+L*(a+c))/coupler;
    rows.push([lambda,cfg.laser.waist,b.lay.sM2+L,coupler,z,ang(x,u),ang(y,v),read(b,false,false).overlap]);
  }
}
near(calculate(1,1,633e-9,2e-6,Infinity,0,false,false).returned,R);
near(calculate(1,1,633e-9,2e-6,Infinity,0,true,true).returned,1e-6);
console.log(JSON.stringify(rows));
"""
rows=json.loads(subprocess.check_output(['node','-e',js],cwd=root))
assert len(rows)==72
errors=[]
for wavelength,w0,s,f,z,ax,ay,expected in rows:
    # Direct ABCD matrix for free propagation, thin lens, and final propagation.
    mat=np.array([[1,f+z],[0,1]])@np.array([[1,0],[-1/f,1]])@np.array([[1,s],[0,1]])
    q0=1j*math.pi*w0**2/wavelength
    q=(mat[0,0]*q0+mat[0,1])/(mat[1,0]*q0+mat[1,1])
    inv=1/q
    w=math.sqrt(-wavelength/(math.pi*inv.imag))
    def field(t):
        phase=2*math.pi/wavelength*(np.array([ax,ay])*w*t+inv.real*(w*t)**2/2)
        return np.exp(-2*t*t+2j*phase)*math.sqrt(2/math.pi)
    amplitudes,err=quad_vec(field,-6,6,epsabs=1e-11,epsrel=1e-10)
    assert err<1e-8
    errors.append(abs(abs(np.prod(amplitudes))**2-expected))
assert max(errors)<1e-9,max(errors)
print('36 optical configurations, power balance, block, card, coating, isolation, unchanged state passed')
print('72 numerical field comparisons passed. Maximum absolute fraction error',max(errors))
print('Bare normal-incidence reflectance',(.45/2.45)**2)

