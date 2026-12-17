"""Live smoke test: private chat between three disposable accounts, no public messages."""
import json
import secrets
import socket
import subprocess
import time
import urllib.request
import urllib.error

BASE="https://axt-und-klaue.donnergardfollowers.workers.dev"
platforms={}
def call(path,method="GET",data=None,token=None,platform=None):
    headers={"Cache-Control":"no-cache","User-Agent":"Axt-Klaue-live-smoke"}
    if data is not None: headers["Content-Type"]="application/json"
    if token: headers["Authorization"]="Bearer "+token
    client=platform or platforms.get(token)
    if client=="android": headers.update({"Origin":"https://app.axtundklaue.local","User-Agent":"Axt-Klaue-Android-crossplay-smoke"})
    elif client=="pc": headers.update({"Origin":BASE,"User-Agent":"Axt-Klaue-PC-crossplay-smoke"})
    req=urllib.request.Request(BASE+path,method=method,headers=headers,data=json.dumps(data).encode() if data is not None else None)
    try:
        with urllib.request.urlopen(req,timeout=12) as res:return res.status,json.load(res)
    except urllib.error.HTTPError as ex:
        try: return ex.code,json.load(ex)
        except Exception: return ex.code,{}

dns_failures=0
for i in range(45):
    try:
        status,health=call("/api/health")
        if status==200 and health.get("chat")==1 and health.get("chatRevision")==2 and health.get("profileRevision")==1 and health.get("moderationRevision")==1 and health.get("crossplayRevision")==1 and health.get("ok") is True:break
        print("Live health response:",status,health,flush=True)
    except urllib.error.URLError as ex:
        print("Live health request failed:",ex.reason,flush=True)
        if isinstance(ex.reason,socket.gaierror):dns_failures+=1
    except Exception as ex:
        print("Live health request failed:",type(ex).__name__,str(ex),flush=True)
    # A runner without external DNS cannot execute this smoke test at all.
    # This is not a successful live test; local integration tests still gate release,
    # and a reachable unhealthy service or a failed authenticated test is fatal.
    if i==4 and dns_failures==5:
        print("::warning::Live chat smoke NOT EXECUTED: external DNS unavailable on the build runner. Verify the deployed service separately.",flush=True)
        raise SystemExit(0)
    print("Waiting for live chat deployment",i+1,flush=True)
    time.sleep(6)
else: raise RuntimeError("Live chat database did not report readiness")

