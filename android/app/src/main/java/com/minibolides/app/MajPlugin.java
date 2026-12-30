package com.minibolides.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Mises à jour du jeu depuis GitHub (voir js/maj.js pour l'affichage et MiseAJour pour le travail).
 *
 * Une version téléchargée n'est gardée que si le jeu arrive à démarrer avec : au bout de trois lancements
 * jamais confirmés par le jeu, l'application revient à la version contenue dans l'APK.
 */
@CapacitorPlugin(name = "Maj")
public class MajPlugin extends Plugin {

    /** À augmenter quand les fichiers du jeu ont besoin d'une nouvelle coquille Android (même nombre dans scripts/maj.mjs). */
    private static final int NATIF = 1;

    private static final String DEPOT = "charlespierson/Bapt---tetris";
    private static final String TELECHARGEMENTS = "https://github.com/" + DEPOT + "/releases/download/apk-latest/";
    private static final String BASE = "https://raw.githubusercontent.com/" + DEPOT + "/";
    private static final int LANCEMENTS = 3;

    /** Version du jeu qui tourne, et son dossier (nul : celle de l'APK). */
    private static volatile int courante;
    private static volatile File dossier;
    private static final Object VERROU = new Object();

    private final ExecutorService travail = Executors.newSingleThreadExecutor();
    private MiseAJour.Annonce annonce;
    private MiseAJour.Chantier chantier;
    private long dernier;

    /** Au démarrage : le dossier de la version à lancer, ou rien pour celle de l'APK. */
    static String choisir(Context ctx) {
        SharedPreferences p = prefs(ctx);
        int apk = versionApk(ctx);
        int v = p.getInt("version", 0);
        int n = p.getInt("lancements", 0);
        File racine = racine(ctx);
        File d = new File(racine, "v" + v);
        SharedPreferences.Editor e = p.edit();
        boolean ok = v > apk && new File(d, MiseAJour.COMPLET).isFile() && new File(d, "index.html").isFile();
        if (ok && n >= LANCEMENTS) {
            Logger.warn("Maj", "version " + v + " abandonnée : elle n'a jamais démarré");
            e.putInt("mauvaise", v);
            ok = false;
        }
        if (ok) e.putInt("lancements", n + 1);
        else e.remove("version").remove("lancements");
        e.commit();
        courante = ok ? v : apk;
        dossier = ok ? d : null;
        // ménage : les anciennes versions, et les téléchargements interrompus devenus inutiles
        File[] L = racine.listFiles();
        if (L != null) for (File f : L) {
            if (ok && f.equals(d)) continue;
            if (f.getName().endsWith(".tmp") && numero(f.getName()) > courante) continue;
            MiseAJour.vider(f);
        }
        return ok ? d.getPath() : null;
    }

    @PluginMethod
    public void etat(PluginCall call) {
        JSObject r = new JSObject();
        r.put("version", courante);
        r.put("apk", versionApk(getContext()));
        call.resolve(r);
    }

    /** Y a-t-il plus récent ? { force: true } : reproposer même une version qui n'avait pas démarré. */
    @PluginMethod
    public void verifier(PluginCall call) {
        boolean force = Boolean.TRUE.equals(call.getBoolean("force", false));
        faire(call, () -> {
            MiseAJour.Annonce a = MiseAJour.chercher(TELECHARGEMENTS + "maj.txt", BASE);
            JSObject r = new JSObject();
            boolean neuf = a.version > courante && (force || a.version != prefs(getContext()).getInt("mauvaise", 0));
            r.put("version", a.version);
            r.put("nouvelle", neuf);
            r.put("appli", neuf && a.natif > NATIF);
            annonce = neuf && a.natif <= NATIF ? a : null;
            return r;
        });
    }

    /** Reprend les fichiers inchangés ; rend le poids de ce qu'il reste à télécharger. */
    @PluginMethod
    public void preparer(PluginCall call) {
        faire(call, () -> {
            if (annonce == null) throw new IOException("rien à préparer");
            File d = dossier;
            MiseAJour.Source source = d != null
                ? c -> new FileInputStream(new File(d, c))
                : c -> getContext().getAssets().open("public/" + c);
            chantier = MiseAJour.preparer(annonce, racine(getContext()), source);
            JSObject r = new JSObject();
            r.put("octets", chantier.octets);
            r.put("fichiers", chantier.manquants.size());
            return r;
        });
    }

    /** Télécharge. Une fois complète, la version sera lancée d'office au prochain démarrage. */
    @PluginMethod
    public void telecharger(PluginCall call) {
        faire(call, () -> {
            if (chantier == null) throw new IOException("rien à télécharger");
            MiseAJour.terminer(chantier, racine(getContext()), this::avance);
            prefs(getContext()).edit().putInt("version", chantier.annonce.version).putInt("lancements", 0).commit();
            chantier = null;
            return new JSObject();
        });
    }

    /** Relance le jeu tout de suite avec la version téléchargée. */
    @PluginMethod
    public void appliquer(PluginCall call) {
        faire(call, () -> {
            SharedPreferences p = prefs(getContext());
            int v = p.getInt("version", 0);
            File d = new File(racine(getContext()), "v" + v);
            if (v <= courante || !new File(d, MiseAJour.COMPLET).isFile()) throw new IOException("rien à lancer");
            p.edit().putInt("lancements", 1).commit();
            courante = v;
            dossier = d;
            call.resolve();
            getBridge().setServerBasePath(d.getPath());
            return null;
        });
    }

    /** Le jeu a bien démarré : cette version est bonne. */
    @PluginMethod
    public void confirmer(PluginCall call) {
        prefs(getContext()).edit().putInt("lancements", 0).commit();
        call.resolve();
    }

    /** Le jeu téléchargé n'arrive pas à démarrer : retour immédiat à la version de l'APK. */
    @PluginMethod
    public void abandonner(PluginCall call) {
        faire(call, () -> {
            if (dossier == null) throw new IOException("déjà la version de l'APK");
            Logger.warn("Maj", "version " + courante + " abandonnée : le jeu ne démarre pas");
            prefs(getContext()).edit().putInt("mauvaise", courante).remove("version").remove("lancements").commit();
            courante = versionApk(getContext());
            dossier = null;
            call.resolve();
            getBridge().setServerAssetPath("public");
            return null;
        });
    }

    /** Ouvre le téléchargement de l'application complète (quand la coquille elle-même doit changer). */
    @PluginMethod
    public void ouvrir(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(TELECHARGEMENTS + "mini-bolides.apk")));
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @Override
    protected void handleOnDestroy() {
        travail.shutdownNow();
    }

    private synchronized void avance(long fait, long total) {
        long t = System.currentTimeMillis();
        if (t - dernier < 120 && fait < total) return;
        dernier = t;
        JSObject r = new JSObject();
        r.put("fait", fait);
        r.put("total", total);
        notifyListeners("progres", r);
    }

    private interface Action {
        JSObject lancer() throws IOException;
    }

    /** Tout se fait l'un après l'autre, hors du fil d'affichage. Un résultat nul : la réponse a déjà été donnée. */
    private void faire(PluginCall call, Action action) {
        travail.execute(() -> {
            try {
                JSObject r;
                synchronized (VERROU) {
                    r = action.lancer();
                }
                if (r != null) call.resolve(r);
            } catch (Exception e) {
                Logger.warn("Maj", String.valueOf(e.getMessage()));
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("maj", Context.MODE_PRIVATE);
    }

    // Hors des sauvegardes d'Android : ces fichiers se retéléchargent.
    private static File racine(Context ctx) {
        return new File(ctx.getNoBackupFilesDir(), "jeu");
    }

    private static int numero(String nom) {
        try {
            return Integer.parseInt(nom.substring(1, nom.length() - 4));
        } catch (RuntimeException e) {
            return 0;
        }
    }

    private static int versionApk(Context ctx) {
        try {
            return (int) PackageInfoCompat.getLongVersionCode(ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0));
        } catch (PackageManager.NameNotFoundException e) {
            return Integer.MAX_VALUE;
        }
    }
}
