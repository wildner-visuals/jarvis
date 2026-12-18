/* Fotos zu Einträgen: liegen nur auf diesem Gerät (IndexedDB), ein Foto je Eintrag, verkleinert auf 1400 px. */
(() => {
  'use strict';
  const oeffnen = () => new Promise((ja, nein) => {
    const r = indexedDB.open('tagebuch-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos');
    r.onsuccess = () => ja(r.result);
    r.onerror = () => nein(r.error);
  });
  let db;
  const mit = async (art, tun) => {
    db = db || oeffnen();
    const t = (await db).transaction('fotos', art);
    const r = tun(t.objectStore('fotos'));
    return new Promise((ja, nein) => { t.oncomplete = () => ja(r.result); t.onerror = t.onabort = () => nein(t.error); });
  };
  const verkleinern = async (datei) => {
    const url = URL.createObjectURL(datei);
    try {
      const img = new Image();
      await new Promise((ja, nein) => { img.onload = ja; img.onerror = () => nein(new Error('Das Bild konnte nicht gelesen werden.')); img.src = url; });
      const f = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.82);
    } finally { URL.revokeObjectURL(url); }
  };
  globalThis.Fotos = {
    verkleinern,
    hole: (id) => mit('readonly', (s) => s.get(id)),
    setze: (id, bild) => mit('readwrite', (s) => s.put(bild, id)),
    weg: (id) => mit('readwrite', (s) => s.delete(id)),
    leeren: () => mit('readwrite', (s) => s.clear()),
  };
})();
