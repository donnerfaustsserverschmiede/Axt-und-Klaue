"""Bundle the same photographic assets into the APK and every live-content package.
No remote images are loaded from the game. Fail the release if the required source is missing.
"""
from pathlib import Path
from urllib.request import Request, urlopen
import json
import time
root = Path("public")
root.mkdir(exist_ok=True)
user_agent = "AxtUndKlaue/1.0 (Donnerfaust Interactive; licensed texture bundling)"
def read(url, max_bytes=8*1024*1024):
    req = Request(url, headers={"User-Agent":user_agent})
    with urlopen(req, timeout=25) as r:
        data = r.read(max_bytes + 1)
    if len(data) > max_bytes:
        raise ValueError("asset exceeds limit")
    return data
def poly(slug):
    url = f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{slug}/{slug}_diff_1k.jpg"
    try:
        data=read(url)
        if data[:2] == b"\xff\xd8":
            return data
    except Exception:
        pass
    meta=json.loads(read("https://api.polyhaven.com/files/"+slug))
    diffuse=meta["diff"]["1k"]["jpg"]["url"]
    return read(diffuse)
def save(name, download):
    error=None
    for attempt in range(3):
        try:
            data=download()
            if len(data)<1000 or data[:2]!=b"\xff\xd8" or data[-2:]!=b"\xff\xd9":
                raise ValueError("not a complete JPEG")
            (root/name).write_bytes(data)
            print(f"{name}: {len(data)} bytes")
            return
        except Exception as exc:
            error=exc
            if attempt<2: time.sleep(2)
    raise RuntimeError(f"Unable to obtain licensed texture {name}") from error
save("terrain-grass.jpg",lambda:poly("aerial_grass_rock"))
save("terrain-rock.jpg",lambda:poly("rock_3"))
save("terrain-water.jpg",lambda:read("https://upload.wikimedia.org/wikipedia/commons/5/5e/Ocean_water_surface.jpg"))
