// Renderiza evidencias/CP-XX.png (HTML -> PNG con Edge vía playwright-core) desde resultados/resultados.json.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const resultados = require('./resultados/resultados.json');
const DIR = path.join(__dirname, 'evidencias');
fs.mkdirSync(DIR, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const LARGO = 60;
const corto = (v) => (v.length > LARGO ? `(${v.length} caracteres) ${v.slice(0, 30)}…` : v);

// JSON con los strings largos abreviados igual que los campos enviados
const jsonCorto = (obj) => JSON.stringify(obj, (k, v) => (typeof v === 'string' ? corto(v) : v), 2);

const html = (r) => {
  const okStatus = r.status >= 200 && r.status < 300;
  const color = okStatus ? '#1f8f4e' : r.status >= 500 ? '#c0392b' : '#d68910';
  const filas = Object.entries(r.request.campos).map(([k, c]) => {
    let valor;
    if (!c.enviado) valor = '<span class="nulo">(null) – campo no enviado</span>';
    else if (c.valor === '') valor = '<span class="nulo">"" (0 caracteres)</span>';
    else valor = esc(corto(c.valor));
    return `<tr${c.enviado ? '' : ' class="off"'}><td class="chk">${c.enviado ? '☑' : '☐'}</td><td class="k">${k}</td><td class="t">Text</td><td>${valor}</td></tr>`;
  }).join('');
  const archivos = Object.entries(r.request.archivos).map(([k, a]) => (
    `<tr><td class="chk">☑</td><td class="k">${k}</td><td class="t">File</td><td>${esc(a.archivo)} <span class="tam">(${a.bytes.toLocaleString('es-CO')} bytes)</span></td></tr>`
  )).join('');
  const tests = r.assertions.map((a) => `<div class="${a.ok ? 'pass' : 'fail'}">${a.ok ? 'PASS' : 'FAIL'}</div><div>${esc(a.nombre)}${a.error ? `<div class="err">${esc(a.error)}</div>` : ''}</div>`).join('');
  const bd = r.verificacionBD
    ? `inscripciones en BD: ${r.verificacionBD.total} · registro con esa cédula: ${r.verificacionBD.registro ? `sí (id ${r.verificacionBD.registro.id_inscripcion}, estado ${r.verificacionBD.registro.estado})` : 'no'}`
    : 'sin verificación';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;background:#f4f5f7;font-family:Consolas,'Courier New',monospace;font-size:13px;color:#212121;width:1000px}
  .wrap{padding:16px}
  .tit{background:#ff6c37;color:#fff;padding:10px 14px;border-radius:6px 6px 0 0;font-size:15px;font-weight:bold}
  .tit small{font-weight:normal;opacity:.9;display:block;font-size:12px;margin-top:3px}
  .box{background:#fff;border:1px solid #d9d9d9;border-top:0;padding:12px 14px;margin-bottom:12px}
  .url{display:flex;gap:8px;align-items:center;border:1px solid #d9d9d9;border-radius:4px;padding:6px 8px;background:#fafafa}
  .m{color:#ad7a03;font-weight:bold}
  h3{font-size:12px;color:#6b6b6b;margin:12px 0 6px;text-transform:uppercase;letter-spacing:.5px}
  table{border-collapse:collapse;width:100%}
  td{border:1px solid #e6e6e6;padding:3px 6px;vertical-align:top;word-break:break-all}
  td.k{width:170px;color:#0b5394} td.t{width:36px;color:#888} td.chk{width:16px;color:#ff6c37}
  tr.off td{color:#aaa} .nulo{color:#999;font-style:italic} .tam{color:#888}
  .st{display:flex;gap:18px;margin-bottom:6px} .st b{color:${color}}
  pre{margin:0;background:#fafafa;border:1px solid #e6e6e6;padding:8px;white-space:pre-wrap;word-break:break-all}
  .tests{display:grid;grid-template-columns:50px 1fr;gap:4px 8px}
  .pass,.fail{font-weight:bold;color:#fff;text-align:center;border-radius:3px;height:18px;line-height:18px;font-size:11px}
  .pass{background:#1f8f4e}.fail{background:#c0392b}.err{color:#c0392b;font-size:12px}
  .ver{font-size:15px;font-weight:bold;color:${r.veredicto === 'Exitoso' ? '#1f8f4e' : '#c0392b'}}
  .pie{color:#888;font-size:11px}
  </style></head><body><div class="wrap">
  <div class="tit">${r.id} – ${esc(r.tipo === 'valido' ? 'Caso válido' : 'Caso no válido')} <small>Clases cubiertas: ${esc(r.clases)}</small><small>${esc(r.descripcion)}</small></div>
  <div class="box">
    <div class="url"><span class="m">POST</span><span>${esc(r.request.url)}</span></div>
    <h3>Body · form-data</h3>
    <table>${filas}${archivos}</table>
  </div>
  <div class="box">
    <div class="st"><span>Status: <b>${r.status} ${esc(r.statusTexto)}</b></span><span>Time: <b style="color:#212121">${r.tiempoMs} ms</b></span><span>Fecha: ${esc(r.fecha)}</span></div>
    <h3>Response body</h3>
    <pre>${esc(typeof r.body === 'string' ? r.body : jsonCorto(r.body))}</pre>
    ${r.errorServidor ? `<h3>Log del backend</h3><div class="err">[ERROR NO CONTROLADO] ${esc(r.errorServidor.tipo)}${r.errorServidor.codigo ? ` (${r.errorServidor.codigo})` : ''}: ${esc(r.errorServidor.detalle)}</div>` : ''}
    <h3>Test results</h3>
    <div class="tests">${tests}</div>
    <h3>Verificación en base de datos</h3>
    <div>${esc(bd)}</div>
    <h3>Veredicto</h3>
    <div class="ver">${r.veredicto}</div>
  </div>
  <div class="pie">Evidencia renderizada desde la respuesta real del servidor capturada por Newman (resultados.json); no es una captura de la interfaz de Postman.</div>
  </div></body></html>`;
};

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 1 });
  for (const r of resultados) {
    await page.setContent(html(r));
    await page.locator('.wrap').screenshot({ path: path.join(DIR, `${r.id}.png`) });
  }
  await browser.close();
  console.log(`${resultados.length} evidencias en ${DIR}`);
})().catch((e) => { console.error(e); process.exit(1); });
