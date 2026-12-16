package de.donnerfaust.axtundklaue;

import android.content.Context;
import android.util.AtomicFile;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.zip.*;

final class ContentUpdater {
    private static final String BASE="https://github.com/donnerfaustsserverschmiede/Axt-und-Klaue/releases/download/game-content/";
    private static final int PROTOCOL=1, MAX_ZIP=24*1024*1024, MAX_CONTENT=48*1024*1024;
    private static final Set<String> REQUIRED=new HashSet<>(Arrays.asList("index.html","api-transport.js","style.css","engine.js","app.js","menu.js","board3d.js","ai.js","progress.js","hero-menu.webp","storm-sea.svg","content-version.json"));
    private final Context context;
    private final File root;
    private final AtomicFile pointer;
    private final long bundled;
    ContentUpdater(Context context) {
        this.context=context.getApplicationContext();
        root=new File(context.getFilesDir(),"game-content-v1");
        pointer=new AtomicFile(new File(root,"active.json"));
        long revision=0;
        try(InputStream in=context.getAssets().open("content-version.json")){revision=new JSONObject(new String(read(in,16384),"UTF-8")).getLong("revision");}catch(Exception ignored){}
        bundled=revision;
    }
    private static boolean safeName(String name){return name!=null&&name.matches("[A-Za-z0-9][A-Za-z0-9._-]{0,100}\\.(html|css|js|json|svg|webp|png|jpg|jpeg|woff2|ogg|mp3)");}
    static String mime(String name){if(!safeName(name))return null;String ext=name.substring(name.lastIndexOf('.')+1);switch(ext){case "html":return "text/html";case "css":return "text/css";case "js":return "application/javascript";case "json":return "application/json";case "svg":return "image/svg+xml";case "webp":return "image/webp";case "png":return "image/png";case "jpg":case "jpeg":return "image/jpeg";case "woff2":return "font/woff2";case "ogg":return "audio/ogg";case "mp3":return "audio/mpeg";default:return null;}}
    static boolean textMime(String mime){return mime.startsWith("text/")||mime.equals("application/javascript")||mime.equals("application/json")||mime.equals("image/svg+xml");}
    private static long revision(File dir)throws Exception{try(InputStream in=new FileInputStream(new File(dir,"content-version.json"))){return new JSONObject(new String(read(in,16384),"UTF-8")).getLong("revision");}}
    private static boolean complete(File dir){if(!dir.isDirectory())return false;for(String name:REQUIRED)if(!new File(dir,name).isFile())return false;return true;}
    File cached(){
        try{
            JSONObject p=new JSONObject(new String(pointer.readFully(),"UTF-8"));long rev=p.getLong("revision");String name=p.getString("directory");
            if(rev<=bundled||!name.matches("v-"+rev+"-[a-f0-9]{32}"))return null;
            File dir=new File(root,name);
            return complete(dir)&&revision(dir)==rev?dir:null;
        }catch(Exception e){return null;}
    }
    // Never mix files from different versions. A new complete directory is selected only at startup.
    InputStream open(File active,String name)throws IOException{
        if(!safeName(name))throw new IOException("invalid path");
        return active==null?context.getAssets().open(name):new FileInputStream(new File(active,name));
    }
    interface Progress { void changed(int percent,String stage); }
    String currentVersion(File dir){try(InputStream in=open(dir,"content-version.json")){return new JSONObject(new String(read(in,16384),"UTF-8")).getString("version");}catch(Exception e){return "Unbekannt";}}
    JSONObject check()throws Exception{
        File previous=cached();long current=previous==null?bundled:revision(previous);
        JSONObject m=new JSONObject(new String(fetch(BASE+"content.json?t="+System.currentTimeMillis(),16384,20000,null),"UTF-8"));
        if(!"axt-und-klaue".equals(m.optString("app"))||m.optInt("protocol")!=PROTOCOL)throw new IOException("Inkompatibles Inhaltsupdate");
        long rev=m.getLong("revision");if(rev<=current)return null;
        String asset=m.getString("asset"),sha=m.getString("sha256");long declared=m.getLong("size");
        if(rev<=0||!asset.equals("content-"+rev+".zip")||!sha.matches("[a-f0-9]{64}")||declared<=0||declared>MAX_ZIP)throw new IOException("Ungültiges Update");
        return m;
    }
    synchronized File install(JSONObject m,Progress progress)throws Exception{
        File previous=cached();long current=previous==null?bundled:revision(previous);
        long rev=m.getLong("revision");if(rev<=current)return previous;
        String asset=m.getString("asset"),sha=m.getString("sha256");long declared=m.getLong("size");
        if(!"axt-und-klaue".equals(m.optString("app"))||m.optInt("protocol")!=PROTOCOL||!asset.equals("content-"+rev+".zip")||!sha.matches("[a-f0-9]{64}")||declared<=0||declared>MAX_ZIP)throw new IOException("Ungültiges Update");
        progress.changed(0,"Wird heruntergeladen …");
        byte[] zip=fetch(BASE+asset,MAX_ZIP,120000,n->progress.changed((int)Math.min(99,n*100L/declared),"Wird heruntergeladen …"));
        progress.changed(100,"Dateien werden geprüft …");
        if(zip.length!=declared||!sha.equals(hex(MessageDigest.getInstance("SHA-256").digest(zip))))throw new IOException("Prüfsumme stimmt nicht");
        if(!root.isDirectory()&&!root.mkdirs())throw new IOException("Speicher nicht verfügbar");
        File stage=new File(root,"v-"+rev+"-"+UUID.randomUUID().toString().replace("-",""));
        if(!stage.mkdir())throw new IOException("Speicher nicht verfügbar");
        boolean committed=false;
        try{
            Set<String> seen=new HashSet<>();int total=0;
            try(ZipInputStream in=new ZipInputStream(new ByteArrayInputStream(zip))){
                ZipEntry entry;byte[] buf=new byte[16384];
                while((entry=in.getNextEntry())!=null){
                    String name=entry.getName();
                    if(entry.isDirectory()||!safeName(name)||!seen.add(name)||seen.size()>150)throw new IOException("Ungültige Spieldatei");
                    try(FileOutputStream out=new FileOutputStream(new File(stage,name))){
                        int n;while((n=in.read(buf))!=-1){total+=n;if(total>MAX_CONTENT)throw new IOException("Update zu groß");out.write(buf,0,n);}out.getFD().sync();
                    }
                    in.closeEntry();
                }
            }
            progress.changed(100,"Update wird vorbereitet …");
            if(!complete(stage)||revision(stage)!=rev)throw new IOException("Unvollständige Spielversion");
            JSONObject state=new JSONObject().put("revision",rev).put("directory",stage.getName());
            FileOutputStream out=pointer.startWrite();
            try{out.write(state.toString().getBytes("UTF-8"));pointer.finishWrite(out);}catch(Exception e){pointer.failWrite(out);throw e;}
            committed=true;return stage;
        }finally{if(!committed){File[] files=stage.listFiles();if(files!=null)for(File f:files)f.delete();stage.delete();}}
    }
    // Only prune old directories after the chosen startup version is known.
    void cleanup(File active){File[] dirs=root.listFiles();if(dirs==null)return;for(File d:dirs){if(!d.isDirectory()||d.equals(active)||!d.getName().matches("v-[0-9]+-[a-f0-9]{32}"))continue;File[] files=d.listFiles();if(files!=null)for(File f:files)f.delete();d.delete();}}
    private static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte v:b)s.append(String.format(Locale.ROOT,"%02x",v&255));return s.toString();}
    private static byte[] read(InputStream in,int max)throws IOException{ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[16384];int n;while((n=in.read(buf))!=-1){if(out.size()+n>max)throw new IOException("Datei zu groß");out.write(buf,0,n);}return out.toByteArray();}
    interface BytesProgress { void received(int count); }
    private static byte[] fetch(String address,int max,long timeout,BytesProgress progress)throws IOException{
        URL u=new URL(address);
        long deadline=android.os.SystemClock.elapsedRealtime()+timeout;
        for(int i=0;i<5;i++){
            String h=u.getHost();
            if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||(u.getPort()!=-1&&u.getPort()!=443)||!(h.equals("github.com")||h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com")))throw new IOException("Unzulässige Updatequelle");
            int remaining=(int)(deadline-android.os.SystemClock.elapsedRealtime());if(remaining<=0)throw new IOException("Zeitüberschreitung");
            HttpURLConnection c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(Math.min(10000,remaining));c.setReadTimeout(Math.min(15000,remaining));c.setRequestProperty("User-Agent","Axt-Klaue-Content/1");c.setUseCaches(false);c.setRequestProperty("Cache-Control","no-cache, no-store");c.setRequestProperty("Pragma","no-cache");
            try{int status=c.getResponseCode();if(status>=300&&status<400){String location=c.getHeaderField("Location");if(location==null)throw new IOException("Weiterleitung ungültig");u=new URL(u,location);continue;}if(status!=200)throw new IOException("HTTP "+status);try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[16384];int n;while((n=in.read(buf))!=-1){if(android.os.SystemClock.elapsedRealtime()>deadline)throw new IOException("Zeitüberschreitung");if(out.size()+n>max)throw new IOException("Datei zu groß");out.write(buf,0,n);if(progress!=null)progress.received(out.size());}return out.toByteArray();}}finally{c.disconnect();}
        }
        throw new IOException("Zu viele Weiterleitungen");
    }
}