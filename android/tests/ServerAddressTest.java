import app.budgetpanda.securelauncher.ServerAddress;

public final class ServerAddressTest {
    public static void main(String[] args) {
        String[][] valid = {
            {"budget-panda.vercel.app","https://budget-panda.vercel.app"},
            {"  HTTPS://Example.ORG:443/  ","https://example.org"},
            {"192.168.1.2:5173","https://192.168.1.2:5173"},
            {"https://203.0.113.5:8443","https://203.0.113.5:8443"},
            {"http://10.0.0.1","http://10.0.0.1"},
            {"http://172.16.0.1","http://172.16.0.1"},
            {"http://172.31.255.254","http://172.31.255.254"},
            {"http://192.168.1.5:8080/","http://192.168.1.5:8080"},
            {"http://localhost:80","http://localhost"},
            {"http://127.0.0.1:3000","http://127.0.0.1:3000"},
            {"http://[::1]:3000/","http://[::1]:3000"},
            {"https://[2001:db8::1]:8443","https://[2001:db8::1]:8443"}
        };
        for (String[] pair : valid) {
            ServerAddress s = ServerAddress.parse(pair[0]);
            if (!s.origin.equals(pair[1]) || s.localHttp != pair[1].startsWith("http:")) throw new AssertionError(pair[0]);
        }
        String[] invalid = {null,"","http://example.org","http://203.0.113.5","http://172.32.0.1",
            "http://172.15.0.1","http://192.169.0.1","https://user:pw@example.org","https://example.org/?code=test",
            "https://example.org/#fragment","https://example.org:0","https://example.org:65536",
            "file:///tmp/test","about:blank","//example.org","https://example.org:","http://192.168.01.1",
            "https://127.1","https://2130706433","https://0x7f000001","https://999.1.1.1","https://example.org\\test",
            "https://a b.example","https://[fe80::1%25eth0]","http://localhost.example","workspace/details://example.org","/notes/https://example.org","?next=https://example.org"};
        for (String input : invalid) {
            try { ServerAddress.parse(input); }
            catch (IllegalArgumentException expected) { continue; }
            throw new AssertionError("Unexpectedly accepted " + input);
        }
        System.out.println((valid.length + invalid.length) + " Android address cases passed");
    }
}
