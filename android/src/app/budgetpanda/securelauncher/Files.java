package app.budgetpanda.securelauncher;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.DownloadListener;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import org.json.JSONObject;
import org.json.JSONTokener;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.util.UUID;

/** User-selected documents only. No storage permission or JavaScript-to-Java bridge. */
final class Files implements DownloadListener {
    private static final int PICK=420, SAVE=421, LIMIT=16*1024*1024;
    private final WorkspaceActivity activity;
    private final ServerAddress site;
    private final WebView web;
    private boolean closed, reading;
    private byte[] pending;
    private ValueCallback<Uri[]> picker;
    private String transfer;
    Files(WorkspaceActivity a, ServerAddress s, WebView w){activity=a;site=s;web=w;}

    boolean choose(ValueCallback<Uri[]> next, WebChromeClient.FileChooserParams params){
        if(picker!=null || closed || !site.owns(web.getUrl()) || params.getMode()!=WebChromeClient.FileChooserParams.MODE_OPEN)return false;
        Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*")
                .addCategory(Intent.CATEGORY_OPENABLE)
                .putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"image/webp","image/jpeg","image/png","text/csv","text/plain","application/csv","application/vnd.ms-excel","text/comma-separated-values"});
        picker=next;
        try {activity.startActivityForResult(pick,PICK);}
        catch(RuntimeException e){ picker=null;next.onReceiveValue(null);activity.message("No document picker is available."); }
        return true;
    }

    void result(int request,int code,Intent data) {
        Uri uri=(code==Activity.RESULT_OK && data!=null)?data.getData():null;
        if(uri!=null && (!"content".equals(uri.getScheme()) || uri.getAuthority()==null)) uri=null;
        if(request==PICK && picker!=null) {
            ValueCallback<Uri[]> callback=picker;picker=null;
            callback.onReceiveValue(uri!=null && site.owns(web.getUrl())?new Uri[]{uri}:null);
        }else if(request==SAVE && pending!=null) {
            byte[] payload=pending; pending=null;
            if(uri==null)return;
            final Uri file=uri;
            new Thread(()->{
                boolean ok=false;
                try(OutputStream out=activity.getContentResolver().openOutputStream(file,"wt")){
                    if(out!=null){out.write(payload);out.flush();ok=true;}
                }catch(Exception e){ok=false;}
                String message=ok ? "File saved" : "Couldn’t save the file. Choose a different folder.";
                activity.runOnUiThread(()->{if(!closed)activity.message(message);});
            },"report-save").start();
        }
    }

    @Override public void onDownloadStart(String url,String agent,String disposition,String mime,long size) {
        if(closed || reading || pending!=null)return;
        if(!site.owns(web.getUrl()) || url==null || !url.startsWith("blob:"+site.origin+"/") ||
                !url.substring(("blob:"+site.origin+"/").length()).matches("[A-Za-z0-9-]{1,128}")) {
            activity.message("For this file, use Open in browser from the workspace menu.");return;
        }
        if(size>LIMIT){activity.message("Choose a report under 16 MB.");return;}
        // Pull a bounded, origin-owned blob while the site's download URL is valid.
        // The page never receives a Java object or a method to open a local path.
        reading=true;
        transfer="bpExport"+UUID.randomUUID().toString().replace("-","");
        String key=JSONObject.quote(transfer);
        String js="(function(){let x=window["+key+"]={status:'wait'};"+
            "fetch("+JSONObject.quote(url)+").then(r=>r.blob()).then(b=>{"+
            "if(b.size>"+LIMIT+"||!b.size) throw Error();"+
            "const f=new FileReader();f.onload=()=>{x.data=f.result.split(',')[1];"+
            "x.status=b.type.startsWith('text/csv')?'csv':b.type.startsWith('application/pdf')?'pdf':b.type==='image/jpeg'?'jpg':'bad'};"+
            "f.onerror=()=>x.status='bad';f.readAsDataURL(b)}).catch(()=>x.status='bad');})()";
        web.evaluateJavascript(js,x->check(key,0));
    }
    private void check(String key,int attempt){
        if(closed || !reading)return;
        if(attempt>100 || !site.owns(web.getUrl())){fail();return;}
        web.evaluateJavascript("(window["+key+"]||{}).status",result->{
            if(closed)return;
            if("\"wait\"".equals(result)){web.postDelayed(()->check(key,attempt+1),100);return;}
            boolean pdf="\"pdf\"".equals(result);
            boolean jpg="\"jpg\"".equals(result);
            if(!pdf && !jpg && !"\"csv\"".equals(result)){fail();return;}
            chunk(key,pdf,jpg,0,new ByteArrayOutputStream());
        });
    }
    private void chunk(String key,boolean pdf,boolean jpg,int offset,ByteArrayOutputStream out){
        if(closed || !reading)return;
        if(!site.owns(web.getUrl())){fail();return;}
        int step=131072;
        web.evaluateJavascript("window["+key+"].data.slice("+offset+","+(offset+step)+")",encoded->{
            if(closed)return;
            try {
                Object decoded=new JSONTokener(encoded).nextValue();
                if(!(decoded instanceof String) || ((String)decoded).length()>step){fail();return;}
                String part=(String)decoded;
                byte[] bytes=Base64.decode(part,Base64.NO_WRAP);
                out.write(bytes,0,bytes.length);
                if(out.size()>LIMIT || offset>LIMIT*2){fail();return;}
                if(part.length()==step){chunk(key,pdf,jpg,offset+step,out);return;}
                if(out.size()==0){fail();return;}
                clearTransfer();
                pending=out.toByteArray();
                if(pdf && (pending.length<5 || pending[0]!='%' || pending[1]!='P' ||
                        pending[2]!='D' || pending[3]!='F' || pending[4]!='-')) {fail();return;}
                if(jpg && (pending.length<3 || pending[0]!=(byte)255 || pending[1]!=(byte)216 || pending[2]!=(byte)255)){fail();return;}
                Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(pdf?"application/pdf":jpg?"image/jpeg":"text/csv")
                        .putExtra(Intent.EXTRA_TITLE,pdf?"Budget-Panda-report.pdf":jpg?"receipt.jpg":"Budget-Panda-records.csv");
                activity.startActivityForResult(save,SAVE);
            }catch(Exception e){fail();}
        });
    }
    private void clearTransfer(){
        if(transfer!=null && !closed)web.evaluateJavascript("delete window["+JSONObject.quote(transfer)+"]",null);
        reading=false;transfer=null;
    }
    private void fail(){
        pending=null;clearTransfer();
        if(!closed)activity.message("Couldn’t export. Retry, or select Print / Save PDF from the menu.");
    }
    void close(){
        closed=true;reading=false;pending=null;
        if(picker!=null){picker.onReceiveValue(null);picker=null;}
    }
}
