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
bevel=smooth(distance/.19)
gy,gx=np.gradient(bevel)
grass=np.array([.34,.46,.23],np.float32)
shade=(coarse-.5)*.30+(medium-.5)*.20+(fine-.5)*.13
micro=noise(720)
shade+=(micro-.5)*.09
rgb=grass+shade[...,None]*np.array([.8,1,.65])
rock=np.array([.39,.38,.32])+shade[...,None]*.7
sand=np.array([.57,.51,.36])+shade[...,None]*.6
edge=smooth(distance/.30)[...,None]
rgb=rock*(1-edge)+rgb*edge
beach=(smooth((.17-distance)/.13)*smooth((coarse-.36)/.3))[...,None]
rgb=rgb*(1-beach)+sand*beach
river=np.abs(x-(7.5+.48*np.sin(y*1.7)+.20*np.sin(y*3.1)))
stream=(1-smooth((river-.065)/.10))*smooth((y-4.1)/.4)*smooth((10.9-y)/.4)
bank=(1-smooth((river-.13)/.13))*smooth((y-4.1)/.4)*smooth((10.9-y)/.4)
rgb=rgb*(1-bank[...,None]*.7)+np.array([.48,.43,.29])*bank[...,None]*.7
rgb=rgb*(1-stream[...,None])+(np.array([.12,.34,.36])+fine[...,None]*.08)*stream[...,None]
rgb+=np.clip(-gx*1.9-gy*2.4,-.14,.16)[...,None]
alpha=smooth((distance+.012)/.035)
rgba=np.concatenate([np.clip(rgb,0,1),alpha[...,None]],axis=-1)
Image.fromarray(np.uint8(rgba*255),"RGBA").save(root/"terrain-islands.webp",quality=68,method=6,alpha_quality=80)
T=640
u,v=np.meshgrid(np.arange(T,dtype=np.float32)/T,np.arange(T,dtype=np.float32)/T)
waves=np.zeros((T,T),np.float32)
for k in range(24):
    fx=int(rng.integers(1,12));fy=int(rng.integers(5,35))
    waves+=np.sin(2*np.pi*(fx*u+fy*v)+rng.uniform(0,2*np.pi))*rng.uniform(.1,.45)
waves/=max(1.,float(np.max(np.abs(waves))))
lum=.035*waves+.014*np.sin(2*np.pi*(u+v))
crest=np.maximum(0,np.sin(2*np.pi*(3*u+19*v)+waves*4)-.94)*.45
water=np.clip(np.array([.075,.23,.29],np.float32)+lum[...,None]*np.array([.6,.9,1.1],np.float32)+crest[...,None],0,1)
Image.fromarray(np.uint8(water*255),"RGB").save(root/"terrain-sea.png",optimize=True)
for name in ("terrain-grass.jpg","terrain-rock.jpg","terrain-world.jpg","terrain-islands.png","terrain-water.jpg"):
    (root/name).unlink(missing_ok=True)
print("Baked five green Nordic islands; all 225 grid centres checked.")
