package com.minibolides.app;

import android.os.Bundle;
import android.view.KeyEvent;
import android.view.Window;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.ServerPath;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Mises à jour du jeu : si une version plus récente que celle de l'APK a été téléchargée, c'est elle qui démarre.
        registerPlugin(MajPlugin.class);
        registerPlugin(TouchesPlugin.class);
        String jeu = MajPlugin.choisir(this);
        if (jeu != null) {
            bridgeBuilder.setServerPath(new ServerPath(ServerPath.PathType.BASE_PATH, jeu));
        }

        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // L'écran reste allumé tant que le jeu est au premier plan.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        enterImmersiveMode();
    }

    // Les boutons choisis par le joueur (volume, gâchettes…) passent au jeu avant le téléphone.
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        return TouchesPlugin.passer(event) || super.dispatchKeyEvent(event);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // Les barres peuvent réapparaître après une boîte de dialogue ou un retour dans l'application.
        if (hasFocus) {
            enterImmersiveMode();
        }
    }

    // Plein écran immersif : barre d'état et barre de navigation masquées ;
    // un balayage depuis le bord les fait réapparaître quelques secondes.
    private void enterImmersiveMode() {
        Window window = getWindow();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }
}