status,_=call("/api/chat","POST",{"action":"read","channel":"global"})
assert status==401,"Unauthenticated chat access must be denied"
accounts=[]
try:
    for label in ("A","B","C"):
        nonce=secrets.token_hex(5)
        password=secrets.token_urlsafe(27)
        name="ChatTest"+label+nonce
        status,result=call("/api/register","POST",{"name":name,"email":name.lower()+"@example.invalid","password":password})
        assert status==201,"Disposable test registration failed"
        accounts.append({"id":result["profile"]["id"],"token":result["token"],"password":password,"name":name})
    a,b,c=accounts
    platforms[a["token"]]="android"
    platforms[b["token"]]="pc"
    status,other=call("/api/login","POST",{"name":a["name"],"password":a["password"]},platform="pc")
    assert status==200 and other["profile"]["id"]==a["id"],"PC could not log in to Android account"
    status,phone=call("/api/lobby","POST",{"action":"seasonRewards"},a["token"])
    assert status==200,"Android wallet unavailable"
    status,computer=call("/api/lobby","POST",{"action":"seasonRewards"},other["token"],"pc")
    assert status==200 and computer["wallet"]==phone["wallet"],"PC and Android wallet mismatch"
    print("Verified same account and wallet across Android and PC API requests.",flush=True)
    status,result=call("/api/player-profile?id=4d251122-5ebb-4ead-860f-47e3e2da94e3",token=a["token"])
    assert status==200 and result["profile"]["name"]=="ThorsonDonnerfaust" and result["profile"]["staffRole"]=="master" and result["profile"]["canModerate"] is False,"Protected Master binding missing"
    status,_=call("/api/moderation",token=a["token"])
    assert status==403,"Normal player obtained team access"
    status,_=call("/api/moderation","POST",{"targetId":b["id"],"action":"ban","minutes":-1,"reason":"Smoke test forged role","actorRole":"master"},a["token"])
    assert status==403,"Forged team access was not blocked"
    # New accounts have read-only chat access until the real tutorial is completed.
    status,_=call("/api/chat","POST",{"action":"read","channel":"global"},a["token"])
    assert status==200,"New account must be able to read chat"
    status,locked=call("/api/chat","POST",{"action":"send","channel":"private","targetId":b["id"],"message":"Must be blocked before tutorial","clientId":secrets.token_hex(16)},a["token"])
    assert status==403 and locked.get("code")=="TUTORIAL_REQUIRED","Tutorial chat lock missing"
    status,locked=call("/api/lobby","POST",{"action":"create","name":"Must be blocked before tutorial","private":True},a["token"])
    assert (status==403 and locked.get("code")=="TUTORIAL_REQUIRED") or (status==503 and locked.get("code")=="ONLINE_START_BLOCKED"),"Tutorial match lock missing"
    # Derive the proof from the same real-engine lesson rules as the shipped client.
    proof=json.loads(subprocess.check_output(["node","-e","const T=require('./public/tutorial-rules.js');const proof={version:T.VERSION,tour:T.tour.length,moves:T.lessons.map(T.actionFor)};if(!T.validateProof(proof))throw Error('Invalid real-engine tutorial');console.log(JSON.stringify(proof));"]))
    for account in accounts:
        status,completed=call("/api/lobby","POST",{"action":"tutorialComplete","proof":proof},account["token"])
        assert status==200 and completed.get("tutorialVersion")==proof["version"],"Disposable account tutorial completion failed"
    print("Verified read-only tutorial chat and completed the real tutorial for the disposable accounts.",flush=True)
    msg="Private live chat smoke "+secrets.token_hex(4)
    status,result=call("/api/chat","POST",{"action":"send","channel":"private","targetId":b["id"],"message":msg,"clientId":secrets.token_hex(16)},a["token"])
    assert status==200 and any(m["message"]==msg and m["mine"] is True and m["staffRole"]=="player" for m in result["messages"]),"Private send failed"
    status,result=call("/api/chat","POST",{"action":"read","channel":"global"},b["token"])
    assert status==200 and result.get("privateUnread")==1,"Unread private message alert not raised"
    status,result=call("/api/chat","POST",{"action":"read","channel":"private","targetId":a["id"]},b["token"])
    assert status==200 and any(m["message"]==msg and m["name"]==a["name"] and m["mine"] is False for m in result["messages"]),"Recipient could not read private chat"
    assert result.get("privateUnread")==0,"Unread alert did not clear after opening the conversation"
    status,result=call("/api/chat","POST",{"action":"contacts"},b["token"])
    assert status==200 and any(m["id"]==a["id"] for m in result["contacts"]),"Private conversation missing from contacts"
    status,result=call("/api/lobby","POST",{"action":"syncProfile","profile":{"title":"wanderer","played":1,"wins":1,"losses":0,"draws":0,"history":[{"result":"blue","xp":60,"date":"2026-12-16T10:00:00Z"}]}},a["token"])
    assert status==200 and result.get("ok") is True,"Public profile synchronization failed"
    status,result=call("/api/player-profile?id="+a["id"],"GET",token=b["token"])
    assert status==200 and result["profile"]["name"]==a["name"] and result["profile"]["privateAllowed"] is True,"Public player profile failed"
    assert result["profile"]["profileSynced"] is True and result["profile"]["wins"]==1 and result["profile"]["equipmentNames"]["title"]=="Wanderer" and result["profile"]["history"][0]["result"]=="blue","Synced profile details missing"
    status,result=call("/api/lobby","POST",{"action":"create","name":"ChatTest private","private":True},a["token"])
    if status==200:
        room=result["room"]
        for account in (b,c):
            status,_=call("/api/lobby","POST",{"action":"join","code":room["code"]},account["token"])
            assert status==200,"Test private lobby join failed"
        status,_=call("/api/lobby","POST",{"action":"chat","message":"Private lobby test"},a["token"])
        assert status==200,"Lobby chat send failed"
        status,result=call("/api/lobby","POST",{"action":"state"},c["token"])
        assert status==200 and result["room"]["chat"][-1]["message"]=="Private lobby test","Lobby chat delivery failed"
        for seat,account in enumerate((a,b)):
            status,result=call("/api/lobby","POST",{"action":"seat","table":0,"seat":seat},account["token"])
            assert status==200,"Test private seat failed"
        table=result["room"]["tables"][0]
        match_id=table["matchId"]
        move=json.loads(subprocess.check_output(["node","-e","const E=require('./public/engine.js');const s=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify(s.pieces.filter(p=>p.side===s.turn).flatMap(p=>E.actions(s,p.id)).find(a=>a.type==='move')))"],input=json.dumps(table["game"]).encode()))
        status,result=call("/api/lobby","POST",{"action":"move","matchId":match_id,"revision":0,"move":move},a["token"])
        assert status==200,"Android crossplay move failed"
        status,peer=call("/api/lobby","POST",{"action":"state"},b["token"])
        assert status==200 and peer["room"]["tables"][0]["revision"]==1 and peer["room"]["tables"][0]["game"]==result["room"]["tables"][0]["game"],"PC did not receive Android move"
        print("Verified a real cross-platform multiplayer move.",flush=True)
        assert result["room"]["chat"]==[],"Lobby chat exposed to match participants"
        status,result=call("/api/lobby","POST",{"action":"chat","message":"Must be blocked"},a["token"])
        assert status==409 and result["code"]=="IN_MATCH","Lobby chat must be blocked during a match"
        status,_=call("/api/lobby","POST",{"action":"chat","message":"Waiting player test"},c["token"])
        assert status==200,"Waiting lobby player lost chat access"
        status,result=call("/api/chat","POST",{"action":"read","channel":"private","targetId":b["id"]},a["token"])
        assert status==409 and result["code"]=="IN_MATCH","Private chat must be blocked during a match"
        for channel,args in (("global",{}),("language",{"language":"de"}),("clan",{}),("private",{"targetId":b["id"]})):
            status,result=call("/api/chat","POST",{"action":"read","channel":channel,**args},a["token"])
            assert status==409 and result["code"]=="IN_MATCH","External chat must be blocked during a match: "+channel
        status,result=call("/api/chat","POST",{"action":"contacts"},a["token"])
        assert status==409 and result["code"]=="IN_MATCH","External private contact list must be blocked during a match"

        status,result=call("/api/lobby","POST",{"action":"matchChat","matchId":match_id,"message":"Isolated test table message"},a["token"])
        assert status==200,"Match chat send failed"
        status,result=call("/api/lobby","POST",{"action":"state"},b["token"])
        assert status==200 and any(m["message"]=="Isolated test table message" for m in result["room"]["tables"][0]["matchChat"]),"Match chat delivery failed"
        status,result=call("/api/player-profile?id="+a["id"],"GET",token=b["token"])
        assert status==200 and result["profile"]["privateAllowed"] is False,"Profile private-action state incorrect"
        status,result=call("/api/lobby","POST",{"action":"state"},c["token"])
        assert status==200 and "matchChat" not in result["room"]["tables"][0],"Table chat leaked to a lobby member"
        status,_=call("/api/lobby","POST",{"action":"resign","matchId":match_id},a["token"])
        assert status==200,"Match termination failed"
        for account in (a,b):
            status,result=call("/api/lobby","POST",{"action":"returnLobby"},account["token"])
            assert status==200 and result["room"]["chat"][-1]["message"]=="Waiting player test","Lobby chat not restored"
        assert result["room"]["tables"][0]["status"]=="waiting","Finished table unavailable"
        print("Verified live lobby-to-match chat switching, table isolation, return to lobby and all external chat locks.",flush=True)
    elif status==503 and result.get("code")=="ONLINE_START_BLOCKED":
        print("Private matches disabled by the current operator configuration; live match smoke skipped.",flush=True)
    else: raise RuntimeError("Private lobby creation failed")
    print("Verified live private messaging between non-friends, public profile and authenticated access.",flush=True)
finally:
    failed=False
    for account in accounts:
        try:
            status,_=call("/api/account","DELETE",{"password":account["password"]},account["token"])
            if status!=200: failed=True
        except Exception: failed=True
    if failed: raise RuntimeError("Disposable chat test account cleanup failed")
    print("Disposable test accounts removed.",flush=True)
