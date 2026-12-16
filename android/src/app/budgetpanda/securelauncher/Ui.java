package app.budgetpanda.securelauncher;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.os.Build;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

final class Ui {
    final boolean dark;
    final int ink,accent,buttonColor,muted,paper,border,card,outline;
    final Activity a;
    static boolean night(Activity a) {
        return (a.getResources().getConfiguration().uiMode &
                android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;
    }
    Ui(Activity activity){
        a=activity;dark=night(a);
        ink=dark?0xfff7f6ff:0xff152243;
        accent=dark?0xffbeaaff:0xff4932b6;
        buttonColor=dark?0xff6445cf:0xff5034bf;
        muted=dark?0xffb9b8cf:0xff485673;
        paper=dark?0xff0a0a11:0xfff4f6fc;
        border=dark?0xff303047:0xffdadfea;
        card=dark?0xff151520:Color.WHITE;
        outline=dark?0xff87859c:0xff73809b;
    }
    int dp(int n){return Math.round(n*a.getResources().getDisplayMetrics().density);}
    void mount(View root, int color){
        Window window=a.getWindow();
        window.setStatusBarColor(color);
        window.setNavigationBarColor(color);
        window.getDecorView().setSystemUiVisibility(dark?0:View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR |
                View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if(Build.VERSION.SDK_INT>=33) a.setRecentsScreenshotEnabled(false);
        root.setBackgroundColor(color);
        if(Build.VERSION.SDK_INT>=35) root.setOnApplyWindowInsetsListener((v,i)->{
            android.graphics.Insets in=i.getInsets(android.view.WindowInsets.Type.systemBars()
                    |android.view.WindowInsets.Type.displayCutout()|android.view.WindowInsets.Type.ime());
            v.setPadding(in.left,in.top,in.right,in.bottom);
            return i;
        });
        a.setContentView(root);
    }
    LinearLayout column(){
        LinearLayout box=new LinearLayout(a);
        box.setOrientation(LinearLayout.VERTICAL);
        return box;
    }
    GradientDrawable shape(int color,int radius,int outline){
        GradientDrawable g=new GradientDrawable();
        g.setCornerRadius(dp(radius));
        g.setColor(color);
        if(outline!=0) g.setStroke(dp(1),outline);
        return g;
    }
    TextView text(String label, int size, int color, boolean bold) {
        TextView v=new TextView(a);
        v.setText(label);
        v.setTextSize(size);
        v.setTextColor(color);
        v.setTypeface(Typeface.create("sans-serif"+(bold?"-medium":""),Typeface.NORMAL));
        v.setLineSpacing(0,1.08f);
        v.setIncludeFontPadding(false);
        return v;
    }
    Button action(String title,boolean primary, View.OnClickListener click) {
        Button button=new Button(a);
        button.setText(title);
        button.setAllCaps(false);
        button.setTextSize(primary ? 16 : 14);
        button.setTypeface(Typeface.create("sans-serif-medium",Typeface.NORMAL));
        button.setTextColor(primary?Color.WHITE:accent);
        button.setPadding(dp(12),dp(10),dp(12),dp(10));
        button.setGravity(Gravity.CENTER);
        button.setMinHeight(dp(48));
        button.setMinWidth(dp(48));
        button.setMinimumWidth(dp(48));
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x308674df),
                shape(primary?buttonColor:Color.TRANSPARENT,14,0),shape(Color.WHITE,14,0)));
        button.setStateListAnimator(null);
        button.setOnClickListener(click);
        return button;
    }
    void add(LinearLayout parent, View view, int margin) {
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);
        lp.topMargin=dp(margin);
        parent.addView(view,lp);
    }
}
