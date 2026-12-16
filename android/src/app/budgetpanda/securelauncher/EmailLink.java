package app.budgetpanda.securelauncher;

import java.net.URI;
import java.net.URLDecoder;
import java.util.HashMap;
import java.util.Map;
import javax.net.ssl.HttpsURLConnection;

/** Accept only the site's own PKCE callback or a hosted Supabase confirmation pointing to it. */
public final class EmailLink {
    private EmailLink(){}
    private static Map<String,String> fields(URI uri) throws Exception{
        Map<String,String> params=new HashMap<>();
        String query=uri.getRawQuery();
        if(query!=null)for(String pair:query.split("&")){
            int i=pair.indexOf('=');
            if(i<=0)throw new IllegalArgumentException();
            String key=pair.substring(0,i);
            if(params.containsKey(key))throw new IllegalArgumentException();
            params.put(key,URLDecoder.decode(pair.substring(i+1),"UTF-8"));
        }
        return params;
    }
    private static boolean callback(ServerAddress site, String target, boolean withCode) throws Exception{
        if(!site.owns(target))return false;
        URI url=ServerAddress.absolute(target);
        if(url.getRawFragment()!=null)return false;
        String path=url.getRawPath().isEmpty()?"/":url.getRawPath();
        if(!path.equals(ServerAddress.absolute(site.entry).getRawPath()))return false;
        Map<String,String> values=fields(url);
        if(withCode){
            String code=values.remove("code");
            if(code==null || !code.matches("[a-zA-Z0-9._~-]{1,2048}"))return false;
        }
        if("cloud".equals(values.get("workspace")))values.remove("workspace");
        if("guest".equals(values.get("area")))values.remove("area");
        return values.isEmpty();
    }
    public static boolean valid(ServerAddress site,String input){
        if(site.localHttp)return false;
        try {
            if(callback(site,input,true))return true;
            URI url=ServerAddress.absolute(input);
            if(!"https".equals(url.getScheme()) || !url.getHost().matches("[a-z0-9-]+[.]supabase[.]co")
                    || url.getPort()!=-1 || !"/auth/v1/verify".equals(url.getRawPath()) || url.getRawFragment()!=null)return false;
            Map<String,String> params=fields(url);
            String destination=params.get("redirect_to"), type=params.get("type");
            return params.size()==3 && type!=null && type.matches("signup|email|magiclink|invite|recovery")
                    && params.containsKey("token") && params.get("token").matches("[a-zA-Z0-9._~-]{8,2048}")
                    && destination!=null && callback(site,destination,false);
        } catch(Exception e){return false;}
    }
    public static String resolve(ServerAddress site,String input) {
        if(!valid(site,input))return null;
        if(site.owns(input))return input;
        HttpsURLConnection connection=null;
        try{
            connection=(HttpsURLConnection)new URI(input).toURL().openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(10000);
            connection.setUseCaches(false);
            int status=connection.getResponseCode();
            if(status<300 || status>=400)return null;
            String redirect=connection.getHeaderField("Location");
            return callback(site,redirect,true)?redirect:null;
        }catch(Exception ignored){return null;}
        finally{if(connection!=null)connection.disconnect();}
    }
}
