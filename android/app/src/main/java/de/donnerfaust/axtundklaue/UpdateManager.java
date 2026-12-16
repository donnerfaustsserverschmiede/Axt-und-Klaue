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
    private static final String RELEASE_API="https://api.github.com/repos/donnerfaustsserverschmiede/Democrat---The-Game/releases?per_page=20";
    private static final String PREFIX="https://github.com/donnerfaustsserverschmiede/Democrat---The-Game/releases/download/";
    private static final int MAX_APK=100*1024*1024;
    private final Activity activity;
    UpdateManager(Activity activity){this.activity=activity;}
    void check(){new Thread(()->{
        try{
            PackageInfo current=activity.getPackageManager().getPackageInfo(activity.getPackageName(),0);
            long version=version(current);
            JSONArray releases=new JSONArray(readText(RELEASE_API,1024*1024));
            for(int i=0;i<releases.length();i++){
                JSONObject release=releases.getJSONObject(i);
                if(release.optBoolean("draft")||!release.optString("tag_name").matches("android-(alpha|beta)-[0-9.]+-[0-9]+"))continue;
                JSONArray assets=release.optJSONArray("assets");if(assets==null)continue;
                String manifest=null,apk=null;
                for(int j=0;j<assets.length();j++){JSONObject a=assets.getJSONObject(j);String name=a.optString("name"),url=a.optString("browser_download_url");if(!url.equals(PREFIX+release.optString("tag_name")+"/"+name))continue;if(name.equals("update.json"))manifest=url;if(name.equals("Axt-und-Klaue.apk"))apk=url;}
                if(manifest==null||apk==null)continue;
                JSONObject m=new JSONObject(readText(manifest,16384));
                if(!"release".equals(m.optString("signing"))||!activity.getPackageName().equals(m.optString("package"))||!apk.equals(m.optString("downloadUrl")))continue;
                // Content-only releases must never trigger the Android installer.
                if(m.optInt("nativeRevision",0)<=BuildConfig.NATIVE_REVISION)continue;
                long next=m.optLong("versionCode",0);String hash=m.optString("sha256");
                if(next<=version||!hash.matches("[a-f0-9]{64}"))continue;
                final String download=apk;final String name=m.optString("versionName","Neue Version");
                ui(()->new AlertDialog.Builder(activity).setTitle("Axt & Klaue – Update").setMessage("Version "+name+" steht bereit. Jetzt herunterladen und installieren? Dein Spielstand bleibt bei gleicher Signatur erhalten.").setCancelable(false).setPositiveButton("Herunterladen",(d,w)->download(download,hash,next)).show());
                return;
            }
        }catch(Exception ignored){/* offline remains playable */}
    },"axt-update-check").start();}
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
            HttpURLConnection c=(HttpURLConnection)u.openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(15000);c.setRequestProperty("User-Agent","Axt-Klaue-Android");int status=c.getResponseCode();
            if(status>=300&&status<400){String loc=c.getHeaderField("Location");c.disconnect();if(loc==null)throw new IOException("Weiterleitung ungültig");u=new URL(u,loc);continue;}if(status!=200){c.disconnect();throw new IOException("HTTP "+status);}return c;
        }throw new IOException("Zu viele Weiterleitungen");
    }
    private static String readText(String url,int max)throws IOException{HttpURLConnection c=connect(url);try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(out.size()+n>max)throw new IOException("Antwort zu groß");out.write(b,0,n);}return out.toString("UTF-8");}finally{c.disconnect();}}
}