package br.com.felphendeson.rodadasalmas;

import android.app.Activity;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;

/** Abre o jogo, que vai inteiro dentro do APK, em tela cheia e sem usar a internet. */
public class MainActivity extends Activity {
    /** Endereço fictício: dá ao jogo uma origem segura e fixa, e o save fica preso a ela. */
    private static final String HOST = "roda-das-almas.invalid";
    private static final Map<String, String> TIPOS = Map.of(
        "html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json",
        "png", "image/png", "svg", "image/svg+xml", "woff2", "font/woff2", "glb", "model/gltf-binary", "wasm", "application/wasm");

    private WebView web;
    private long ultimoVoltar;

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        abrir();
    }

    private void abrir() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fundo));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) android.util.Log.e("RodaDasAlmas", m.message());
                return true;
            }
        });
        setContentView(web);
        web.requestFocus();
        web.loadUrl("https://" + HOST + "/index.html");
        telaCheia();
    }

    private class Cliente extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost()) || u.getPath() == null) return null;
            String caminho = u.getPath().substring(1);
            String tipo = TIPOS.getOrDefault(caminho.substring(caminho.lastIndexOf('.') + 1), "application/octet-stream");
            boolean texto = tipo.startsWith("text/") || tipo.endsWith("json");
            try {
                return new WebResourceResponse(tipo, texto ? "utf-8" : null, getAssets().open(caminho));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !HOST.equals(r.getUrl().getHost());
        }

        /** Se o sistema matar a página por falta de memória, abre de novo em vez de fechar o app. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            v.destroy();
            abrir();
            return true;
        }
    }

    /** Voltar pausa ou fecha o menu aberto. Duas vezes seguidas manda o jogo para segundo plano. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getKeyCode() != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(e);
        // O Android transforma o B do gamepad em voltar, mas o jogo já lê esse botão direto.
        boolean doGamepad = (e.getFlags() & KeyEvent.FLAG_FALLBACK) != 0;
        if (!doGamepad && e.getAction() == KeyEvent.ACTION_UP && !e.isCanceled()) {
            long agora = SystemClock.uptimeMillis();
            if (agora - ultimoVoltar < 1500) {
                moveTaskToBack(true);
            } else {
                ultimoVoltar = agora;
                web.evaluateJavascript("for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'Escape', key: 'Escape' }))", null);
                Toast.makeText(this, R.string.sair, Toast.LENGTH_SHORT).show();
            }
        }
        return true;
    }

    @SuppressWarnings("deprecation")
    private void telaCheia() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.hide(WindowInsets.Type.systemBars());
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean foco) {
        super.onWindowFocusChanged(foco);
        if (foco) telaCheia();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
