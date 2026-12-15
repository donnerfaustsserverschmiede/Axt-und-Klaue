"""Bake a continuous terrain photo composite, with irregular relief and coastlines.
The continuous island contours define land independently of grid cells;
the game samples those contours at cell centres. Uses existing CC0/gemeinfrei photographic inputs.
"""
from pathlib import Path
import subprocess, json
import numpy as np
from PIL import Image, ImageFilter
N=1800
root=Path("public")
rng=np.random.default_rng(20261215)
x,y=np.meshgrid(np.linspace(-2.5,17.5,N,endpoint=False,dtype=np.float32),np.linspace(-2.5,17.5,N,endpoint=False,dtype=np.float32))
def noise(res):
    p=Image.fromarray(rng.integers(0,256,(res,res),dtype=np.uint8))
    return np.asarray(p.resize((N,N),Image.Resampling.BICUBIC),dtype=np.float32)/255
def smooth(v):
    v=np.clip(v,0,1)
    return v*v*(3-2*v)
def tex(name, repeats=2, water=False):
    im=Image.open(root/name).convert("RGB")
    if water:
        w,h=im.size
        im=im.crop((0,int(.67*h),w,h))
    side=int(np.ceil(N/repeats))
    tile=im.resize((side,side),Image.Resampling.LANCZOS)
    canvas=Image.new("RGB",(N,N))
    for j in range(repeats):
        for i in range(repeats):
            v=tile
            if i%2:v=v.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if j%2:v=v.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            canvas.paste(v,(i*side,j*side))
    return np.asarray(canvas,dtype=np.float32)/255
# World-first geometry: use the exact free-form island definitions from the JS engine.
world=json.loads(subprocess.check_output(["node","-e",'const E=require("./public/engine.js"); console.log(JSON.stringify({islands:E.islands,mask:Array.from({length:15},(_,y)=>Array.from({length:15},(_,x)=>E.land(x,y)))}))'],text=True))
coarse=noise(19); fine=noise(83); detail=noise(310)
land=np.zeros((N,N),np.float32); height=np.zeros_like(land);rock=np.zeros_like(land);distance=np.full_like(land,-30)
for s in world["islands"]:
    u=(x-s["cx"])/s["rx"];v=(y-s["cy"])/s["ry"]
    theta=np.arctan2(v,u);phase=s["phase"]
    radial=1+.025*np.sin(3*theta+phase)+.018*np.cos(5*theta-phase)+.012*np.sin(8*theta+phase)
    d=(radial-(np.abs(u)**s["p"]+np.abs(v)**s["p"])**(1/s["p"]))*min(s["rx"],s["ry"])
    if s.get("shape"):
        dx=x-s["cx"];dy=y-s["cy"];t=np.arctan2(dy,dx)
        if s["shape"]=="dragon":
            bay=np.arctan2(np.sin(t-.36),np.cos(t-.36))/.24
            cape=np.arctan2(np.sin(t-1.10),np.cos(t-1.10))/.25
            r=2.87+.30*np.cos(4*t)+.095*np.sin(3*t+4.6)+.055*np.cos(5*t-.7)+.035*np.sin(7*t+2)-.32*np.exp(-bay**2)+.13*np.exp(-cape**2)
        else:
            r=1.63+.13*np.cos(4*t)+.055*np.sin(3*t+phase)+.035*np.cos(5*t-phase)
        d=r-np.hypot(dx,dy)
    distance=np.maximum(distance,d)
    mask=smooth((d+.012)/.035)
    interior=smooth(d/.65)
    relief=mask*(.16+interior*(.17+.28*coarse+.10*fine))
    height=np.maximum(height,relief)
    land=np.maximum(land,mask)
    rock=np.maximum(rock,mask*np.clip(s["rock"]+(1-interior)*.8+(fine-.5)*.5,0,1))
for j in range(15):
    for i in range(15):
        assert bool(distance[int((j+3)*N/20),int((i+3)*N/20)]>0)==world["mask"][j][i],(i,j)
# Calm, periodic water surface, with very small ripples rather than mirrored storm waves.
# Integer Fourier modes make the tile seamless in both directions. No photo repetition seams.
T=640
u,v=np.meshgrid(np.arange(T,dtype=np.float32)/T,np.arange(T,dtype=np.float32)/T)
waves=np.zeros((T,T),np.float32)
for k in range(32):
    fx=int(rng.integers(1,12));fy=int(rng.integers(5,35))
    waves+=np.sin(2*np.pi*(fx*u+fy*v)+rng.uniform(0,2*np.pi))*rng.uniform(.1,.45)
waves/=max(1.,float(np.max(np.abs(waves))))
slow=.55*np.sin(2*np.pi*(u+v))+.25*np.cos(2*np.pi*(2*u-v))
lum=.017*waves+.012*slow
water=np.clip(np.array([.165,.326,.388],np.float32)+lum[...,None]*np.array([.7,1.,1.1],np.float32),0,1)
Image.fromarray(np.uint8(water*255),"RGB").save(root/"terrain-sea.png",optimize=True)
# Transparent coastal shelf and faint foam; the open water is not baked into the island image.
shelf=np.exp(-np.maximum(-distance,0)*5)*(1-land)*.38
foam=np.exp(-((distance+.045+(fine-.5)*.045)/.034)**2)*(1-land)*(.08+.17*detail)
grass=tex("terrain-grass.jpg",3);stone=tex("terrain-rock.jpg",3)
# Retain the photograph's variation with a restrained natural colour balance.
grass=np.clip(grass*np.array([.84,.93,.76],np.float32)+.025,0,1)
stone=np.clip(stone*np.array([.93,.96,.96],np.float32)+.015,0,1)
ground=grass*(1-rock[...,None])+stone*rock[...,None]
# Relief lighting with an oblique sun, subtle ridges and coastal shadows.
gy,gx=np.gradient(height+.018*fine*land)
shade=np.clip(.92-11*gx-15*gy+.14*coarse,.50,1.24)
ground=np.clip(ground*shade[...,None],0,1)
# Composite the alpha layer in premultiplied form, then unpremultiply for PNG.
shadow=np.roll(np.roll(height,6,axis=0),7,axis=1)*(1-land)*.18
rgb=np.zeros((N,N,3),np.float32); alpha=np.zeros((N,N),np.float32)
def over(c,a):
    global rgb,alpha
    a=np.clip(a,0,1)
    rgb=rgb*(1-a[...,None])+np.asarray(c,dtype=np.float32)*a[...,None]
    alpha=alpha*(1-a)+a
over([.10,.19,.23],shadow)
over([.29,.50,.48],shelf)
over([.76,.86,.81],foam)
over(ground,land)
rgb=np.divide(rgb,alpha[...,None],out=np.zeros_like(rgb),where=alpha[...,None]>1e-6)
rgba=np.concatenate([rgb,alpha[...,None]],axis=-1)
Image.fromarray(np.uint8(np.clip(rgba,0,1)*255),"RGBA").save(root/"terrain-islands.webp",quality=78,method=6,alpha_quality=75)
# Source photographs are build inputs, not runtime assets.
for name in ("terrain-grass.jpg","terrain-rock.jpg","terrain-world.jpg","terrain-islands.png","terrain-water.jpg"):
    (root/name).unlink(missing_ok=True)
print("Baked five original islands and seamless calm sea; all 225 cell centres checked.")
