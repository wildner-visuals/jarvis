/* Diktat-Baustein, gemeinsam für alle Apps: const d = new Diktat({ text(t) {}, ende() {}, hinweis(t) {} }); d.start(); d.stopp(); d.laeuft
   Nutzt die Spracherkennung des Browsers (Safari: Apple, Chrome: Google). Kann der Browser das nicht,
   kommt ein Hinweis auf die Mikrofon-Taste der Tastatur. */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TASTE = 'Nutze die Mikrofon-Taste auf deiner Tastatur zum Diktieren.';
  class Diktat {
    constructor(o) { this.o = o; this.r = null; }
    get laeuft() { return !!this.r; }
    start() {
      if (this.r) return true;
      if (!SR) { this.o.hinweis?.(TASTE); return false; }
      const r = new SR();
      r.lang = 'de-DE'; r.continuous = true; r.interimResults = true;
      r.onresult = (e) => this.o.text([...e.results].map((x) => x[0].transcript.trim()).filter(Boolean).join(', '));
      const aus = () => { if (this.r !== r) return; this.r = null; this.o.ende?.(); };
      r.onend = aus;
      r.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') this.o.hinweis?.('Das Mikrofon ist nicht freigegeben. ' + TASTE);
        else if (e.error !== 'aborted' && e.error !== 'no-speech') this.o.hinweis?.('Spracherkennung geht gerade nicht. ' + TASTE);
        aus();
      };
      try { r.start(); this.r = r; return true; } catch (e) { this.o.hinweis?.(TASTE); return false; }
    }
    stopp() { const r = this.r; if (!r) return; this.r = null; try { r.stop(); } catch (e) { /* schon aus */ } this.o.ende?.(); }
  }
  window.Diktat = Diktat;
  document.addEventListener('visibilitychange', () => { if (document.hidden) document.dispatchEvent(new CustomEvent('diktat-stopp')); });
})();
