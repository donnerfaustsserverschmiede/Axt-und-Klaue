import hashlib,json,os,re,zipfile
from pathlib import Path
run=int(os.environ["GITHUB_RUN_NUMBER"])
attempt=int(os.environ["GITHUB_RUN_ATTEMPT"])
assert run>0 and 0<attempt<1000
revision=run*1000+attempt
root=Path("public")
out=Path("dist")
out.mkdir(exist_ok=True)
match=re.search(r"(ALPHA|BETA) (\d+\.\d+(?:\.\d+)?)"," ".join((root/"index.html").read_text().split()))
assert match, "Version missing"
version=match.group(2)+"-"+match.group(1).lower()
meta={"app":"axt-und-klaue","protocol":1,"revision":revision,"version":version}
(root/"content-version.json").write_text(json.dumps(meta))
required={"index.html","api-transport.js","style.css","engine.js","app.js","menu.js","board3d.js","sound.js","stone-recording.js","ai.js","progress.js","hero-menu.webp","storm-sea.svg","content-version.json","nordic-atlas.webp","news.js","news-banner.webp","profile-view.js","profile-hall.webp","collection-view.js","cosmetic-avatar-raven.webp","cosmetic-avatar-wolf.webp","cosmetic-banner-dragon.webp","cosmetic-banner-rune.webp","cosmetic-banner-shield.webp","cosmetic-frame-jarl.webp","cosmetic-frame-rune.webp","cosmetic-frame-shield.webp","cosmetics.js","merchant-hall.webp","merchant.js","clan-rules.js","clan-view.js","clan-hall.webp","beta-view.js","chat-view.js","player-card.js","moderation-view.js","pc-app.js","tutorial-rules.js","tutorial-view.js"}
files=sorted(p for p in root.iterdir() if p.name not in {"pc-icon-192.png","pc-icon-512.png","pc-manifest.json","pc-sw.js"})
assert required<={p.name for p in files}
assert len(files)<=150
total=0
asset=f"content-{revision}.zip"
with zipfile.ZipFile(out/asset,"w",compression=zipfile.ZIP_DEFLATED) as z:
    for p in files:
        assert p.is_file() and not p.is_symlink() and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,100}\.(html|css|js|json|svg|webp|png|jpg|jpeg|woff2|ogg|mp3)",p.name),p
        total+=p.stat().st_size
        assert total<=48*1024*1024
        z.write(p,p.name)
data=(out/asset).read_bytes()
assert 0<len(data)<=24*1024*1024
(out/"content.json").write_text(json.dumps({**meta,"asset":asset,"size":len(data),"sha256":hashlib.sha256(data).hexdigest()}))
print(f"Content package {revision}: {len(data)} bytes")
