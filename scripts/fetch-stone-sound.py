"""Bundle actual stone-on-stone friction (CC0), selecting steady, non-impact clips.
Source: Bini_trns, Stone scratching over rock (close up), continuously, H6.wav
https://freesound.org/people/Bini_trns/sounds/354100/
Public preview only, no account or API token required. No runtime network.
"""
import base64, json, re, subprocess, tempfile
from pathlib import Path
from urllib.request import urlopen, Request
import numpy as np
from html import unescape
root=Path("public")
source="https://freesound.org/people/Bini_trns/sounds/354100/"
preview="https://cdn.freesound.org/previews/354/354100_6544544-hq.mp3"
headers={"User-Agent":"AxtUndKlaue/1.0 (CC0 game sound asset)"}
def fetch(url,cap):
    with urlopen(Request(url,headers=headers),timeout=15) as f:
        b=f.read(cap+1)
    if len(b)>cap: raise ValueError("Too large")
    return b
urls=[preview,preview.replace("-hq.mp3","-lq.mp3")]
try:
    page=unescape(fetch(source,2_000_000).decode("utf-8","replace"))
    for url in re.findall(r'https?://[^" \n<>]+/previews/354/354100_[0-9]+-(?:hq|lq)\.(?:mp3|ogg)',page):
        if url not in urls: urls.insert(0,url)
except Exception as exc:
    print("Preview metadata unavailable:",exc)
rate=22050
data=None
with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)/"source.mp3"
    for url in urls:
        try:
            p.write_bytes(fetch(url,5_000_000))
            raw=subprocess.check_output(["ffmpeg","-v","error","-i",str(p),"-af","highpass=f=115,lowpass=f=6500","-ac","1","-ar",str(rate),"-f","f32le","-"])
            data=np.frombuffer(raw,dtype="<f4")
            if len(data)<rate*3 or not np.isfinite(data).all():raise ValueError("Invalid source")
            print("Downloaded actual CC0 recording",url)
            break
        except Exception as exc:
            data=None
            print("Preview fetch failed:",exc)
if data is None:
    print("::warning::Real recording unavailable; continuous non-impact friction fallback will be used.")
    (root/"stone-recording.js").write_text("globalThis.AxtStoneRecording=null;\n")
else:
    # Search for sustained sections with uniform energy and no strong transient.
    # Quiet passages and sharp impacts receive low scores. Three disjoint samples.
    n=int(.33*rate); hop=int(.045*rate); block=max(1,int(.012*rate)); candidates=[]
    overall=float(np.sqrt(np.mean(data**2)))
    for i in range(0,len(data)-n,hop):
        a=data[i:i+n];rms=float(np.sqrt(np.mean(a*a)))
        if rms<max(1e-5,overall*.5):continue
        bins=np.array([np.sqrt(np.mean(a[j:j+block]**2)) for j in range(0,n-block+1,block)])
        crest=float(np.max(np.abs(a)))/max(rms,1e-6)
        ratio=float(np.max(bins))/max(float(np.median(bins)),1e-6)
        score=1.6*float(np.std(bins))/max(float(np.mean(bins)),1e-6)+.14*crest+.4*ratio
        candidates.append((score,i))
    chosen=[]
    for _,i in sorted(candidates):
        if all(abs(i-j)>n*2 for j in chosen):chosen.append(i)
        if len(chosen)==3:break
    if not chosen:raise RuntimeError("No sustained stone friction segment")
    pcm=[]
    for i in chosen:
        a=data[i:i+n].copy()
        # Smooth gain correction suppresses minor bumps without adding transients.
        size=int(.019*rate)
        bins=np.array([np.sqrt(np.mean(a[j:min(j+size,n)]**2)) for j in range(0,n,size)])
        target=max(float(np.median(bins)),1e-6)
        gain=np.clip(target/np.maximum(bins,1e-6),.48,1.35)
        a*=np.interp(np.arange(n),np.minimum(np.arange(len(bins))*size+size/2,n-1),gain)
        t=np.arange(n)/rate
        fade=np.clip(np.minimum(t/.037,(.33-t)/.05),0,1)
        a*=fade*fade*(3-2*fade)
        a*=.56/max(float(np.max(np.abs(a))),1e-6)
        pcm.append(base64.b64encode(np.int16(np.clip(a,-1,1)*32767).astype("<i2").tobytes()).decode("ascii"))
    (root/"stone-recording.js").write_text("globalThis.AxtStoneRecording="+json.dumps({"rate":rate,"pcm":pcm},separators=(",",":"))+";\n")
    print("Bundled real stone friction, clip starts (seconds):", [round(i/rate,3) for i in chosen])
