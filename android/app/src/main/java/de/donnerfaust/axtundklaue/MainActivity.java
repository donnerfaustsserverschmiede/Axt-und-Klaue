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
                String mime;
                switch(path) {
                    case "/index.html": mime="text/html"; break;
                    case "/style.css": mime="text/css"; break;
                    case "/storm-sea.svg": mime="image/svg+xml"; break;
                    case "/hero-menu.webp": mime="image/webp"; break;
                    case "/progress.js":
                        mime="application/javascript"; break;
                    case "/ai.js":
                    case "/engine.js":
                    case "/board3d.js":
                    case "/menu.js":
                    case "/app.js": mime="application/javascript"; break;
                    default: return missing();
                }
                try { return new WebResourceResponse(mime,"UTF-8",getAssets().open(path.substring(1))); }
                catch(IOException ex) { return missing(); }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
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
        if (web == null) { finish(); return; }
        web.evaluateJavascript("typeof AxtMenuBack === 'function' && AxtMenuBack()", result -> {
            if ("true".equals(result)) return;
            new AlertDialog.Builder(this).setTitle("Axt & Klaue").setMessage("Spiel verlassen? Der letzte Spielzug bleibt lokal gespeichert.")
                .setNegativeButton("Weiterspielen",null).setPositiveButton("Verlassen",(dialog,which)->finish()).show();
        });
    }
    @Override protected void onPause() { super.onPause(); if(web!=null)web.onPause(); }
    @Override protected void onResume() { super.onResume(); if(web!=null)web.onResume(); }
    @Override protected void onDestroy() { if(web!=null){web.destroy();web=null;}super.onDestroy(); }
}
