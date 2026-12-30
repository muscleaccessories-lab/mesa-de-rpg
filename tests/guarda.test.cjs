"use strict";
// O iOS às vezes derruba o banco enquanto a página dorme: uma falha tem que aparecer, e a gravação seguinte tem que voltar ao disco.
const fs = require("fs"), vm = require("vm"), path = require("path"), assert = require("assert");
(async () => {
  let vivo = true, abre = true; const disco = new Map();
  const banco = () => ({ objectStoreNames: { contains: () => true }, close() {}, transaction() { if (!vivo) throw new Error("InvalidStateError"); const t = { objectStore: () => ({ put: (v, k) => { disco.set(k, v); }, get: (k) => ({ result: disco.get(k) }) }) }; setTimeout(() => t.oncomplete(), 1); return t; } });
  const indexedDB = { open() { const p = {}; setTimeout(() => { if (abre) { p.result = banco(); p.onsuccess(); } else p.onerror(); }, 1); return p; } };
  const novo = () => { const w = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../js/guarda.js"), "utf8"), { window: w, indexedDB, setTimeout, Promise, Map, Error }); return w.Guarda; };
  let g = novo(); await g.por("mesas", "A", 1); vivo = false; abre = false; await assert.rejects(() => g.por("mesas", "A", 2)); assert.equal(disco.get("A"), 1);
  vivo = true; abre = true; await g.por("mesas", "A", 3); assert.equal(disco.get("A"), 3); assert.equal(await g.ler("mesas", "A"), 3);
  vivo = false; setTimeout(() => { vivo = true; }, 0); abre = true; await g.por("mesas", "A", 4).catch(() => g.por("mesas", "A", 4)); assert.equal(disco.get("A"), 4);
  abre = false; g = novo(); assert.equal(await g.duravel(), false); await g.por("mesas", "B", 1); assert.equal(await g.ler("mesas", "B"), 1); assert(!disco.has("B")); // navegador sem banco: usa a memória e a tela avisa
  console.log("guarda: 4 situações passaram");
})().catch((e) => { console.error(e); process.exitCode = 1; });
