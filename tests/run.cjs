// Roda os testes sem navegador, em paralelo. Uso: node tests/run.cjs
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const lista = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.cjs'));
let falhas = 0, faltam = lista.length;
for (const f of lista) spawn(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit' }).on('close', (c) => { if (c) { falhas++; console.error('FALHOU ' + f); } if (!--faltam) process.exit(falhas ? 1 : 0); });
