/* Rückweg in jeder App, die aus dem Hub geöffnet wird: oben links „‹ Jarvis“.
   Liegt über allem, auch über den Anmelde-Masken der Apps. */
(() => {
  'use strict';
  const css = document.createElement('style');
  css.textContent = 'body{padding-top:44px!important}' +
    '#jarvis-zurueck{position:fixed;left:8px;top:calc(env(safe-area-inset-top,0px) + 4px);z-index:2147483000;display:flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;' +
    'background:#060b16f2;color:#5fd4ff;border:1px solid #1f3050;font:600 15px -apple-system,system-ui,sans-serif;text-decoration:none;-webkit-tap-highlight-color:transparent}';
  const a = document.createElement('a');
  a.id = 'jarvis-zurueck';
  a.href = '../../';
  a.textContent = '‹ Jarvis';
  document.head.append(css);
  document.body.append(a);
})();
