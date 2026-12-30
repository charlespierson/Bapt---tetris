package com.minibolides.app;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.Pattern;

/**
 * Mise à jour du jeu sans réinstaller l'application : on lit une « annonce » (maj.txt, fabriquée par
 * scripts/maj.mjs à chaque construction), on reprend sur place les fichiers qui n'ont pas changé, et on
 * ne télécharge que les autres. Chaque fichier est contrôlé (taille et empreinte SHA-256) ; la nouvelle
 * version n'existe sous son nom définitif que lorsqu'elle est complète.
 *
 * Aucune dépendance à Android ici : MiseAJourTest vérifie cette classe sans téléphone.
 */
final class MiseAJour {

    /** Fichier déposé en dernier dans une version complète. */
    static final String COMPLET = ".complet";

    private static final String ENTETE = "mini-bolides-maj 1";
    // Chaque partie du chemin commence par une lettre, un chiffre, _ ou - : ni « .. », ni chemin absolu.
    private static final Pattern CHEMIN = Pattern.compile("[A-Za-z0-9_-][A-Za-z0-9_.-]*(/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*");
    private static final Pattern EMPREINTE = Pattern.compile("[0-9a-f]{64}");
    private static final long TAILLE_MAX = 40L * 1024 * 1024;
    private static final long TOTAL_MAX = 400L * 1024 * 1024;
    private static final int FICHIERS_MAX = 5000;
    private static final int ESSAIS = 3;
    private static final String MORCEAU = ".part";
    private static final AtomicInteger NUMERO = new AtomicInteger();

    private MiseAJour() {}

    /** Donne accès aux fichiers de la version qui tourne (dans l'APK ou déjà téléchargée). */
    interface Source {
        InputStream ouvrir(String chemin) throws IOException;
    }

    interface Suivi {
        void avance(long fait, long total);
    }

    static final class Fichier {

        final String chemin;
        final String empreinte;
        final long taille;

        Fichier(String chemin, String empreinte, long taille) {
            this.chemin = chemin;
            this.empreinte = empreinte;
            this.taille = taille;
        }
    }

    static final class Annonce {

        int version;
        /** Version minimale de la coquille Android dont ces fichiers ont besoin. */
        int natif = 1;
        String base = "";
        long total;
        final List<Fichier> fichiers = new ArrayList<>();
    }

    /** Une nouvelle version en préparation : les fichiers repris sont déjà en place, il reste les manquants. */
    static final class Chantier {

        final Annonce annonce;
        final File dossier;
        final List<Fichier> manquants = new ArrayList<>();
        long octets;

        Chantier(Annonce annonce, File dossier) {
            this.annonce = annonce;
            this.dossier = dossier;
        }
    }

    /** Lit une annonce. baseAttendue : seule adresse de téléchargement acceptée (début). */
    static Annonce lire(InputStream flux, String baseAttendue) throws IOException {
        Annonce a = new Annonce();
        boolean index = false;
        boolean fin = false;
        try (BufferedReader r = new BufferedReader(new InputStreamReader(flux, StandardCharsets.UTF_8))) {
            if (!ENTETE.equals(r.readLine())) throw new IOException("annonce illisible");
            for (String l = r.readLine(); l != null && !fin; l = r.readLine()) {
                int e = l.indexOf(' ');
                if (e < 0) continue;
                String cle = l.substring(0, e);
                String val = l.substring(e + 1);
                switch (cle) {
                    case "version":
                        a.version = nombre(val);
                        break;
                    case "natif":
                        a.natif = nombre(val);
                        break;
                    case "base":
                        a.base = val;
                        break;
                    case "f": {
                        String[] p = val.split(" ", 3);
                        if (p.length != 3 || !EMPREINTE.matcher(p[0]).matches() || !CHEMIN.matcher(p[2]).matches()) throw new IOException("ligne refusée");
                        int t = nombre(p[1]);
                        a.total += t;
                        if (t > TAILLE_MAX || a.total > TOTAL_MAX || a.fichiers.size() >= FICHIERS_MAX) throw new IOException("annonce trop grosse");
                        a.fichiers.add(new Fichier(p[2], p[0], t));
                        index |= p[2].equals("index.html");
                        break;
                    }
                    case "fin":
                        if (nombre(val) != a.fichiers.size()) throw new IOException("annonce incomplète");
                        fin = true;
                        break;
                    default:
                        break; // une ligne inconnue : pour les versions futures
                }
            }
        }
        if (!fin || a.version <= 0 || !index) throw new IOException("annonce incomplète");
        if (!a.base.startsWith(baseAttendue) || !a.base.endsWith("/")) throw new IOException("adresse refusée");
        return a;
    }

    static Annonce chercher(String url, String baseAttendue) throws IOException {
        HttpURLConnection c = ouvrir(url);
        try {
            return lire(c.getInputStream(), baseAttendue);
        } finally {
            c.disconnect();
        }
    }

    /** Reprend tout ce qui n'a pas changé (ou ce qu'un téléchargement interrompu avait déjà ramené) et dresse la liste du reste. */
    static Chantier preparer(Annonce a, File racine, Source actuelle) throws IOException {
        File dossier = new File(racine, "v" + a.version + ".tmp");
        if (!dossier.isDirectory() && !dossier.mkdirs()) throw new IOException("dossier impossible à créer");
        if (racine.getUsableSpace() < a.total + 30L * 1024 * 1024) throw new IOException("plus assez de place");
        balayer(dossier);
        Chantier ch = new Chantier(a, dossier);
        for (Fichier f : a.fichiers) {
            File cible = cible(dossier, f);
            if (cible.isFile()) {
                if (cible.length() == f.taille && f.empreinte.equals(copier(new FileInputStream(cible), null, TAILLE_MAX))) continue;
                supprimer(cible);
            }
            boolean repris = false;
            try (InputStream in = actuelle.ouvrir(f.chemin)) {
                if (in != null) {
                    try (OutputStream out = new FileOutputStream(cible)) {
                        repris = f.empreinte.equals(copier(in, out, TAILLE_MAX));
                    }
                }
            } catch (IOException e) {
                repris = false; // absent de la version actuelle
            }
            if (!repris) {
                supprimer(cible);
                ch.manquants.add(f);
                ch.octets += f.taille;
            }
        }
        return ch;
    }

