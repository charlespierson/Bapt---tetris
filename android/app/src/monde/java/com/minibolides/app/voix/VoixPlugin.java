package com.minibolides.app.voix;

import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Fait parler le jeu avec la synthèse vocale d'Android : la vue web, elle, n'a pas de voix.
 * Côté page : Capacitor.nativePromise('Voix', 'dire', { texte, vider }) et ('Voix', 'chut', {}).
 * Tout est protégé : si l'appareil n'a pas de voix française, le jeu reste simplement muet.
 */
@CapacitorPlugin(name = "Voix")
public class VoixPlugin extends Plugin {

    private volatile TextToSpeech tts;
    private volatile boolean ready = false;
    // Phrase demandée avant que le moteur vocal soit prêt : elle sera dite dès qu'il l'est.
    private volatile String pending = null;
    // Nombre de phrases en attente : au-delà de deux, les phrases non urgentes sont laissées de côté.
    private final AtomicInteger queued = new AtomicInteger(0);

    @Override
    public void load() {
        try {
            tts = new TextToSpeech(getContext().getApplicationContext(), status -> {
                TextToSpeech engine = tts;
                if (status != TextToSpeech.SUCCESS || engine == null) {
                    return;
                }
                try {
                    int result = engine.setLanguage(Locale.FRANCE);
                    if (result == TextToSpeech.LANG_MISSING_DATA || result == TextToSpeech.LANG_NOT_SUPPORTED) {
                        engine.setLanguage(Locale.FRENCH);
                    }
                    engine.setPitch(1.15f);
                    engine.setSpeechRate(0.95f);
                    engine.setOnUtteranceProgressListener(
                        new UtteranceProgressListener() {
                            @Override
                            public void onStart(String utteranceId) {}

                            @Override
                            public void onDone(String utteranceId) {
                                release();
                            }

                            @Override
                            public void onError(String utteranceId) {
                                release();
                            }
                        }
                    );
                    ready = true;
                    String waiting = pending;
                    pending = null;
                    if (waiting != null) {
                        speak(waiting, true);
                    }
                } catch (Exception e) {
                    ready = false;
                }
            });
        } catch (Exception e) {
            tts = null;
        }
    }

    private void release() {
        if (queued.decrementAndGet() < 0) {
            queued.set(0);
        }
    }

    private void speak(String text, boolean flush) {
        TextToSpeech engine = tts;
        if (engine == null) {
            return;
        }
        if (flush) {
            queued.set(0);
        } else if (queued.get() >= 2) {
            return;
        }
        queued.incrementAndGet();
        engine.speak(text, flush ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD, null, "voix");
    }

    /** Dit une phrase. « vider » : coupe ce qui se dit et parle tout de suite. */
    @PluginMethod
    public void dire(PluginCall call) {
        String texte = call.getString("texte", "");
        boolean vider = Boolean.TRUE.equals(call.getBoolean("vider", false));
        try {
            if (tts != null && texte != null && !texte.isEmpty()) {
                if (ready) {
                    speak(texte, vider);
                } else {
                    pending = texte;
                }
            }
        } catch (Exception e) {
            // Muet plutôt que planté.
        }
        call.resolve();
    }

    /** Fait taire la voix. */
    @PluginMethod
    public void chut(PluginCall call) {
        hush();
        call.resolve();
    }

    private void hush() {
        pending = null;
        queued.set(0);
        try {
            TextToSpeech engine = tts;
            if (engine != null) {
                engine.stop();
            }
        } catch (Exception e) {
            // Rien à faire.
        }
    }

    @Override
    protected void handleOnPause() {
        hush();
    }

    @Override
    protected void handleOnDestroy() {
        hush();
        try {
            TextToSpeech engine = tts;
            tts = null;
            if (engine != null) {
                engine.shutdown();
            }
        } catch (Exception e) {
            // Rien à faire.
        }
    }
}
