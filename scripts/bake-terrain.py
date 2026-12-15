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
grass=np.array([.42,.51,.22],np.float32)
shade=(coarse-.5)*.46+(medium-.5)*.28+(fine-.5)*.18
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
# Periodic multi-scale ocean surface. Distorted wave groups avoid linear repeating bands.
T=640
u,v=np.meshgrid(np.arange(T,dtype=np.float32)/T,np.arange(T,dtype=np.float32)/T)
def periodic_noise(lo,hi,octaves):
    result=np.zeros((T,T),np.float32)
    for _ in range(octaves):
        fx,fy=rng.integers(lo,hi+1,2)
        fx*=rng.choice([-1,1]);fy*=rng.choice([-1,1])
        result+=np.cos(2*np.pi*(fx*u+fy*v)+rng.uniform(0,2*np.pi))
    return result/np.sqrt(octaves)
warp=periodic_noise(1,5,12)
swell=periodic_noise(2,8,24)
waves=np.zeros((T,T),np.float32)
for k in range(32):
    fx=int(rng.integers(-15,16));fy=int(rng.integers(10,55))
    waves+=np.sin(2*np.pi*(fx*u+fy*v)+.8*warp+rng.uniform(0,2*np.pi))*rng.uniform(.12,.48)
waves/=max(.1,float(np.std(waves)))
ripple=periodic_noise(24,105,22)
height=waves+.22*ripple
slope=(np.roll(height,1,axis=0)-np.roll(height,-1,axis=0))*.85+(np.roll(height,1,axis=1)-np.roll(height,-1,axis=1))*.35
reflection=np.clip(slope,-1.7,1.7)*.035+np.maximum(0,slope-.58)**1.35*.085
foam=np.clip((waves-1.6)*.14,0,.17)*np.clip((swell+.55),0,1)*np.clip(.65+ripple*.5,0,1)
water=np.array([.065,.19,.28],np.float32)+swell[...,None]*np.array([.016,.031,.042])+reflection[...,None]*np.array([.7,.95,1.05])+foam[...,None]*np.array([.65,.85,.85])
Image.fromarray(np.uint8(np.clip(water,0,1)*255),"RGB").quantize(colors=128,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).save(root/"terrain-sea.png",optimize=True)
for name in ("terrain-grass.jpg","terrain-rock.jpg","terrain-world.jpg","terrain-islands.png","terrain-water.jpg"):
    (root/name).unlink(missing_ok=True)
print("Baked five green Nordic islands; all 225 grid centres checked.")
