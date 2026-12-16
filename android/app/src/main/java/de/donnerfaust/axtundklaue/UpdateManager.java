package de.donnerfaust.axtundklaue;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;

final class UpdateManager {
    private static final String RELEASE_API="https://api.github.com/repositories/1396496535/releases?per_page=20";
    private static final String CURRENT_MANIFEST="https://github.com/donnerfaustsserverschmiede/Axt-und-Klaue/releases/download/android-current/update.json";
    
    private static final int MAX_APK=100*1024*1024;
    private final Activity activity;
    UpdateManager(Activity activity){this.activity=activity;}
    void check(){check(false);}
    void check(boolean fullApk){new Thread(()->{
        try{
            PackageInfo current=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0);
            long installed=version(current);
            // Direct, stable manifest avoids GitHub's per-IP API rate limit. An immutable
            // APK URL from the manifest avoids downloading a different file during a release.
            try {
                JSONObject manifest=new JSONObject(readText(CURRENT_MANIFEST+"?t="+System.currentTimeMillis(),16384));
                if(validManifest(manifest)&&offer(manifest,installed,fullApk))return;
                if(validManifest(manifest)&&!fullApk)return;
            }catch(Exception ignored){/* fall back to the stable repository ID */}
            JSONArray releases=new JSONArray(readText(RELEASE_API,1024*1024));
            for(int i=0;i<releases.length();i++){
                JSONObject release=releases.getJSONObject(i);
                String tag=release.optString("tag_name");
                if(release.optBoolean("draft")||!tag.matches("android-(alpha|beta)-[0-9.]+-[0-9]+"))continue;
                JSONArray assets=release.optJSONArray("assets");if(assets==null)continue;
                String manifest=null,apk=null;
                for(int j=0;j<assets.length();j++){
                    JSONObject a=assets.getJSONObject(j);
                    String name=a.optString("name"),url=a.optString("browser_download_url");
                    if(!releaseAsset(url,tag,name))continue;
                    if(name.equals("update.json"))manifest=url;
                    if(name.equals("Axt-und-Klaue.apk"))apk=url;
                }
                if(manifest==null||apk==null)continue;
                try{
                    JSONObject m=new JSONObject(readText(manifest,16384));
                    if(!validManifest(m)||!apk.equals(m.optString("downloadUrl")))continue;
                    if(offer(m,installed,fullApk))return;
                    break;
                }catch(Exception ignored){}
            }
            if(fullApk)ui(()->Toast.makeText(activity,"Keine neuere signierte APK verfügbar.",Toast.LENGTH_LONG).show());
        }catch(Exception e){
            if(fullApk)ui(()->Toast.makeText(activity,"APK-Updateprüfung derzeit nicht erreichbar.",Toast.LENGTH_LONG).show());
        }
    },"axt-update-check").start();}
    private static boolean releaseAsset(String address,String tag,String file){
        if(!file.equals("Axt-und-Klaue.apk")&&!file.equals("update.json"))return false;
        try{
            URI u=new URI(address);
            return "https".equals(u.getScheme())&&"github.com".equals(u.getHost())&&u.getUserInfo()==null&&u.getPort()==-1&&u.getQuery()==null&&u.getFragment()==null&&
                u.getPath().matches("/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/releases/download/"+java.util.regex.Pattern.quote(tag)+"/"+java.util.regex.Pattern.quote(file));
        }catch(Exception e){return false;}
    }
    private boolean validManifest(JSONObject m){
        String address=m.optString("downloadUrl"),tag="";
        try{String[] parts=new URI(address).getPath().split("/");if(parts.length==7)tag=parts[5];}catch(Exception ignored){}
        return "release".equals(m.optString("signing"))&&activity.getPackageName().equals(m.optString("package"))&&
            tag.matches("android-(alpha|beta)-[0-9.]+-[0-9]+")&&releaseAsset(address,tag,"Axt-und-Klaue.apk")&&
            m.optLong("versionCode",0)>0&&m.optInt("nativeRevision",0)>0&&m.optString("sha256").matches("[a-f0-9]{64}");
    }
    private boolean offer(JSONObject m,long installed,boolean fullApk){
        // Content-only releases are delivered by ContentUpdater. A manual recovery can
        // explicitly request the full APK even when the native revision did not change.
        if(!fullApk&&m.optInt("nativeRevision",0)<=BuildConfig.NATIVE_REVISION)return false;
        long next=m.optLong("versionCode",0);if(next<=installed)return false;
        String apk=m.optString("downloadUrl"),hash=m.optString("sha256"),name=m.optString("versionName","Neue Version");
        ui(()->new AlertDialog.Builder(activity).setTitle("Axt & Klaue – Update").setMessage("Version "+name+" (Build "+(next-1000)+") steht bereit. Jetzt herunterladen und installieren? Dein Spielstand bleibt bei gleicher Signatur erhalten.").setCancelable(false).setPositiveButton("Herunterladen",(d,w)->download(apk,hash,next)).show());
        return true;
    }
    private void ui(Runnable r){activity.runOnUiThread(()->{if(!activity.isFinishing()&&!activity.isDestroyed())r.run();});}
    private void download(String url,String expected,long next){
        ProgressDialog progress=new ProgressDialog(activity);progress.setTitle("Update wird geladen");progress.setMessage("APK wird heruntergeladen und geprüft …");progress.setCancelable(false);progress.show();
        new Thread(()->{
            File dir=new File(activity.getCacheDir(),"updates");File tmp=new File(dir,"pending.tmp"),apk=new File(dir,"Axt-und-Klaue.apk");
            try{
                if(!dir.exists()&&!dir.mkdirs())throw new IOException("Speicher nicht verfügbar");
                MessageDigest digest=MessageDigest.getInstance("SHA-256");int total=0;
                HttpURLConnection con=connect(url);
                try(InputStream in=con.getInputStream();FileOutputStream out=new FileOutputStream(tmp)){byte[] buf=new byte[32768];int n;while((n=in.read(buf))!=-1){total+=n;if(total>MAX_APK)throw new IOException("Datei zu groß");digest.update(buf,0,n);out.write(buf,0,n);}}finally{con.disconnect();}
                if(!expected.equals(hex(digest.digest())))throw new SecurityException("Prüfsumme stimmt nicht");
                PackageManager pm=activity.getPackageManager();int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
                PackageInfo installed=pm.getPackageInfo(activity.getPackageName(),flags),incoming=pm.getPackageArchiveInfo(tmp.getAbsolutePath(),flags);
                if(incoming==null||!activity.getPackageName().equals(incoming.packageName)||version(incoming)!=next||version(incoming)<=version(installed)||!sameSigner(installed,incoming))throw new SecurityException("APK-Signatur oder Version stimmt nicht. Bitte keine fremde APK installieren.");
                if(apk.exists()&&!apk.delete())throw new IOException("Datei nicht ersetzbar");if(!tmp.renameTo(apk))throw new IOException("Datei nicht verfügbar");
                ui(()->{progress.dismiss();install(apk);});
            }catch(Exception e){tmp.delete();ui(()->{progress.dismiss();new AlertDialog.Builder(activity).setTitle("Update nicht installiert").setMessage("Download oder Prüfung fehlgeschlagen. Bitte starte die App erneut, um das Update zu wiederholen.\n"+e.getMessage()).setCancelable(false).setPositiveButton("Erneut versuchen",(d,w)->download(url,expected,next)).show();});}
        },"axt-update-download").start();
    }
    private void install(File apk){
        if(Build.VERSION.SDK_INT>=26&&!activity.getPackageManager().canRequestPackageInstalls()){
            new AlertDialog.Builder(activity).setTitle("Installation erlauben").setMessage("Android benötigt die Berechtigung für APK-Updates aus Axt & Klaue. Erlaube diese Quelle und wähle anschließend im Spiel erneut das Update.").setNegativeButton("Später",null).setPositiveButton("Einstellungen",(d,w)->activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())))).show();return;
        }
        try{Uri uri=FileProvider.getUriForFile(activity,activity.getPackageName()+".updates",apk);Intent intent=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);activity.startActivity(intent);}catch(Exception e){Toast.makeText(activity,"Android-Installer nicht verfügbar",Toast.LENGTH_LONG).show();}
    }
    private static long version(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
    private static Signature[] signers(PackageInfo p){return Build.VERSION.SDK_INT>=28?(p.signingInfo==null?new Signature[0]:p.signingInfo.getApkContentsSigners()):p.signatures;}
    private static boolean sameSigner(PackageInfo a,PackageInfo b){Signature[] x=signers(a),y=signers(b);return x!=null&&y!=null&&x.length>0&&x.length==y.length&&Arrays.asList(x).containsAll(Arrays.asList(y));}
    private static String hex(byte[] b){StringBuilder s=new StringBuilder();for(byte v:b)s.append(String.format(java.util.Locale.ROOT,"%02x",v&255));return s.toString();}
    private static HttpURLConnection connect(String address)throws IOException{
        URL u=new URL(address);
        for(int i=0;i<5;i++){
            String h=u.getHost();if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||!(h.equals("api.github.com")||h.equals("github.com")||h.equals("release-assets.githubusercontent.com")||h.equals("objects.githubusercontent.com")))throw new IOException("Unzulässige Downloadquelle");
            HttpURLConnection c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(15000);c.setRequestProperty("User-Agent","Axt-Klaue-Android");c.setUseCaches(false);int status=c.getResponseCode();
            if(status>=300&&status<400){String loc=c.getHeaderField("Location");c.disconnect();if(loc==null)throw new IOException("Weiterleitung ungültig");u=new URL(u,loc);continue;}if(status!=200){c.disconnect();throw new IOException("HTTP "+status);}return c;
        }throw new IOException("Zu viele Weiterleitungen");
    }
    private static String readText(String url,int max)throws IOException{HttpURLConnection c=connect(url);try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(out.size()+n>max)throw new IOException("Antwort zu groß");out.write(b,0,n);}return out.toString("UTF-8");}finally{c.disconnect();}}
}