package app.budgetpanda.securelauncher;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** The launcher accepts input only from its own URL form. It never follows incoming intents. */
public final class MainActivity extends Activity {
    private EditText address;
    private CheckBox remember;
    private Button forget;
    private SharedPreferences prefs;
    private Ui ui;
    private boolean launching;
    private static final String SAVED = "rememberedSite";

    @Override protected void onCreate(Bundle state) {
        if(Ui.night(this))setTheme(android.R.style.Theme_Material_NoActionBar);
        super.onCreate(state);
        ui = new Ui(this);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        prefs=getPreferences(MODE_PRIVATE);
        // Do not inherit any automatically populated launcher address from 1.1.1.
        prefs.edit().remove("origin").apply();
        ScrollView screen=new ScrollView(this);
        screen.setFillViewport(true);
        screen.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
        LinearLayout wrap=ui.column();
        wrap.setGravity(Gravity.CENTER);
        int gutter=ui.dp(22);
        wrap.setPadding(gutter,ui.dp(28),gutter,ui.dp(24));
        screen.addView(wrap,new ScrollView.LayoutParams(-1,-2));
        LinearLayout content=ui.column();
        wrap.addView(content,new LinearLayout.LayoutParams(-1,-2));
        wrap.addOnLayoutChangeListener((v,l,t,r,b,ol,ot,or,ob)->{
            int w=Math.min(ui.dp(464),r-l-2*gutter);
            if(w>0 && w!=content.getLayoutParams().width){
                ViewGroup.LayoutParams p=content.getLayoutParams(); p.width=w; content.setLayoutParams(p);
            }
        });
        LinearLayout brand=new LinearLayout(this);
        brand.setGravity(Gravity.CENTER_VERTICAL);
        ImageView icon=new ImageView(this);
        icon.setImageResource(getResources().getIdentifier("panda","drawable",getPackageName()));
        icon.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        brand.addView(icon,ui.dp(51),ui.dp(51));
        TextView wordmark=ui.text("Budget-Panda",22,ui.ink,true);
        wordmark.setPadding(ui.dp(10),0,0,0);
        brand.addView(wordmark);
        ui.add(content,brand,0);
        TextView heading=ui.text("Open your workspace",29,ui.ink,true);
        heading.setTypeface(Typeface.DEFAULT_BOLD);
        heading.setLetterSpacing(-0.03f);
        ui.add(content,heading,30);
        ui.add(content,ui.text("Use the address from Settings → Connect Android.",16,ui.muted,false),8);
        LinearLayout card=ui.column();
        int inset=ui.dp(19);
        card.setPadding(inset,ui.dp(22),inset,ui.dp(20));
        card.setBackground(ui.shape(ui.card,21,ui.border));
        ui.add(content,card,23);
        TextView label=ui.text("Workspace URL",14,ui.ink,true);
        ui.add(card,label,0);
        address=new EditText(this);
        address.setId(View.generateViewId());
        label.setLabelFor(address.getId());
        address.setSingleLine(true);
        address.setTextSize(16);
        address.setTextColor(ui.ink);
        address.setHintTextColor(ui.muted);
        address.setHint("https://budget.example.org");
        address.setSaveEnabled(false);
        address.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(2048)});
        address.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_URI|InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        address.setImeOptions(EditorInfo.IME_ACTION_GO|EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        address.setMinHeight(ui.dp(55));
        address.setPadding(ui.dp(13),ui.dp(10),ui.dp(13),ui.dp(10));
        address.setBackground(ui.shape(ui.card,12,ui.outline));
        address.setOnFocusChangeListener((v,focus)->v.setBackground(ui.shape(ui.card,12,focus?ui.accent:ui.outline)));
        address.setOnEditorActionListener((v,action,event)->{
            if(action==EditorInfo.IME_ACTION_GO) {submit();return true;}
            return false;
        });
        ui.add(card,address,9);
        ui.add(card,ui.text("Enter a trusted website or an IP address with its port.",13,ui.muted,false),9);
        remember=new CheckBox(this);
        remember.setText("Remember this address");
        remember.setTextSize(14);
        remember.setTextColor(ui.ink);
        remember.setMinHeight(ui.dp(48));
        remember.setButtonTintList(ColorStateList.valueOf(ui.accent));
        remember.setPadding(ui.dp(6),0,0,0);
        ui.add(card,remember,5);
        Button open=ui.action("Open workspace",true,v->submit());
        open.setMinHeight(ui.dp(52));
        ui.add(card,open,7);
        forget=ui.action("Forget saved address",false,v->{
            prefs.edit().remove(SAVED).apply();
            address.setText(""); address.setError(null);
            remember.setChecked(false);
            forget.setVisibility(View.GONE);
            address.requestFocus();
        });
        ui.add(card,forget,6);
        String initial=prefs.getString(SAVED,"");
        if(!initial.isEmpty()) {
            try {
                address.setText(ServerAddress.parse(initial).display);
                address.setSelection(address.length());remember.setChecked(true);
            } catch(IllegalArgumentException e){ prefs.edit().remove(SAVED).apply(); }
        }
        forget.setVisibility(remember.isChecked()?View.VISIBLE:View.GONE);
        TextView safety=ui.text("Use HTTPS for family accounts. Private HTTP addresses open local test groups only.",13,ui.muted,false);
        safety.setPadding(ui.dp(5),0,ui.dp(5),0);
        ui.add(content,safety,18);
        if(android.os.Build.VERSION.SDK_INT>=28)heading.setAccessibilityHeading(true);
        wrap.setFocusableInTouchMode(true);
        wrap.requestFocus();
        ui.mount(screen,ui.paper);
    }
    @Override protected void onResume() {
        super.onResume(); launching=false;
    }
    private void submit(){
        if(launching)return;
        final ServerAddress site;
        try { site=ServerAddress.parse(address.getText().toString()); }
        catch(IllegalArgumentException e){address.requestFocus();address.setError(e.getMessage());return;}
        address.setError(null);
        if(site.localHttp){
            new AlertDialog.Builder(this).setTitle("Open local test groups?")
                .setMessage(site.origin+"\n\nThis connection is unencrypted. Use sample data only.")
                .setNegativeButton("Cancel",null)
                .setPositiveButton("Open groups",(dialog,which)->open(site)).show();
        } else open(site);
    }
    private void open(ServerAddress site) {
        if(launching)return;
        launching=true;
        ((InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(address.getWindowToken(),0);
        SharedPreferences.Editor edit=prefs.edit();
        if(remember.isChecked())edit.putString(SAVED,site.display);else edit.remove(SAVED);
        edit.apply();
        forget.setVisibility(remember.isChecked()?View.VISIBLE:View.GONE);
        startActivity(new Intent(this, WorkspaceActivity.class).putExtra("site",site.display));
    }
}
