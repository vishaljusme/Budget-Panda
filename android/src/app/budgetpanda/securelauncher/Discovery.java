package app.budgetpanda.securelauncher;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
import org.json.JSONArray;

/** Read only public capability metadata. Never accept account credentials from the descriptor. */
final class Discovery {
    enum Result { CURRENT, PREVIOUS, UNSUPPORTED, UNAVAILABLE }
    static Result inspect(ServerAddress site){
        HttpsURLConnection c=null;
        try{
            c=(HttpsURLConnection)new URL(site.origin+"/budget-panda.json").openConnection();
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestProperty("Accept","application/json");
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            int status=c.getResponseCode();
            if(status==404)return Result.PREVIOUS;
            if(status!=200 || c.getContentLengthLong()>16384)return Result.UNAVAILABLE;
            if(c.getContentType()==null || !"application/json".equalsIgnoreCase(c.getContentType().split(";",2)[0].trim()))return Result.UNSUPPORTED;
            ByteArrayOutputStream buf=new ByteArrayOutputStream();
            try(InputStream in=c.getInputStream()){
                byte[] b=new byte[2048];int n;
                while((n=in.read(b))!=-1){if(buf.size()+n>16384)return Result.UNSUPPORTED;buf.write(b,0,n);}
            }
            JSONObject d=new JSONObject(new String(buf.toByteArray(), StandardCharsets.UTF_8));
            if(!"budget-panda/mobile/1".equals(d.getString("format")))return Result.UNSUPPORTED;
            if(!d.has("apiVersion"))return Result.PREVIOUS;
            if(!Integer.valueOf(1).equals(d.opt("apiVersion")) ||
                    !Integer.valueOf(1).equals(d.opt("minClient")))return Result.UNSUPPORTED;
            if(!d.isNull("site")&&!site.origin.equals(d.getString("site")))return Result.UNSUPPORTED;
            JSONArray features=d.getJSONArray("capabilities");
            java.util.HashSet<String> supported=new java.util.HashSet<>();
            for(int i=0;i<features.length();i++)supported.add(features.getString(i));
            if(!supported.contains("web"))return Result.UNSUPPORTED;
            String mode=d.getString("mode");
            if(mode.equals("browser"))return d.isNull("project")&&supported.contains("device")?Result.CURRENT:Result.UNSUPPORTED;
            if(!mode.matches("managed|self-hosted|postgres") || !supported.contains("auth")||!supported.contains("rest")||!supported.contains("pkce"))return Result.UNSUPPORTED;
            String url=d.getJSONObject("project").getString("url");
            if(!url.startsWith("https://")||!url.equals(ServerAddress.parse(url).origin))return Result.UNSUPPORTED;
            if(mode.equals("postgres")&&!site.origin.equals(url))return Result.UNSUPPORTED;
            return Result.CURRENT;
        }catch(Exception e){return Result.UNAVAILABLE;}
        finally{if(c!=null)c.disconnect();}
    }
}
