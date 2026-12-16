package app.budgetpanda.securelauncher;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintManager;
import android.text.InputType;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.webkit.*;
import android.widget.*;

import java.io.ByteArrayInputStream;

/** Private Android screen. Only the chosen site may occupy the top frame. */
public final class WorkspaceActivity extends Activity {
    private Ui ui;
    private ServerAddress site;
    private LinearLayout root;
    private ScrollView error;
    private TextView errorText;
    private ProgressBar progress;
    private WebView web;
    private Files files;
    private boolean failed=true,unlocking,opened;
    private int generation;
    private long backgroundAt;
    private long navigation;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Runnable expired=()->fail("This site is taking too long. Check your connection and the server address.");

    @Override protected void onCreate(Bundle saved) {
        if(Ui.night(this))setTheme(android.R.style.Theme_Material_NoActionBar);
        super.onCreate(saved);
        try { site=ServerAddress.parse(getIntent().getStringExtra("site")); }
        catch(IllegalArgumentException e){ finish(); return; }
        ui=new Ui(this);
        root=ui.column();
        LinearLayout top=new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        top.setPadding(ui.dp(4),0,ui.dp(3),0);
        Button change=ui.action("Change URL",false,v->finish());
        top.addView(change,new LinearLayout.LayoutParams(-2,-2));
        TextView host=ui.text(site.localHttp?site.origin:site.origin.substring(8),13,site.localHttp?(ui.dark?0xffffc694:0xff855310):ui.muted,false);
        host.setSingleLine(true);
        host.setEllipsize(TextUtils.TruncateAt.MIDDLE);
        host.setGravity(Gravity.CENTER);
        host.setContentDescription("Connected address "+site.origin);
        host.setOnClickListener(v->new AlertDialog.Builder(this).setTitle("Workspace address")
                .setMessage(site.display).setPositiveButton("OK",null).show());
        top.addView(host,new LinearLayout.LayoutParams(0,ui.dp(49),1));
        Button more=ui.action("\u22ee",false,this::options);
        more.setTextSize(23);
        more.setPadding(0,0,0,0);
        more.setContentDescription("Workspace options");
        top.addView(more,ui.dp(48),ui.dp(49));
        root.addView(top,-1,-2);
        progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        progress.setProgressTintList(android.content.res.ColorStateList.valueOf(ui.accent));
        root.addView(progress,-1,ui.dp(3));
        error=new ScrollView(this);
        error.setFillViewport(true);
        LinearLayout details=ui.column();
        error.addView(details,new ScrollView.LayoutParams(-1,-2));
        details.setPadding(ui.dp(29),ui.dp(16),ui.dp(29),ui.dp(16));
        details.setGravity(Gravity.CENTER_VERTICAL);
        ui.add(details,ui.text("Couldn’t open the workspace",23,ui.ink,true),0);
        errorText=ui.text("",15,ui.muted,false);
        errorText.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        ui.add(details,errorText,13);
        ui.add(details,ui.action("Try again",true,v->open()),20);
        ui.add(details,ui.action("Edit address",false,v->finish()),6);
        ui.add(details,ui.action("Open in browser",false,v->external()),0);
        error.setVisibility(View.GONE);
        root.addView(error,new LinearLayout.LayoutParams(-1,0,1));
        ui.mount(root,ui.card);
        if (Build.VERSION.SDK_INT>=33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::back);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        unlock();
    }
    private void unlock(){
        android.app.KeyguardManager km=(android.app.KeyguardManager)getSystemService(KEYGUARD_SERVICE);
        if(km!=null && km.isDeviceSecure()){
            try{
                unlocking=true;
                if(web!=null)web.setVisibility(View.INVISIBLE);
                Intent intent=km.createConfirmDeviceCredentialIntent("Open Budget-Panda",site.origin);
                if(intent==null){finish();return;}
                startActivityForResult(intent,7001);
            }catch(RuntimeException e){finish();}
        }else if(!opened){open();}
        else if(web!=null&&!failed)web.setVisibility(View.VISIBLE);
    }
    private void open(){
        opened=true;
        final int step=++generation;
        dispose();
        failed=true;
        error.setVisibility(View.GONE);
        progress.setVisibility(View.VISIBLE);
        progress.setIndeterminate(true);
        if(site.localHttp){launch();return;}
        new Thread(()->{
            final Discovery.Result answer=Discovery.inspect(site);
            main.post(()->{
                if(step!=generation||isFinishing()||isDestroyed())return;
                if(answer==Discovery.Result.CURRENT){launch();return;}
                if(answer==Discovery.Result.PREVIOUS){
                    new AlertDialog.Builder(this).setTitle("Older workspace")
                        .setMessage("This server cannot confirm its API version. Continue only if you trust "+site.origin+".")
                        .setPositiveButton("Continue",(d,w)->launch()).setNegativeButton("Cancel",(d,w)->finish())
                        .setCancelable(false).show();return;
                }
                fail(answer==Discovery.Result.UNSUPPORTED?"The site reports an incompatible Budget-Panda version. Check the address or upgrade the app.":"Could not verify the site. Check TLS, the address and /budget-panda.json.");
            });
        },"workspace-discovery").start();
    }
    private void launch(){
        progress.setIndeterminate(false);
        dispose();
        failed=false;
        error.setVisibility(View.GONE);
        try {
            WebView.setWebContentsDebuggingEnabled(false);
            web=new WebView(this);
            web.setSaveEnabled(false);
            web.setBackgroundColor(ui.card);
            if(unlocking||backgroundAt!=0)web.setVisibility(View.INVISIBLE);
            WebSettings s=web.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setAllowContentAccess(false);
            s.setAllowFileAccess(false);
            s.setAllowFileAccessFromFileURLs(false);
            s.setAllowUniversalAccessFromFileURLs(false);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setSafeBrowsingEnabled(true);
            s.setGeolocationEnabled(false);
            s.setMediaPlaybackRequiresUserGesture(true);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
            s.setSupportMultipleWindows(false);
            CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
            web.setWebViewClient(new Client());
            files=new Files(this,site,web);
            web.setWebChromeClient(new WebChromeClient(){
                @Override public void onProgressChanged(WebView v,int n){
                    if(v==web && !failed) progress.setProgress(n);
                }
                @Override public boolean onConsoleMessage(ConsoleMessage m){return true;}
                @Override public void onPermissionRequest(PermissionRequest request){request.deny();}
                @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
                    return v==web && !failed && files.choose(callback,params);
                }
            });
            web.setDownloadListener(files);
            root.addView(web,new LinearLayout.LayoutParams(-1,0,1));
            navigate(site.entry);
        } catch (RuntimeException e){
            fail("Android System WebView is unavailable. Enable or update it, then try again.");
        }
    }
    private void navigate(String url) {
        if(web==null || !site.owns(url))return;
        loading();
        web.loadUrl(url);
    }
    private void loading() {
        navigation++;
        progress.setProgress(0);
        progress.setVisibility(View.VISIBLE);
        main.removeCallbacks(expired);
        main.postDelayed(expired,30000);
    }
    private void fail(String message){
        if(isFinishing() || isDestroyed())return;
        failed=true;
        main.removeCallbacks(expired);
        progress.setVisibility(View.INVISIBLE);
        if(web!=null){web.setVisibility(View.GONE);web.stopLoading();}
        errorText.setText(message);
        error.setVisibility(View.VISIBLE);
    }
    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
            if(v!=web || failed)return true;
            String url=r.getUrl().toString();
            if(!r.isForMainFrame())return !site.resourceAllowed(url);
            if(site.owns(url))return false;
            if(r.isRedirect()) fail("The server redirected to a different site. Use Change URL to enter the final trusted address.");
            else message("This link leaves your workspace. Use Change URL to open another site.");
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req) {
            String url=req.getUrl().toString();
            if(req.isForMainFrame()?site.owns(url):site.resourceAllowed(url))return null;
            return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",null,new ByteArrayInputStream(new byte[0]));
        }
        @Override public void onPageStarted(WebView v,String url,Bitmap icon) {
            if(v!=web || failed)return;
            if(!site.owns(url)){fail("The site tried to leave your selected address.");return;}
            loading();
        }
        @Override public void onPageFinished(WebView v,String url) {
            if(v!=web || failed || !site.owns(url))return;
            main.removeCallbacks(expired);
            progress.setVisibility(View.INVISIBLE);
            CookieManager.getInstance().flush();
            // Old WebView engines can download the site yet leave its React root empty.
            // Check only an empty Budget-Panda shell. Ignore other sites and stale callbacks.
            final long page=navigation;
            main.postDelayed(()->checkStartup(v,page),3000);
        }
        @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError e) {
            if(v!=web || failed || !req.isForMainFrame())return;
            if(e.getErrorCode()==ERROR_FAILED_SSL_HANDSHAKE)
                fail("The secure connection failed. Check that the server has a valid HTTPS certificate.");
            else fail("Check the address, port and network. For a local server, use its LAN address and connect to the same Wi-Fi.");
        }
        @Override public void onReceivedHttpError(WebView v,WebResourceRequest req,WebResourceResponse response) {
            if(v==web && !failed && req.isForMainFrame())
                fail("The server returned HTTP "+response.getStatusCode()+". Check the deployment address and its access settings.");
        }
        @Override public void onReceivedSslError(WebView v,SslErrorHandler handler,SslError error){
            handler.cancel();
            if(v==web && site.owns(error.getUrl()))
                fail("Android could not verify this site’s certificate. Check the hostname and certificate before connecting.");
        }
        @Override public boolean onRenderProcessGone(WebView v,RenderProcessGoneDetail details) {
            if(v==web){dispose();fail("The web viewer stopped. Tap Try again to restart it.");}
            return true;
        }
    }
    private void checkStartup(WebView view,long page) {
        if(web!=view || failed || navigation!=page || !site.owns(view.getUrl()))return;
        String script="(function(){var root=document.getElementById('root');"+
            "return !!(root && !root.firstChild && document.title.indexOf('Budget-Panda')!==-1 && "+
            "(typeof String.prototype.replaceAll!=='function' || typeof Promise.allSettled!=='function'));})()";
        view.evaluateJavascript(script,result->{
            if(web==view && !failed && navigation==page && "true".equals(result))
                fail("This version of Android System WebView cannot run Budget-Panda. Update Android System WebView or Chrome, then try again. You can also use an updated browser.");
        });
    }
    private void external(){
        // Only explicit user action can leave the app. Never forward a page token.
        try {startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(site.entry)).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(RuntimeException e){message("No browser is available.");}
    }
    private void options(View anchor){
        if(web==null){message("Check the server address first.");return;}
        PopupMenu menu=new PopupMenu(this,anchor);
        menu.getMenu().add(0,1,1,"Reload workspace");
        if(!site.localHttp && !failed)menu.getMenu().add(0,2,2,"Open sign-in link");
        if(!failed)menu.getMenu().add(0,3,3,"Print / Save PDF");
        menu.getMenu().add(0,4,4,"Open in browser");
        menu.setOnMenuItemClickListener(i->{
            switch(i.getItemId()){
                case 1:open();break;
                case 2:email();break;
                case 3:
                    try{
                        PrintManager pm=(PrintManager)getSystemService(PRINT_SERVICE);
                        pm.print("Budget-Panda",web.createPrintDocumentAdapter("Budget-Panda"),null);
                    }catch(RuntimeException e){message("Printing is not available on this device.");}
                    break;
                case 4:external();break;
            }
            return true;
        });
        menu.show();
    }
    private void email(){
        EditText entry=new EditText(this);
        entry.setHint("Paste the email link");
        entry.setMaxLines(2);
        entry.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        entry.setSaveEnabled(false);
        entry.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        entry.setImeOptions(EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        AlertDialog popup=new AlertDialog.Builder(this).setTitle("Open sign-in link")
            .setMessage("Use only a sign-in or recovery email you requested in this app. Copy its link without opening it first.")
            .setView(entry).setPositiveButton("Continue",null).setNegativeButton("Cancel",null).create();
        if(popup.getWindow()!=null)popup.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        popup.setOnDismissListener(d->entry.setText(""));
        popup.setOnShowListener(d->popup.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String link=entry.getText().toString().trim();
            entry.setText("");
            if(!EmailLink.valid(site,link)){entry.setError("Use a Supabase email link for this workspace, or its confirmation URL.");return;}
            popup.dismiss();
            final WebView current=web;
            progress.setVisibility(View.VISIBLE);
            new Thread(()->{
                String result=EmailLink.resolve(site,link);
                runOnUiThread(()->{
                    if(isFinishing() || isDestroyed() || current!=web || failed)return;
                    progress.setVisibility(View.INVISIBLE);
                    if(result!=null)navigate(result);
                    else message("Couldn’t confirm this link. Check your connection or request a new email.");
                });
            },"email-confirmation").start();
        }));
        popup.show();
        popup.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
    }
    void message(String message){Toast.makeText(this,message,Toast.LENGTH_LONG).show();}
    private void back(){
        if(!failed && web!=null && web.canGoBack())web.goBack();
        else finish();
    }
    @Override public void onBackPressed(){back();}
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if(request==7001){
            unlocking=false;backgroundAt=0;
            if(result!=RESULT_OK){finish();return;}
            if(!opened)open();else if(web!=null&&!failed)web.setVisibility(View.VISIBLE);
            return;
        }
        if(files!=null)files.result(request,result,data);
    }
    @Override protected void onPause(){
        if(!unlocking)backgroundAt=android.os.SystemClock.elapsedRealtime();
        if(web!=null){
            web.setVisibility(View.INVISIBLE);
            web.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume(){
        super.onResume();
        if(!unlocking&&backgroundAt!=0&&android.os.SystemClock.elapsedRealtime()-backgroundAt>=60000)unlock();
        backgroundAt=0;
        if(web!=null&&!unlocking&&!isFinishing()){
            web.onResume();
            if(!failed)web.setVisibility(View.VISIBLE);
        }
    }
    private void dispose(){
        main.removeCallbacks(expired);
        if(files!=null){files.close();files=null;}
        WebView old=web;
        web=null;
        if(old!=null) {
            root.removeView(old);
            old.destroy();
        }
    }
    @Override protected void onDestroy(){
        generation++;main.removeCallbacksAndMessages(null);
        dispose();
        super.onDestroy();
    }
}
