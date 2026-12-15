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
    radial=1+.08*np.sin(3*theta+phase)+.055*np.cos(5*theta-phase)+.025*np.sin(8*theta+phase)
    d=(radial-(np.abs(u)**s["p"]+np.abs(v)**s["p"])**(1/s["p"]))*min(s["rx"],s["ry"])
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
# Photographic sea, tonal depth, translucent shallow shelf and broken foam.
water=tex("terrain-water.jpg",2,True)
lum=water@np.array([.2126,.7152,.0722],dtype=np.float32)
sea=np.stack([.07+.22*lum,.20+.34*lum,.29+.39*lum],axis=-1)
shelf=np.exp(-np.maximum(-distance,0)*5)*(1-land)
sea=sea*(1-shelf[...,None]*.46)+np.array([.23,.52,.52],np.float32)*shelf[...,None]*.46
foam=np.exp(-((distance+.055+(fine-.5)*.07)/.045)**2)*(1-land)*(.25+.55*detail)
sea=sea*(1-foam[...,None]*.75)+np.array([.82,.91,.86],np.float32)*foam[...,None]*.75
grass=tex("terrain-grass.jpg",3);stone=tex("terrain-rock.jpg",3)
# Retain the photograph's variation with a restrained natural colour balance.
grass=np.clip(grass*np.array([.84,.93,.76],np.float32)+.025,0,1)
stone=np.clip(stone*np.array([.93,.96,.96],np.float32)+.015,0,1)
ground=grass*(1-rock[...,None])+stone*rock[...,None]
# Relief lighting with an oblique sun, subtle ridges and coastal shadows.
gy,gx=np.gradient(height+.018*fine*land)
shade=np.clip(.92-11*gx-15*gy+.14*coarse,.50,1.24)
ground=np.clip(ground*shade[...,None],0,1)
shadow=np.roll(np.roll(height,6,axis=0),7,axis=1)*(1-land)
sea*=1-np.clip(shadow[...,None]*.6,0,.35)
image=sea*(1-land[...,None])+ground*land[...,None]
Image.fromarray(np.uint8(np.clip(image,0,1)*255),"RGB").save(root/"terrain-world.jpg",quality=92,optimize=True)
print("Baked terrain-world.jpg, three independently shaped islands; all 225 cell centres checked.")
