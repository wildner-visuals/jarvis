/* Zoomen in allen Apps aus: Zwei-Finger-Geste und Safari-Gesten werden blockiert.
   Dazu kommen 16 px Schrift für Eingabefelder, damit iPhone beim Antippen nicht hineinzoomt. */
(function () {
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(t =>
    document.addEventListener(t, e => e.preventDefault(), { passive: false }));
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  // Doppeltipp zoomt in Safari: zweites Tippen innerhalb von 350 ms wird abgefangen
  let letztesEnde = 0;
  document.addEventListener('touchend', e => {
    const jetzt = Date.now();
    if (jetzt - letztesEnde < 350) e.preventDefault();
    letztesEnde = jetzt;
  }, { passive: false });
  const st = document.createElement('style');
  st.textContent = 'html,body{touch-action:pan-x pan-y}input,select,textarea{font-size:16px}';
  document.head.appendChild(st);
})();
