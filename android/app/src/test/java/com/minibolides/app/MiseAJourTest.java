package com.minibolides.app;

import static org.junit.Assert.*;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** La mise à jour du jeu, contre un petit serveur qui sait couper la connexion ou abîmer un fichier. */
public class MiseAJourTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private ServerSocket serveur;
    private String adresse;
    private final Map<String, byte[]> enLigne = new ConcurrentHashMap<>();
    private final Map<String, Integer> pannes = new ConcurrentHashMap<>(); // nombre de réponses ratées à venir
    private final List<String> demandes = Collections.synchronizedList(new ArrayList<>());
    private File actuel;
    private File racine;

    @Before
    public void demarrer() throws Exception {
        serveur = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
        adresse = "http://127.0.0.1:" + serveur.getLocalPort() + "/";
        Thread t = new Thread(() -> {
            while (!serveur.isClosed()) {
                try {
                    Socket s = serveur.accept();
                    Thread q = new Thread(() -> repondre(s));
                    q.setDaemon(true);
                    q.start();
                } catch (IOException e) {
                    return;
                }
            }
        });
        t.setDaemon(true);
        t.start();
        actuel = tmp.newFolder("actuel");
        racine = tmp.newFolder("racine");
        ecrire(actuel, "index.html", "page 1");
        ecrire(actuel, "js/jeu.js", "jeu 1");
        ecrire(actuel, "assets/t0/sol.jpg", "sol");
    }

    @After
    public void arreter() throws Exception {
        serveur.close();
    }

    private void repondre(Socket s) {
        try (Socket q = s) {
            BufferedReader r = new BufferedReader(new InputStreamReader(q.getInputStream(), StandardCharsets.US_ASCII));
            String chemin = r.readLine().split(" ")[1].substring(1);
            for (String l = r.readLine(); l != null && !l.isEmpty(); l = r.readLine()) if (l.startsWith("User-Agent")) assertEquals("User-Agent: MiniBolides", l);
            demandes.add(chemin);
            byte[] b = enLigne.get(chemin);
            OutputStream o = q.getOutputStream();
            if (b == null) {
                o.write("HTTP/1.1 404 Non\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
                return;
            }
            int p = pannes.getOrDefault(chemin, 0);
            o.write(("HTTP/1.1 200 OK\r\nContent-Length: " + b.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
            if (p > 0) {
                pannes.put(chemin, p - 1);
                o.write(b, 0, b.length / 2); // coupure en plein milieu
            } else {
                o.write(b);
            }
        } catch (IOException e) {
            // le client est parti
        }
    }

    private static void ecrire(File d, String chemin, String texte) throws IOException {
        File f = new File(d, chemin);
        f.getParentFile().mkdirs();
        Files.write(f.toPath(), texte.getBytes(StandardCharsets.UTF_8));
    }

    private static String lireFichier(File d, String chemin) throws IOException {
        return new String(Files.readAllBytes(new File(d, chemin).toPath()), StandardCharsets.UTF_8);
    }

    private static String empreinte(byte[] b) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x));
        return s.toString();
    }

    private String annonce(int version, Map<String, String> fichiers) throws Exception {
        StringBuilder s = new StringBuilder("mini-bolides-maj 1\nversion " + version + "\nnatif 1\nbase " + adresse + "\n");
        for (Map.Entry<String, String> e : fichiers.entrySet()) {
            byte[] b = e.getValue().getBytes(StandardCharsets.UTF_8);
            s.append("f ").append(empreinte(b)).append(' ').append(b.length).append(' ').append(e.getKey()).append('\n');
        }
        return s.append("fin ").append(fichiers.size()).append('\n').toString();
    }

    private Map<String, String> version2() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("index.html", "page 2, plus longue que la première");
        m.put("js/jeu.js", "jeu 1");
        m.put("js/neuf.js", "nouveau fichier");
        m.put("assets/t0/sol.jpg", "sol");
        for (String k : m.keySet()) enLigne.put(k, m.get(k).getBytes(StandardCharsets.UTF_8));
        return m;
    }

    private MiseAJour.Annonce lire(String texte) throws IOException {
        return MiseAJour.lire(new ByteArrayInputStream(texte.getBytes(StandardCharsets.UTF_8)), adresse);
    }

    private MiseAJour.Source source() {
        return c -> new FileInputStream(new File(actuel, c));
    }

    private void refuse(String texte) {
        try {
            lire(texte);
            fail("aurait dû être refusé : " + texte);
        } catch (IOException e) {
            // attendu
        }
    }

    @Test
    public void neTelechargeQueCeQuiChange() throws Exception {
        enLigne.put("maj.txt", annonce(2, version2()).getBytes(StandardCharsets.UTF_8));
        MiseAJour.Annonce a = MiseAJour.chercher(adresse + "maj.txt", adresse);
        assertEquals(2, a.version);
        MiseAJour.Chantier c = MiseAJour.preparer(a, racine, source());
        assertEquals(2, c.manquants.size());
        demandes.clear();
        long[] fin = new long[2];
        File d = MiseAJour.terminer(c, racine, (fait, total) -> {
            synchronized (fin) {
                fin[0] = Math.max(fin[0], fait);
                fin[1] = total;
            }
        });
        assertEquals(c.octets, fin[0]);
        assertEquals(c.octets, fin[1]);
        Collections.sort(demandes);
        assertEquals("[index.html, js/neuf.js]", demandes.toString());
        assertEquals("v2", d.getName());
        assertTrue(new File(d, MiseAJour.COMPLET).isFile());
        assertEquals("page 2, plus longue que la première", lireFichier(d, "index.html"));
        assertEquals("jeu 1", lireFichier(d, "js/jeu.js"));
        assertEquals("sol", lireFichier(d, "assets/t0/sol.jpg"));
        assertEquals("[v2]", java.util.Arrays.toString(racine.list()));
    }

    @Test
    public void unePetiteCoupureNeGenePas() throws Exception {
        MiseAJour.Annonce a = lire(annonce(2, version2()));
        pannes.put("index.html", 2);
        long[] plus = { 0 };
        MiseAJour.Chantier c = MiseAJour.preparer(a, racine, source());
        File d = MiseAJour.terminer(c, racine, (fait, total) -> {
            synchronized (plus) {
                plus[0] = Math.max(plus[0], fait);
            }
        });
        assertEquals("page 2, plus longue que la première", lireFichier(d, "index.html"));
        assertTrue("jamais plus de 100 %", plus[0] <= c.octets);
    }

    @Test
    public void uneGrosseCoupureNeLaisseRienDeFauxEtLeTravailReprend() throws Exception {
        MiseAJour.Annonce a = lire(annonce(2, version2()));
        pannes.put("index.html", 99);
        try {
            MiseAJour.terminer(MiseAJour.preparer(a, racine, source()), racine, (f, t) -> {});
            fail("aurait dû échouer");
        } catch (IOException e) {
            // attendu
        }
        assertFalse(new File(racine, "v2").exists());
        assertFalse(new File(racine, "v2.tmp/index.html").exists());
        ecrire(racine, "v2.tmp/js/neuf.js.7.part", "reste d'un arrêt brutal");
        // plus tard : la connexion est revenue, seul le fichier manquant est redemandé
        pannes.clear();
        MiseAJour.Chantier c = MiseAJour.preparer(a, racine, source());
        assertEquals(1, c.manquants.size());
        File d = MiseAJour.terminer(c, racine, (f, t) -> {});
        assertEquals("page 2, plus longue que la première", lireFichier(d, "index.html"));
        assertEquals("[jeu.js, neuf.js]", new java.util.TreeSet<>(java.util.Arrays.asList(new File(d, "js").list())).toString());
    }

    @Test
    public void unFichierAbimeEstRefuse() throws Exception {
        MiseAJour.Annonce a = lire(annonce(2, version2()));
        enLigne.put("js/neuf.js", "nouveau fichieR".getBytes(StandardCharsets.UTF_8));
        try {
            MiseAJour.terminer(MiseAJour.preparer(a, racine, source()), racine, (f, t) -> {});
            fail("aurait dû échouer");
        } catch (IOException e) {
            assertTrue(e.getMessage().contains("js/neuf.js"));
        }
        assertFalse(new File(racine, "v2").exists());
    }

    @Test
    public void lesAnnoncesDouteusesSontRefusees() throws Exception {
        String bonne = annonce(2, version2());
        lire(bonne);
        refuse("");
        refuse("<html>portail wifi</html>");
        refuse(bonne.substring(0, bonne.length() - 8)); // tronquée
        refuse(bonne.replace("fin 4", "fin 5"));
        refuse(bonne.replace("base " + adresse, "base http://ailleurs.example/"));
        refuse(bonne.replace("js/neuf.js", "../neuf.js"));
        refuse(bonne.replace("js/neuf.js", "/etc/neuf.js"));
        refuse(bonne.replace("js/neuf.js", "js/../../neuf.js"));
        refuse(bonne.replace("js/neuf.js", ".complet"));
        refuse(bonne.replace("version 2", "version 0"));
        refuse(bonne.replace("index.html", "autre.html"));
        assertEquals(2, lire(bonne.replace("natif ", "futur quelque chose\nnatif ")).version);
    }
}
