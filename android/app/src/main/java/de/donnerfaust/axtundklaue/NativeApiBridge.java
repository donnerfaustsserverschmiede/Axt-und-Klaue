package de.donnerfaust.axtundklaue;

import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.HttpsURLConnection;

/** HTTPS transport for the trusted, bundled game. No arbitrary URL or browser-origin requests. */
final class NativeApiBridge {
    private static final String ORIGIN = "https://app.axtundklaue.local";
    private static final String SERVER = "https://axt-und-klaue.donnergardfollowers.workers.dev";
    private static final int MAX_REQUEST = 256 * 1024, MAX_RESPONSE = 4 * 1024 * 1024;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(4,4,30,TimeUnit.SECONDS,new ArrayBlockingQueue<>(32));
    private volatile boolean closed;

    void install(WebView web) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        WebViewCompat.addWebMessageListener(web, "AxtNativeApi", Collections.singleton(ORIGIN),
            (view,message,sourceOrigin,isMainFrame,reply)-> {
                // Both the AndroidX origin allowlist and main-frame check must pass.
                if (closed || !isMainFrame || !"https".equals(sourceOrigin.getScheme()) || !"app.axtundklaue.local".equals(sourceOrigin.getHost()) || (sourceOrigin.getPort()!=-1 && sourceOrigin.getPort()!=443)) return;
                String raw;
                try {raw=message.getData();}catch(RuntimeException e){return;}
                if (raw == null || raw.length() > MAX_REQUEST) return;
                final JSONObject request;
                final String id;
                try {
                    request = new JSONObject(raw);
                    id = request.getString("id");
                    if (!id.matches("[0-9]{1,16}")) return;
                } catch (Exception e) { return; }
                try { executor.execute(()->send(reply,execute(id,request))); }
                catch (java.util.concurrent.RejectedExecutionException e) {
                    send(reply,error(id,"BUSY","Zu viele gleichzeitige Anfragen. Bitte erneut versuchen."));
                }
            });
    }
    void close() { closed=true; executor.shutdownNow(); }
    private void send(JavaScriptReplyProxy reply,JSONObject payload) {
        main.post(()->{if(!closed)try{reply.postMessage(payload.toString());}catch(RuntimeException ignored){}});
    }
    private static JSONObject error(String id,String code,String message) {
        JSONObject out=new JSONObject();
        try {out.put("id",id).put("code",code).put("error",message);} catch(Exception ignored){}
        return out;
    }
    private static boolean routeAllowed(String route,String method) {
        switch(route) {
            case "health": case "news": case "players": case "player-profile": case "profile":
                return method.equals("GET");
            case "register": case "login": case "logout": case "chat": case "lobby":
                return method.equals("POST");
            case "moderation": return method.equals("GET")||method.equals("POST");
            case "account": return method.equals("DELETE");
            default: return false;
        }
    }
    private static JSONObject execute(String id,JSONObject request) {
        HttpsURLConnection connection=null;
        try {
            String path=request.getString("path"),method=request.getString("method"),token=request.optString("token",""),body=request.optString("body","");
            if(path.length()>4096 || path.indexOf('#')>=0 || path.indexOf('\\')>=0 || (!token.isEmpty()&&!token.matches("[a-f0-9]{64}")))
                return error(id,"BAD_REQUEST","Ungültige Online-Anfrage.");
            URI uri=new URI("/api/"+path);
            String route=uri.getRawPath();
            if(route==null||!route.startsWith("/api/")||!routeAllowed(route.substring(5),method)||
                (method.equals("GET")&&!body.isEmpty())||(uri.getRawQuery()!=null&&!method.equals("GET")))
                return error(id,"BAD_REQUEST","Ungültige Online-Anfrage.");
            byte[] data=body.getBytes(StandardCharsets.UTF_8);
            if(data.length>MAX_REQUEST)return error(id,"BAD_REQUEST","Online-Anfrage zu groß.");
            // Fixed HTTPS host with normal Android certificate and hostname checks.
            connection=(HttpsURLConnection)new URL(SERVER+uri.toASCIIString()).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(18000);
            connection.setUseCaches(false);
            connection.setRequestMethod(method);
            connection.setRequestProperty("Accept","application/json");
            connection.setRequestProperty("Content-Type","application/json; charset=utf-8");
            if(!token.isEmpty())connection.setRequestProperty("Authorization","Bearer "+token);
            if(data.length>0){
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(data.length);
                try(OutputStream out=connection.getOutputStream()){out.write(data);}
            }
            int status=connection.getResponseCode();
            if(status>=300&&status<400)return error(id,"REDIRECT","Unerwartete Weiterleitung des Spielservers.");
            InputStream stream=status>=400?connection.getErrorStream():connection.getInputStream();
            if(stream==null)return error(id,"BAD_RESPONSE","Leere Antwort des Spielservers (HTTP "+status+").");
            String response;
            try(InputStream in=stream; ByteArrayOutputStream buffer=new ByteArrayOutputStream()){
                byte[] chunk=new byte[8192];int count;
                while((count=in.read(chunk))!=-1){if(buffer.size()+count>MAX_RESPONSE)return error(id,"BAD_RESPONSE","Serverantwort zu groß.");buffer.write(chunk,0,count);}
                response=new String(buffer.toByteArray(),StandardCharsets.UTF_8);
            }
            return new JSONObject().put("id",id).put("status",status).put("body",response);
        } catch(java.net.SocketTimeoutException e){return error(id,"TIMEOUT","Zeitüberschreitung beim Spielserver. Bitte erneut versuchen.");}
        catch(java.net.UnknownHostException e){return error(id,"DNS","Spielserver konnte nicht gefunden werden. Bitte deine Internetverbindung prüfen.");}
        catch(javax.net.ssl.SSLException e){return error(id,"TLS","Sichere Verbindung zum Spielserver konnte nicht hergestellt werden.");}
        catch(Exception e){return error(id,"NETWORK","Spielserver ist momentan nicht erreichbar. Bitte erneut versuchen.");}
        finally{if(connection!=null)connection.disconnect();}
    }
}