    /** Télécharge les fichiers manquants, puis donne à la version son nom définitif. */
    static File terminer(Chantier ch, File racine, Suivi suivi) throws IOException {
        AtomicLong fait = new AtomicLong();
        if (!ch.manquants.isEmpty()) {
            ExecutorService equipe = Executors.newFixedThreadPool(Math.min(4, ch.manquants.size()));
            try {
                List<Future<Void>> L = new ArrayList<>();
                for (Fichier f : ch.manquants) {
                    L.add(
                        equipe.submit(() -> {
                            telecharger(ch, f, fait, suivi);
                            return null;
                        })
                    );
                }
                for (Future<Void> q : L) q.get();
            } catch (ExecutionException e) {
                throw e.getCause() instanceof IOException ? (IOException) e.getCause() : new IOException(e.getCause());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IOException("interrompu");
            } finally {
                equipe.shutdownNow();
            }
        }
        try (OutputStream out = new FileOutputStream(new File(ch.dossier, COMPLET))) {
            out.write(String.valueOf(ch.annonce.version).getBytes(StandardCharsets.UTF_8));
        }
        File fini = new File(racine, "v" + ch.annonce.version);
        vider(fini);
        if (!ch.dossier.renameTo(fini)) throw new IOException("dossier impossible à renommer");
        return fini;
    }

    private static void telecharger(Chantier ch, Fichier f, AtomicLong fait, Suivi suivi) throws IOException {
        File cible = cible(ch.dossier, f);
        File part = new File(cible.getPath() + "." + NUMERO.incrementAndGet() + MORCEAU);
        IOException raison = null;
        for (int essai = 0; essai < ESSAIS; essai++) {
            if (Thread.currentThread().isInterrupted()) throw new IOException("interrompu");
            long[] compte = { 0 };
            HttpURLConnection c = null;
            try {
                if (essai > 0) Thread.sleep(600L * essai);
                c = ouvrir(ch.annonce.base + f.chemin);
                String e;
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(part) {
                    @Override
                    public void write(byte[] b, int d, int n) throws IOException {
                        super.write(b, d, n);
                        compte[0] += n;
                        suivi.avance(fait.addAndGet(n), ch.octets);
                    }
                }) {
                    e = copier(in, out, f.taille);
                }
                if (!f.empreinte.equals(e)) throw new IOException("fichier abîmé : " + f.chemin);
                if (!part.renameTo(cible)) throw new IOException("fichier impossible à renommer");
                return;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IOException("interrompu");
            } catch (IOException e) {
                raison = e;
                fait.addAndGet(-compte[0]);
                supprimer(part);
            } finally {
                if (c != null && raison != null) c.disconnect();
            }
        }
        throw raison;
    }

    private static HttpURLConnection ouvrir(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(7000);
        c.setReadTimeout(10000);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "MiniBolides"); // sinon Android enverrait le modèle du téléphone
        int code = c.getResponseCode();
        if (code != 200) {
            c.disconnect();
            throw new IOException("réponse " + code);
        }
        return c;
    }

    /** Copie (out peut être nul) et rend l'empreinte SHA-256. Plus de max octets : refusé. */
    private static String copier(InputStream in, OutputStream out, long max) throws IOException {
        try (InputStream q = in) {
            MessageDigest m = MessageDigest.getInstance("SHA-256");
            byte[] b = new byte[65536];
            long total = 0;
            for (int n = q.read(b); n >= 0; n = q.read(b)) {
                total += n;
                if (total > max) throw new IOException("fichier trop gros");
                m.update(b, 0, n);
                if (out != null) out.write(b, 0, n);
            }
            StringBuilder s = new StringBuilder(64);
            for (byte x : m.digest()) s.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
            return s.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    private static File cible(File dossier, Fichier f) throws IOException {
        File c = new File(dossier, f.chemin);
        if (!c.getCanonicalPath().startsWith(dossier.getCanonicalPath() + File.separator)) throw new IOException("chemin refusé");
        File parent = c.getParentFile();
        if (!parent.isDirectory() && !parent.mkdirs() && !parent.isDirectory()) throw new IOException("dossier impossible à créer");
        return c;
    }

    private static int nombre(String s) throws IOException {
        try {
            int n = Integer.parseInt(s.trim());
            if (n < 0) throw new IOException("nombre refusé");
            return n;
        } catch (NumberFormatException e) {
            throw new IOException("nombre refusé");
        }
    }

    /** Les restes d'un téléchargement coupé net. */
    private static void balayer(File f) {
        File[] L = f.listFiles();
        if (L != null) for (File q : L) balayer(q);
        else if (f.getName().endsWith(MORCEAU)) f.delete();
    }

    private static void supprimer(File f) throws IOException {
        if (f.exists() && !f.delete()) throw new IOException("fichier impossible à effacer");
    }

    /** Efface un dossier et tout ce qu'il contient (uniquement les dossiers de versions créés par cette classe). */
    static void vider(File f) {
        File[] L = f.listFiles();
        if (L != null) for (File q : L) vider(q);
        f.delete();
    }
}
