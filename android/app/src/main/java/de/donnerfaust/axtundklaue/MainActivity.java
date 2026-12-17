package de.donnerfaust.axtundklaue;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.graphics.Color;
import android.net.Uri;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "app.axtundklaue.local";
    private WebView web;
    private NativeApiBridge nativeApi;
    private ContentUpdater content;
    private volatile java.io.File activeContent;
    private boolean started=false;
    private android.widget.TextView loading;
    private boolean updateBusy=false;
    private boolean mandatory=false;
    private final android.os.Handler updateTimer=new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable periodicCheck=new Runnable(){public void run(){if(alive()){InstallationTracker.register(MainActivity.this);if(started&&!updateBusy)checkContent();updateTimer.postDelayed(this,30000);}}};
    private android.widget.ProgressBar downloadBar;
    private android.widget.LinearLayout updateScreen;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        InstallationTracker.register(this);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(16,29,50));
        if (Build.VERSION.SDK_INT >= 35) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return insets;
            });
        }
        content=new ContentUpdater(this);
        activeContent=content.cached();
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(16,29,50));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(false);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient());
        nativeApi=new NativeApiBridge();
        nativeApi.install(web);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (request.isForMainFrame() && request.hasGesture() && started && trustedPage(view) && discordInvite(uri)) {
                    openDiscord(uri);
                    return true;
                }
                return !trusted(uri);
            }
            // API 23 uses the legacy callback. Only the exact hard-coded invite
            // from the trusted game page may leave the app.
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri uri=Uri.parse(url);
                if (Build.VERSION.SDK_INT < 24 && started && trustedPage(view) && discordInvite(uri)) {
                    openDiscord(uri);
                    return true;
                }
                return !trusted(uri);
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u=request.getUrl();
                if ("https".equals(u.getScheme()) && "axt-und-klaue.donnergardfollowers.workers.dev".equals(u.getHost()) && u.getPath()!=null && u.getPath().startsWith("/api/")) return null;
                if (!trusted(u) || !"GET".equals(request.getMethod())) return missing();
                String path=u.getPath();
                if (path == null) return missing();
                if (path.equals("/")) path="/index.html";
                String name=path.startsWith("/")?path.substring(1):path;
                String mime=ContentUpdater.mime(name);
                if(mime==null)return missing();
                try {
                    java.util.Map<String,String> headers=new java.util.HashMap<>();
                    headers.put("Cache-Control","no-store");
                    headers.put("X-Content-Type-Options","nosniff");
                    return new WebResourceResponse(mime,ContentUpdater.textMime(mime)?"UTF-8":null,200,"OK",headers,content.open(activeContent,name));
                }
                catch(IOException ex) { return missing(); }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        web.setVisibility(android.view.View.INVISIBLE);
        updateScreen=new android.widget.LinearLayout(this);
        updateScreen.setOrientation(android.widget.LinearLayout.VERTICAL);
        updateScreen.setGravity(android.view.Gravity.CENTER);
        updateScreen.setPadding(32,32,32,32);
        loading=new android.widget.TextView(this);
        loading.setTextColor(Color.rgb(229,191,116));loading.setTextSize(20);loading.setGravity(android.view.Gravity.CENTER);
        updateScreen.addView(loading,new android.widget.LinearLayout.LayoutParams(-1,-2));
        downloadBar=new android.widget.ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        downloadBar.setMax(100);downloadBar.setVisibility(android.view.View.GONE);
        android.widget.LinearLayout.LayoutParams barParams=new android.widget.LinearLayout.LayoutParams(-1,-2);barParams.topMargin=24;
        updateScreen.addView(downloadBar,barParams);
        root.addView(updateScreen,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        mandatory=getPreferences(0).getBoolean("mandatoryContent",false);
        checkContent();
        updateTimer.postDelayed(periodicCheck,30000);
    }
    private boolean alive(){return !isFinishing()&&!isDestroyed();}
    private void checkContent(){
        if(updateBusy||!alive())return;
        updateBusy=true;downloadBar.setVisibility(android.view.View.GONE);
        loading.setText("DONNERFAUST INTERACTIVE\n\nAXT & KLAUE\n\nSuche nach Updates …\nInstalliert: "+content.currentVersion(activeContent));
        new Thread(()->{
            try{
                org.json.JSONObject next=content.check();
                runOnUiThread(()->{
                    if(!alive())return;updateBusy=false;
                    if(next==null){if(!started){mandatory=false;getPreferences(0).edit().remove("mandatoryContent").apply();launch(activeContent);}return;}
                    mandatory=true;getPreferences(0).edit().putBoolean("mandatoryContent",true).commit();
                    if(started){web.setVisibility(android.view.View.INVISIBLE);updateScreen.setVisibility(android.view.View.VISIBLE);web.evaluateJavascript("(function(){try{globalThis.AxtAbortForUpdate?.();var k='axt-klaue-profiles-v1',p=JSON.parse(localStorage.getItem(k)||'[]');for(var x of p){if(x.game&&!x.game.winner){x.game=null;x.matchId=null;x.credited=null;}if(x.singleGame&&x.singleGame.game&&!x.singleGame.game.winner)delete x.singleGame;}localStorage.setItem(k,JSON.stringify(p));}catch(e){}})()",v->{if(alive())web.loadUrl("about:blank");});started=false;}
                    String version=next.optString("version","Neue Version");
                    String size=String.format(java.util.Locale.GERMANY,"%.2f MB",next.optLong("size")/1000000.0);
                    new AlertDialog.Builder(this).setTitle("Neues Update verfügbar")
                        .setMessage("Installiert: "+content.currentVersion(activeContent)+"\nNeue Version: "+version+"\nDownload: "+size+"\n\nLade die neuen Spielinhalte herunter. Dein Profil bleibt erhalten. Laufende Partien werden beendet.")
                        .setCancelable(false)
                        .setPositiveButton("Jetzt herunterladen",(d,w)->downloadContent(next)).show();
                });
            }catch(Exception e){runOnUiThread(()->{if(!alive())return;updateBusy=false;if(!started)updateError("Updateprüfung fehlgeschlagen",e,()->checkContent());});}
        },"axt-content-check").start();
    }
    private void updateError(String title,Exception error,Runnable retry){
        downloadBar.setVisibility(android.view.View.GONE);
        loading.setText("AXT & KLAUE\n\n"+title+"\nInstalliert: "+content.currentVersion(activeContent));
        AlertDialog.Builder errorDialog=new AlertDialog.Builder(this).setTitle(title)
            .setMessage("Die bisherige Version bleibt erhalten.\n\n"+(error.getMessage()==null?error.getClass().getSimpleName():error.getMessage()))
            .setCancelable(false)
            .setPositiveButton("Erneut versuchen",(d,w)->retry.run())
            .setNeutralButton("APK herunterladen",(d,w)->{
                try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse("https://github.com/donnerfaustsserverschmiede/Axt-und-Klaue/releases/download/android-current/Axt-und-Klaue.apk")));}catch(ActivityNotFoundException ignored){}
                updateError(title,error,retry);
            });
        if(!mandatory)errorDialog.setNegativeButton("Offline spielen",(d,w)->launch(activeContent));
        errorDialog.show();
    }
    private void downloadContent(org.json.JSONObject next){
        if(updateBusy||!alive()||started)return;
        updateBusy=true;downloadBar.setProgress(0);downloadBar.setVisibility(android.view.View.VISIBLE);
        loading.setText("AXT & KLAUE\n\nUpdate wird heruntergeladen …\n0 %");
        new Thread(()->{
            try{
                java.io.File result=content.install(next,(percent,stage)->runOnUiThread(()->{
                    if(alive()){downloadBar.setProgress(percent);loading.setText("AXT & KLAUE\n\n"+stage+"\n"+percent+" %");}
                }));
                runOnUiThread(()->{
                    if(!alive())return;updateBusy=false;activeContent=result;mandatory=false;getPreferences(0).edit().remove("mandatoryContent").commit();
                    downloadBar.setProgress(100);
                    loading.setText("AXT & KLAUE\n\nUpdate erfolgreich installiert.\n"+content.currentVersion(result));
                    new AlertDialog.Builder(this).setTitle("Update abgeschlossen")
                        .setMessage("Version "+content.currentVersion(result)+" ist bereit. Das Spiel wird mit der neuen Version gestartet.")
                        .setCancelable(false).setPositiveButton("Spiel starten",(d,w)->launch(result)).show();
                });
            }catch(Exception e){runOnUiThread(()->{if(!alive())return;updateBusy=false;updateError("Download fehlgeschlagen",e,()->checkContent());});}
        },"axt-content-download").start();
    }
    private void launch(java.io.File directory){
        if(started||!alive())return;
        started=true;activeContent=directory;
        updateScreen.setVisibility(android.view.View.GONE);web.setVisibility(android.view.View.VISIBLE);
        web.clearCache(false);
        web.loadUrl("https://"+HOST+"/index.html");
        new Thread(()->content.cleanup(directory),"axt-content-cleanup").start();
        new UpdateManager(this).check();
    }
    private static boolean discordInvite(Uri uri) {
        return "https://discord.gg/HbzprvcHXZ".equals(uri.toString());
    }
    private static boolean trustedPage(WebView view) {
        String current=view.getUrl();
        return current!=null && trusted(Uri.parse(current));
    }
    private void openDiscord(Uri uri) {
        try {
            Intent intent=new Intent(Intent.ACTION_VIEW,uri);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            startActivity(intent);
        } catch(ActivityNotFoundException | SecurityException ex) {
            new AlertDialog.Builder(this).setTitle("Discord")
                .setMessage("Kein Browser oder keine passende App verfügbar. Einladung: "+uri)
                .setPositiveButton("OK",null).show();
        }
    }
    private static boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPort()==-1 && uri.getUserInfo()==null;
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    @Override public void onBackPressed() {
        if (web == null || !started) { if(!updateBusy&&!mandatory)finish(); return; }
        web.evaluateJavascript("typeof AxtMenuBack === 'function' && AxtMenuBack()", result -> {
            if ("true".equals(result)) return;
            new AlertDialog.Builder(this).setTitle("Axt & Klaue").setMessage("Spiel verlassen? Der letzte Spielzug bleibt lokal gespeichert.")
                .setNegativeButton("Weiterspielen",null).setPositiveButton("Verlassen",(dialog,which)->finish()).show();
        });
    }
    @Override protected void onPause() { super.onPause(); if(web!=null)web.onPause(); }
    @Override protected void onResume() { super.onResume(); InstallationTracker.register(this); if(web!=null)web.onResume(); }
    @Override protected void onDestroy() { updateTimer.removeCallbacks(periodicCheck);if(nativeApi!=null)nativeApi.close();if(web!=null){web.destroy();web=null;}super.onDestroy(); }
}
