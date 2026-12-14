package de.donnerfaust.axtundklaue;

import android.app.Activity;
import android.app.AlertDialog;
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
    private ContentUpdater content;
    private volatile java.io.File activeContent;
    private boolean started=false;
    private android.widget.TextView loading;
    private final android.os.Handler startupHandler=new android.os.Handler(android.os.Looper.getMainLooper());
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(16,29,50));
        if (Build.VERSION.SDK_INT >= 35) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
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
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setSupportMultipleWindows(false);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !trusted(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) { return !trusted(Uri.parse(url)); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u=request.getUrl();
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
        loading=new android.widget.TextView(this);
        loading.setText("DONNERFAUST INTERACTIVE\n\nAXT & KLAUE\n\nSpielinhalte werden aktualisiert …");
        loading.setTextColor(Color.rgb(229,191,116));loading.setTextSize(20);loading.setGravity(android.view.Gravity.CENTER);
        loading.setPadding(24,24,24,24);
        root.addView(loading,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        // Keep the installed version usable even when the update host is unreachable.
        startupHandler.postDelayed(()->launch(activeContent),12000);
        new Thread(()->{
            java.io.File next=activeContent;
            try{next=content.refresh();}catch(Exception ignored){}
            final java.io.File result=next;
            runOnUiThread(()->{
                if(!isFinishing()&&!isDestroyed()&&!started){launch(result);new Thread(()->content.cleanup(result),"axt-content-cleanup").start();}
                // If offline fallback already opened, activate downloaded content only at the next start.
            });
        },"axt-content-update").start();
    }
    private void launch(java.io.File directory){
        if(started||isFinishing()||isDestroyed())return;
        started=true;startupHandler.removeCallbacksAndMessages(null);activeContent=directory;
        loading.setVisibility(android.view.View.GONE);web.setVisibility(android.view.View.VISIBLE);
        web.clearCache(false);
        web.loadUrl("https://"+HOST+"/index.html");
        new UpdateManager(this).check();
    }
    private static boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPort()==-1 && uri.getUserInfo()==null;
    }
    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    @Override public void onBackPressed() {
        if (web == null || !started) { finish(); return; }
        web.evaluateJavascript("typeof AxtMenuBack === 'function' && AxtMenuBack()", result -> {
            if ("true".equals(result)) return;
            new AlertDialog.Builder(this).setTitle("Axt & Klaue").setMessage("Spiel verlassen? Der letzte Spielzug bleibt lokal gespeichert.")
                .setNegativeButton("Weiterspielen",null).setPositiveButton("Verlassen",(dialog,which)->finish()).show();
        });
    }
    @Override protected void onPause() { super.onPause(); if(web!=null)web.onPause(); }
    @Override protected void onResume() { super.onResume(); if(web!=null)web.onResume(); }
    @Override protected void onDestroy() { startupHandler.removeCallbacksAndMessages(null); if(web!=null){web.destroy();web=null;}super.onDestroy(); }
}
