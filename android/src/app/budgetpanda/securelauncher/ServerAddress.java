package app.budgetpanda.securelauncher;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.regex.Pattern;

/** A user chooses a site, never a launcher-supplied default, intent or credential. */
public final class ServerAddress {
    private static final Pattern V4 = Pattern.compile("[0-9]+([.][0-9]+){3}");
    private static final Pattern DNS = Pattern.compile("(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:[.][a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*");
    public final String origin, entry, display;
    public final boolean localHttp;
    private ServerAddress(String origin, boolean http, String path, String query) {
        this.origin = origin;
        this.localHttp = http;
        display = origin + (path.equals("/") ? "" : path)
                + (query == null || http ? "" : "?" + query);
        entry = origin + path + (http ? "?area=groups" : query == null ? "" : "?" + query);
    }
    public static ServerAddress parse(String input) {
        String raw = input == null ? "" : input.trim();
        if (raw.isEmpty()) throw new IllegalArgumentException("Enter your Budget-Panda website or server address.");
        if (raw.length() > 2048 || raw.startsWith("//")) throw invalid();
        if (!raw.contains("://")) raw = "https://" + raw;
        URI u = absolute(raw);
        String origin = originOf(u);
        String path = u.getRawPath();
        if (path.isEmpty()) path = "/";
        if (!path.matches("/[a-zA-Z0-9._~/-]*") || path.contains("//") ||
                !u.normalize().getRawPath().equals(u.getRawPath()) ||
                path.matches(".*/[.]{1,2}(/.*)?")) throw invalid();
        String q = u.getRawQuery();
        if (u.getRawFragment()!=null || q!=null && !q.matches(
            "workspace=(device|online|cloud|choose)|area=(groups|guest)(&workspace=cloud)?|view=(trips|groups)"))
            throw new IllegalArgumentException("Enter your site address. Use the workspace menu for a private sign-in link.");
        boolean http = origin.startsWith("http:");
        if (http && q!=null && !q.equals("area=groups"))
            throw new IllegalArgumentException("Use HTTPS for accounts and budget data.");
        return new ServerAddress(origin,http,path,q);
    }
    static URI absolute(String url) {
        if (url == null || url.length()>12288 || url.indexOf('\\')>=0) throw invalid();
        try {
            URI u = new URI(url).parseServerAuthority();
            if (!u.isAbsolute() || u.isOpaque() || u.getHost()==null ||
                    u.getRawUserInfo()!=null || u.getRawAuthority()==null) throw invalid();
            return u;
        } catch (URISyntaxException e) { throw invalid(); }
    }
    static String originOf(URI u) {
        String scheme = u.getScheme().toLowerCase(Locale.US);
        boolean http = scheme.equals("http");
        if (!http && !scheme.equals("https")) throw invalid();
        String host = u.getHost().toLowerCase(Locale.US);
        if (host.indexOf(':')>=0 && !host.startsWith("[")) host="["+host+"]";
        int port = u.getPort();
        if (port==0 || port>65535 || u.getRawAuthority().endsWith(":") ||
                host.contains("%") || u.getRawAuthority().contains("%")) throw invalid();
        boolean local = host.equals("localhost") || host.equals("[::1]");
        if (V4.matcher(host).matches()) {
            String[] parts=host.split("[.]");
            int[] n=new int[4];
            for(int i=0;i<4;i++) {
                if (parts[i].length()>3 || parts[i].length()>1 && parts[i].charAt(0)=='0') throw invalid();
                n[i]=Integer.parseInt(parts[i]);
                if(n[i]>255) throw invalid();
            }
            local=n[0]==10 || n[0]==127 || n[0]==192 && n[1]==168 ||
                    n[0]==172 && n[1]>=16 && n[1]<=31;
        } else if (!host.startsWith("[") && (!DNS.matcher(host).matches() ||
                host.matches(".*(?:^|[.])(?:[0-9]+|0x[0-9a-f]+)$"))) throw invalid();
        if(http && !local)
            throw new IllegalArgumentException("Use HTTPS for a public server. HTTP is for private IPv4 test sites only.");
        return scheme + "://" + host + (port==-1 || port==(http?80:443) ? "" : ":" + port);
    }
    public boolean owns(String url) {
        try {return origin.equals(originOf(absolute(url)));}
        catch(IllegalArgumentException ignored){return false;}
    }
    public boolean resourceAllowed(String url) {
        if(url==null)return false;
        if (url.startsWith("blob:")) return owns(url.substring(5));
        if (url.startsWith("data:")) return true;
        return owns(url) || (!localHttp && url.startsWith("https://"));
    }
    private static IllegalArgumentException invalid(){
        return new IllegalArgumentException("Enter a valid URL, such as https://example.vercel.app or http://192.168.1.20:5173.");
    }
}
