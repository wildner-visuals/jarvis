/* Foto-Speicher, gemeinsam für alle Apps: liegt nur auf dem Gerät (IndexedDB), Bilder werden verkleinert.
   const F = fotoSpeicher('bucketshot-fotos'); await F.setze(id, dataUrl); await F.hole(id); await F.weg(id); F.verkleinern(datei, 1400) */
(function () {
  window.fotoSpeicher = (name) => {
    let db;
    const oeffnen = () => new Promise((ja, nein) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('fotos');
      r.onsuccess = () => ja(r.result);
      r.onerror = () => nein(r.error);
    });
    const mit = async (art, tun) => {
      db = db || oeffnen().catch((e) => { db = null; throw e; });
      const t = (await db).transaction('fotos', art), r = tun(t.objectStore('fotos'));
      return new Promise((ja, nein) => { t.oncomplete = () => ja(r.result); t.onerror = t.onabort = () => nein(t.error); });
    };
    return {
      hole: (id) => mit('readonly', (s) => s.get(id)),
      setze: (id, bild) => mit('readwrite', (s) => s.put(bild, id)),
      weg: (id) => mit('readwrite', (s) => s.delete(id)),
      async verkleinern(datei, kante = 1400) {
        const url = URL.createObjectURL(datei);
        try {
          const img = new Image();
          await new Promise((ja, nein) => { img.onload = ja; img.onerror = () => nein(new Error('Das Bild konnte nicht gelesen werden.')); img.src = url; });
          const f = Math.min(1, kante / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * f); c.height = Math.round(img.naturalHeight * f);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          return c.toDataURL('image/jpeg', 0.82);
        } finally { URL.revokeObjectURL(url); }
      },
    };
  };
})();
