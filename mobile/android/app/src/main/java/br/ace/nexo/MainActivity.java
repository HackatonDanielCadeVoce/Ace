package br.ace.nexo;

import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {
    private static final String PREFS_UPGRADE = "minuano_upgrade_state";
    private static final String KEY_LAST_VERSION_CODE = "last_version_code";

    @Override
    protected void onCreate(android.os.Bundle savedInstanceState) {
        limparServiceWorkerPosAtualizacao();
        androidx.core.splashscreen.SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
    }

    /**
     * Limpa somente caches de Service Worker do WebView ao detectar troca de versionCode
     * (ex.: atualização de v1.7 -> v1.8), preservando Local Storage e pedidos salvos.
     * Deve rodar antes de super.onCreate(), antes de o Chromium inicializar o WebView.
     */
    private void limparServiceWorkerPosAtualizacao() {
        try {
            PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            long versaoAtual = PackageInfoCompat.getLongVersionCode(info);
            SharedPreferences prefs = getSharedPreferences(PREFS_UPGRADE, MODE_PRIVATE);
            long ultimaVersao = prefs.getLong(KEY_LAST_VERSION_CODE, -1L);
            if (ultimaVersao != versaoAtual) {
                File webviewDir = new File(getApplicationInfo().dataDir, "app_webview");
                String[] alvos = new String[] {
                    "Default/Service Worker",
                    "Service Worker",
                    "Default/Cache",
                    "Default/Code Cache",
                };
                for (String rel : alvos) {
                    apagarRecursivo(new File(webviewDir, rel));
                }
                prefs.edit().putLong(KEY_LAST_VERSION_CODE, versaoAtual).apply();
            }
        } catch (Exception ignored) {
            // Nunca bloquear a inicialização do app por erro de limpeza de cache legado.
        }
    }

    private static void apagarRecursivo(File alvo) {
        if (alvo == null || !alvo.exists()) return;
        File[] filhos = alvo.listFiles();
        if (filhos != null) {
            for (File filho : filhos) {
                apagarRecursivo(filho);
            }
        }
        //noinspection ResultOfMethodCallIgnored
        alvo.delete();
    }
}
