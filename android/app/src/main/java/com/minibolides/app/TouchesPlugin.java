package com.minibolides.app;

import android.view.InputDevice;
import android.view.KeyEvent;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONException;

/**
 * Boutons du téléphone choisis par le joueur : volume, gâchettes, touches d'une coque (voir js/touches.js).
 *
 * Le jeu dit quels boutons il veut ; eux seuls sont retirés au téléphone, le temps de la course.
 * Pendant que le joueur choisit un bouton, tous sont transmis, sauf « retour ».
 */
@CapacitorPlugin(name = "Touches")
public class TouchesPlugin extends Plugin {

    private static volatile TouchesPlugin actif;

    private volatile boolean tout;
    private volatile Set<String> codes = Collections.emptySet();
    /** Boutons dont nous avons pris l'appui : leur relâchement nous revient aussi. */
    private final Set<String> tenus = new HashSet<>();

    @Override
    public void load() {
        actif = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (actif == this) actif = null;
    }

    /** { tout: true } pendant un choix ; sinon { codes: ["n:24", "s:187"] }, n: pour le code Android, s: pour le code brut. */
    @PluginMethod
    public void ecouter(PluginCall call) {
        Set<String> c = new HashSet<>();
        JSArray liste = call.getArray("codes");
        if (liste != null) {
            try {
                for (Object o : liste.toList()) c.add(String.valueOf(o));
            } catch (JSONException e) {
                call.reject("codes illisibles");
                return;
            }
        }
        codes = c;
        tout = Boolean.TRUE.equals(call.getBoolean("tout", false));
        call.resolve();
    }

    /** Appelé par MainActivity avant tout le monde. Rend vrai si le bouton est pour le jeu. */
    static boolean passer(KeyEvent e) {
        TouchesPlugin t = actif;
        return t != null && t.prendre(e);
    }

    private boolean prendre(KeyEvent e) {
        int action = e.getAction(), code = e.getKeyCode();
        if (action != KeyEvent.ACTION_DOWN && action != KeyEvent.ACTION_UP) return false;
        if (code == KeyEvent.KEYCODE_BACK || code == KeyEvent.KEYCODE_HOME) return false;
        // une vraie manette est lue par la page elle-même, avec ses sticks
        InputDevice d = e.getDevice();
        if (d != null && d.supportsSource(InputDevice.SOURCE_JOYSTICK)) return false;
        String id = code != KeyEvent.KEYCODE_UNKNOWN ? "n:" + code : "s:" + e.getScanCode();
        boolean bas = action == KeyEvent.ACTION_DOWN;
        if (bas ? !tout && !codes.contains(id) && !tenus.contains(id) : !tenus.contains(id)) return false;
        // un appui maintenu se répète : on ne le dit qu'une fois
        boolean neuf = bas ? tenus.add(id) | e.getRepeatCount() == 0 : tenus.remove(id);
        if (neuf) {
            JSObject r = new JSObject();
            r.put("id", id);
            r.put("bas", bas);
            notifyListeners("touche", r);
        }
        return true;
    }
}
