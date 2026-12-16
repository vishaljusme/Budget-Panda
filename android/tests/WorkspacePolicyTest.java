import app.budgetpanda.securelauncher.EmailLink;
import app.budgetpanda.securelauncher.ServerAddress;

public final class WorkspacePolicyTest {
    static int checks;
    static void verify(boolean condition) {
        checks++;
        if (!condition) throw new AssertionError("Workspace check "+checks);
    }
    static void reject(String address){
        try{ServerAddress.parse(address);verify(false);}
        catch(IllegalArgumentException expected){checks++;}
    }
    public static void main(String[] args) {
        ServerAddress site=ServerAddress.parse(" HTTPS://WORK.EXAMPLE:443/ ");
        verify(site.display.equals("https://work.example"));
        verify(site.entry.equals("https://work.example/"));
        verify(ServerAddress.parse("demo.example/budget/").entry.equals("https://demo.example/budget/"));
        verify(ServerAddress.parse("demo.example/?workspace=device").entry.endsWith("/?workspace=device"));
        verify(ServerAddress.parse("https://demo.example/?workspace=cloud").entry.endsWith("/?workspace=cloud"));
        verify(ServerAddress.parse("https://demo.example/?area=guest&workspace=cloud").entry.endsWith("/?area=guest&workspace=cloud"));
        verify(ServerAddress.parse("https://203.0.113.8:8080/panda").entry.equals("https://203.0.113.8:8080/panda"));
        ServerAddress lan=ServerAddress.parse("http://192.168.1.8:8080");
        verify(lan.entry.equals("http://192.168.1.8:8080/?area=groups"));
        verify(lan.resourceAllowed("http://192.168.1.8:8080/index.js"));
        verify(!lan.resourceAllowed("http://192.168.1.9:8080/index.js"));
        verify(!lan.resourceAllowed("https://other.example/index.js"));
        verify(site.owns("https://work.example:443/?area=guest"));
        verify(site.owns("https://work.example/records?month=12"));
        verify(!site.owns("https://work.example.invalid"));
        verify(!site.owns("http://work.example"));
        verify(!site.owns("https://work.example:8443"));
        verify(!site.owns("https://a@work.example"));
        verify(!site.owns("intent://work.example"));
        verify(!site.owns("about:blank"));
        verify(!site.owns("https://work.example\\@example.org/"));
        verify(site.resourceAllowed("https://demo.supabase.co/rest/v1/records"));
        verify(!site.resourceAllowed("http://demo.supabase.co/rest/v1/records"));
        verify(!site.resourceAllowed("file:///demo"));
        verify(!site.resourceAllowed("content://local/doc"));
        verify(site.resourceAllowed("blob:https://work.example/test"));
        verify(!site.resourceAllowed("blob:https://other.example/test"));
        for(String s:new String[]{"https://example.org/?access_token=sample","https://example.org/../","http://192.168.0.2?workspace=online","https://example.org/%2fcallback",
                "https://example.org/./x","https://example.org//host","https://example.org/?redirect=https://example.net","ftp://example.org","https://user@example.org"})reject(s);
        String prefix="https://testproject.supabase.co/auth/v1/verify?type=magiclink&token=fixture-only&redirect_to=";
        String callback="https%3A%2F%2Fwork.example%2F%3Farea%3Dguest%26workspace%3Dcloud";
        verify(EmailLink.valid(site,prefix+callback));
        verify(EmailLink.valid(site,site.origin+"/?code=sample"));
        verify(EmailLink.valid(site,site.origin+"/?area=guest&workspace=cloud&code=sample"));
        verify(!EmailLink.valid(site,site.origin+"/?code=sample&code=other"));
        verify(!EmailLink.valid(site,prefix+"https%3A%2F%2Fother.example%2F"));
        verify(!EmailLink.valid(site,prefix.replace("supabase.co","supabase.co.example")+callback));
        verify(!EmailLink.valid(site,prefix+callback+"&redirect_to="+callback));
        verify(!EmailLink.valid(lan,prefix+callback));
        verify(!EmailLink.valid(site,"https://work.example/#access_token=sample"));
        System.out.println(checks+" Android workspace checks passed");
    }
}
