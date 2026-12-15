"""Carved slate top texture, independent of the grid."""
from pathlib import Path
import subprocess,json
import numpy as np
from PIL import Image
N=1440
root=Path("public")
rng=np.random.default_rng(20261216)
x,y=np.meshgrid(np.linspace(-2.5,17.5,N,endpoint=False,dtype=np.float32),np.linspace(-2.5,17.5,N,endpoint=False,dtype=np.float32))
def noise(res):
    p=Image.fromarray(rng.integers(0,256,(res,res),dtype=np.uint8))
    return np.asarray(p.resize((N,N),Image.Resampling.BICUBIC),dtype=np.float32)/255
def smooth(v):
    v=np.clip(v,0,1)
    return v*v*(3-2*v)
world=json.loads(subprocess.check_output(["node","-e",'const E=require("./public/engine.js"); console.log(JSON.stringify({islands:E.islands,mask:Array.from({length:15},(_,y)=>Array.from({length:15},(_,x)=>E.land(x,y)))}))'],text=True))
distance=np.full((N,N),-30,dtype=np.float32)
for s in world["islands"]:
    u=(x-s["cx"])/s["rx"];v=(y-s["cy"])/s["ry"]
    t=np.arctan2(v,u)-s["rotation"]
    if s.get("central"):
        r=1+.07*np.cos(4*t+.8)+.035*np.sin(6*t+1.6)+.025*np.cos(10*t-.7)
    else:
        phase=s["phase"]
        r=1+.07*np.sin(3*t+phase)+.045*np.cos(5*t-phase)+.025*np.sin(8*t+phase)
    d=(r-(np.abs(u)**s["p"]+np.abs(v)**s["p"])**(1/s["p"]))*min(s["rx"],s["ry"])
    distance=np.maximum(distance,d)
for j in range(15):
    for i in range(15):
        assert bool(distance[int((j+3)*N/20),int((i+3)*N/20)]>0)==world["mask"][j][i],(i,j)
coarse=noise(18);medium=noise(76);fine=noise(260)
strata=np.sin((x*.65+y*1.8+coarse*.85)*18)
vein=np.exp(-((np.sin(x*2.7+y*1.3+coarse*4.3))/.055)**2)
bevel=smooth(distance/.19)
gy,gx=np.gradient(bevel)
lum=.50+.12*(coarse-.5)+.095*(medium-.5)+.065*(fine-.5)+.018*strata-.045*vein
lum=lum*(.76+.24*bevel)+np.clip(-gx*1.9-gy*2.4,-.14,.16)
rgb=np.stack([lum*.94,lum*.98,lum*1.045],axis=-1)
alpha=smooth((distance+.012)/.035)
rgba=np.concatenate([np.clip(rgb,0,1),alpha[...,None]],axis=-1)
Image.fromarray(np.uint8(rgba*255),"RGBA").save(root/"terrain-islands.webp",quality=76,method=6,alpha_quality=80)
T=640
u,v=np.meshgrid(np.arange(T,dtype=np.float32)/T,np.arange(T,dtype=np.float32)/T)
waves=np.zeros((T,T),np.float32)
for k in range(24):
    fx=int(rng.integers(1,12));fy=int(rng.integers(5,35))
    waves+=np.sin(2*np.pi*(fx*u+fy*v)+rng.uniform(0,2*np.pi))*rng.uniform(.1,.45)
waves/=max(1.,float(np.max(np.abs(waves))))
lum=.012*waves+.009*np.sin(2*np.pi*(u+v))
water=np.clip(np.array([.094,.166,.268],np.float32)+lum[...,None]*np.array([.6,.9,1.1],np.float32),0,1)
Image.fromarray(np.uint8(water*255),"RGB").save(root/"terrain-sea.png",optimize=True)
for name in ("terrain-grass.jpg","terrain-rock.jpg","terrain-world.jpg","terrain-islands.png","terrain-water.jpg"):
    (root/name).unlink(missing_ok=True)
print("Baked five carved slate islands; all 225 grid centres checked.")
