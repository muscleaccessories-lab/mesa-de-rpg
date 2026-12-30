/* Guarda local (IndexedDB) das mesas do mestre, dos arquivos e da identidade deste aparelho. */
(function (raiz) {
  "use strict";
  let banco = null, jaAbriu = false; const memoria = { mesas: new Map(), arquivos: new Map(), eu: new Map() };
  function abrir() {
    if (!banco) banco = new Promise((ok, erro) => {
      // A memória só substitui o banco quando ele nunca abriu nesta página. Se já abriu, é falha de verdade: avisa e tenta de novo na próxima.
      const nao = () => { if (!jaAbriu) return ok(null); banco = null; erro(new Error("O banco deste aparelho não abriu.")); };
      let p;
      try { p = indexedDB.open("tavola", 1); } catch (_) { return nao(); }
      p.onupgradeneeded = () => { for (const l of ["mesas", "arquivos", "eu"]) if (!p.result.objectStoreNames.contains(l)) p.result.createObjectStore(l); };
      p.onsuccess = () => { jaAbriu = true; const b = p.result; b.onclose = () => { banco = null; }; b.onversionchange = () => { b.close(); banco = null; }; ok(b); }; p.onerror = nao; p.onblocked = nao;
    });
    return banco;
  }
  // O iOS às vezes derruba a ligação com o banco enquanto a página dorme. Nesse caso, abre de novo e repete uma vez.
  async function op(loja, modo, f, denovo) {
    const b = await abrir();
    if (!b) return null;
    let t; try { t = b.transaction(loja, modo); } catch (x) { if (denovo) throw x; banco = null; return op(loja, modo, f, true); }
    return new Promise((ok, erro) => { const r = f(t.objectStore(loja)); t.oncomplete = () => ok(r ? r.result : undefined); t.onerror = t.onabort = () => erro(t.error || new Error("banco")); });
  }
  raiz.Guarda = {
    async duravel() { return !!(await abrir()); },
    async ler(loja, k) { if (await abrir()) return op(loja, "readonly", (s) => s.get(k)); return memoria[loja].get(k); },
    async todos(loja) { if (await abrir()) return op(loja, "readonly", (s) => s.getAll()); return [...memoria[loja].values()]; },
    async chaves(loja) { if (await abrir()) return op(loja, "readonly", (s) => s.getAllKeys()); return [...memoria[loja].keys()]; },
    async por(loja, k, v) { if (await abrir()) return op(loja, "readwrite", (s) => { s.put(v, k); }); memoria[loja].set(k, v); },
    async tirar(loja, k) { if (await abrir()) return op(loja, "readwrite", (s) => { s.delete(k); }); memoria[loja].delete(k); },
  };
})(window);
