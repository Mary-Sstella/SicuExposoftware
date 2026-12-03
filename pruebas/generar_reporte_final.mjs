// Reporte de pruebas de integración (HTML de un solo archivo) a partir de resultados reales.
// Uso: node pruebas/generar_reporte_final.mjs   ->   pruebas/reporte_final_pruebas.html
import fs from 'fs'
import path from 'path'
import { pathToFileURL } from 'url'

const RAIZ = path.resolve(import.meta.dirname, '..')
const cy = (...p) => path.join(RAIZ, 'Frontend', 'cypress', ...p)
const { CASOS } = await import(pathToFileURL(cy('scripts', 'casos.mjs')).href)
const { ANALISIS } = await import(pathToFileURL(cy('scripts', 'analisis.mjs')).href)

const integ = JSON.parse(fs.readFileSync(cy('reports', 'integracion.json'), 'utf8'))

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const seg = (ms) => (ms / 1000).toFixed(1) + 's'
const pct = (a, b) => (b ? Math.round((a * 100) / b) : 0)
const base = (p) => String(p).split(/[\\/]/).pop()

// ---- integración: casos por archivo
const pruebas = (s) => [...(s.tests || []), ...(s.suites || []).flatMap(pruebas)]
const porArchivo = new Map()
for (const r of integ.results) {
  const id = base(r.file || r.fullFile)
  porArchivo.set(id, { suite: r.suites?.[0]?.title, pruebas: pruebas(r) })
}
const ordenArchivos = [...new Set(CASOS.map((c) => c.archivo))]
const tarjetas = ordenArchivos.map((archivo) => {
  const dato = porArchivo.get(base(archivo)) || { pruebas: [] }
  const casos = dato.pruebas.map((t) => {
    const id = (/(C[IH]-\d+)/.exec(t.title) || [])[1]
    const meta = CASOS.find((c) => c.id === id)
    const a = ANALISIS[id]
    const ok = t.pass
    const detalle = ok
      ? (a && a.ok ? a.resumen : '')
      : (t.err?.message || '').replace(/\s+/g, ' ').slice(0, 170)
    return { id, nombre: meta?.nombre || t.title, ok, ms: t.duration, detalle, modulo: meta?.modulo }
  })
  const meta = CASOS.find((c) => c.archivo === archivo)
  return { archivo, titulo: meta?.integracion || dato.suite || base(archivo), casos, ms: casos.reduce((s, c) => s + c.ms, 0) }
})
const hilos = tarjetas.filter((t) => t.archivo.startsWith('hilos/'))
const incrementales = tarjetas.filter((t) => t.archivo.startsWith('incremental/'))
const todos = tarjetas.flatMap((t) => t.casos)
const iPasan = todos.filter((c) => c.ok).length
const iFallan = todos.length - iPasan

const totalPruebas = todos.length
const totalOk = iPasan
const fecha = new Date(integ.stats.start).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })

const dona = (ok, total, tam = 44) => {
  const r = 15.9
  const v = total ? (ok / total) * 100 : 0
  const color = ok === total ? 'var(--ok)' : 'var(--mal)'
  return `<svg class="dona" viewBox="0 0 36 36" width="${tam}" height="${tam}"><circle cx="18" cy="18" r="${r}" fill="none" stroke="${ok === total ? 'var(--ok)' : 'var(--mal)'}" stroke-width="4" opacity="${ok === total ? 1 : 0.9}"/>` +
    (ok === total ? '' : `<circle cx="18" cy="18" r="${r}" fill="none" stroke="var(--ok)" stroke-width="4" stroke-dasharray="${v} ${100 - v}" transform="rotate(-90 18 18)"/>`) + '</svg>'
}

const tarjeta = (t) => {
  const ok = t.casos.filter((c) => c.ok).length
  const mal = t.casos.length - ok
  return `<section class="tarjeta">
    <header><div><h3>${esc(t.titulo)}</h3>
      <div class="meta"><span>⏱ ${seg(t.ms)}</span><span>▣ ${t.casos.length}</span><span class="v">✓ ${ok}</span>${mal ? `<span class="r">✕ ${mal}</span>` : ''}</div></div>
      ${dona(ok, t.casos.length)}</header>
    ${t.casos.map((c) => `<div class="fila ${c.ok ? 'ok' : 'mal'}"><i>${c.ok ? '✓' : '✕'}</i><div><b>${esc(c.id)}</b> ${esc(c.nombre)}${c.detalle ? `<small>${esc(c.detalle)}</small>` : ''}</div><span>${seg(c.ms)}</span></div>`).join('')}
  </section>`
}

const kOk = (l) => l.flatMap((t) => t.casos).filter((c) => c.ok).length
const kN = (l) => l.flatMap((t) => t.casos).length
const hallazgos = todos.filter((c) => !c.ok)
const modulos = [...new Set(todos.map((c) => c.modulo))].map((m) => {
  const l = todos.filter((c) => c.modulo === m)
  return { m, ok: l.filter((c) => c.ok).length, n: l.length }
})
const barras = modulos.map((x) => `<div class="bar"><span>${esc(x.m)}</span><div class="pista"><div style="width:${pct(x.ok, x.n)}%"></div></div><b>${x.ok}/${x.n}</b></div>`).join('')
const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SICU – Reporte de pruebas de integración</title>
<style>
:root{--ok:#2e9d4f;--mal:#e0443a;--ink:#1f2937;--gris:#6b7280;--borde:#e5e7eb;--mor:#5b3fd1}
*{box-sizing:border-box}html{font-size:calc(100vw/120)}
body{margin:0;background:#eceef3;color:var(--ink);font:1rem/1.4 Segoe UI,Arial,sans-serif}
.barra{background:#35404f;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:.9rem 2rem;font-size:1.15rem}
.barra b{font-weight:600}.chips{display:flex;gap:2rem}.chips span{display:flex;gap:.5rem;align-items:center}
.chips .v{color:#7be0a0}.chips .r{color:#ff8b83}
.tira{height:.3rem;background:linear-gradient(90deg,var(--ok) ${pct(totalOk, totalPruebas)}%,var(--mal) 0)}
.diapo{min-height:calc(100vw*9/16 - 4.5rem);padding:2.2rem 3rem;display:flex;flex-direction:column;gap:1.6rem;background:#fff}
.diapo h1{margin:0;font-size:2.7rem;color:#1b2540}.diapo .sub{color:var(--gris);font-size:1.3rem;margin-top:-1rem}
.kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:1.6rem}
.kpi{border:.1rem solid var(--borde);border-radius:1rem;padding:1.3rem 1.6rem;display:flex;gap:1.3rem;align-items:center}
.kpi .dona{width:6.5rem;height:6.5rem;flex:none}.kpi h2{margin:0;font-size:1.25rem;color:var(--gris);font-weight:600}
.kpi .n{font-size:3.2rem;font-weight:700;line-height:1.1}.kpi .n small{font-size:1.4rem;color:var(--gris);font-weight:500}
.kpi p{margin:.2rem 0 0;font-size:1.05rem;color:var(--gris)}
.kpi.total{background:#1b2540;color:#fff;border:0}.kpi.total h2,.kpi.total p{color:#c9d0e4}
.hall{display:grid;grid-template-columns:1.15fr 1fr;gap:1.6rem;align-items:start}
.barras{display:grid;grid-template-columns:repeat(3,1fr);gap:.7rem 2rem}.bar{display:grid;grid-template-columns:11rem 1fr 3rem;gap:.8rem;align-items:center;font-size:1.1rem}.pista{height:.9rem;background:#f3d4d1;border-radius:1rem;overflow:hidden}.pista div{height:100%;background:var(--ok)}.bar b{text-align:right}
.panel{border:.1rem solid var(--borde);border-radius:1rem;padding:1.2rem 1.6rem}
.panel h2{margin:0 0 .7rem;font-size:1.45rem}.panel li{margin:.35rem 0;font-size:1.12rem}
.panel ul{margin:0;padding-left:1.3rem}.panel .mal{color:var(--mal);font-weight:600}.panel .ok{color:var(--ok);font-weight:600}
.pie{color:var(--gris);font-size:.95rem;display:flex;justify-content:space-between}
main{max-width:84rem;margin:auto;padding:2.2rem 1.5rem}main h2.sec{font-size:1.8rem;margin:2.4rem 0 1rem;color:#1b2540}
.tarjeta{background:#fff;border-radius:.8rem;box-shadow:0 .1rem .4rem #0002;margin-bottom:1.3rem;overflow:hidden}
.tarjeta header{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.4rem}
.tarjeta h3{margin:0;font-size:1.25rem;font-weight:600}.meta{display:flex;gap:1.2rem;color:var(--gris);font-size:.95rem;margin-top:.3rem}
.meta .v{color:var(--ok)}.meta .r{color:var(--mal)}.dona{flex:none}
.fila{display:flex;gap:.9rem;align-items:flex-start;padding:.55rem 1.4rem;border-top:.1rem solid var(--borde);font-size:1.02rem}
.fila i{flex:none;width:1.4rem;height:1.4rem;border-radius:50%;color:#fff;font-style:normal;font-size:.85rem;display:grid;place-items:center;margin-top:.1rem}
.fila.ok i{background:var(--ok)}.fila.mal i{background:var(--mal)}.fila>div{flex:1}.fila>span{color:var(--gris);font-size:.9rem}
.fila small{display:block;color:var(--gris);font-size:.88rem;margin-top:.1rem}.fila.mal small{color:var(--mal)}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:.8rem;overflow:hidden;box-shadow:0 .1rem .4rem #0002;font-size:.98rem}
td,th{padding:.45rem .9rem;text-align:left;border-top:.1rem solid var(--borde)}th{background:#35404f;color:#fff;border:0}
tr.ok .est{color:var(--ok);font-weight:600}tr.mal .est{color:var(--mal);font-weight:600}tr.mal{background:#fff6f5}
details summary{cursor:pointer;font-size:1.2rem;font-weight:600;margin:.8rem 0}
@media print{.diapo{page-break-after:always}}
</style></head><body>
<div class="barra"><b>SICU – Reporte de pruebas de integración</b>
  <div class="chips"><span>▣ ${totalPruebas} pruebas</span><span class="v">● ${totalOk} pasaron</span><span class="r">● ${totalPruebas - totalOk} fallaron</span></div></div>
<div class="tira"></div>

<div class="diapo">
  <h1>Resultados de las pruebas de integración de SICU</h1>
  <div class="sub">Sistema de Información para el Comedor Universitario · ejecución del ${fecha}</div>
  <div class="kpis">
    <div class="kpi total">${dona(iPasan, todos.length)}<div><h2>Total de integración</h2><div class="n">${iPasan}<small> / ${todos.length}</small></div><p>${pct(iPasan, todos.length)} % de los casos pasó</p></div></div>
    <div class="kpi">${dona(kOk(incrementales), kN(incrementales))}<div><h2>Integración incremental</h2><div class="n">${kOk(incrementales)}<small> / ${kN(incrementales)}</small></div><p>${incrementales.length} integraciones</p></div></div>
    <div class="kpi">${dona(kOk(hilos), kN(hilos))}<div><h2>Integración por hilos</h2><div class="n">${kOk(hilos)}<small> / ${kN(hilos)}</small></div><p>Flujos completos · ${hilos.length} hilos</p></div></div>
  </div>
  <div class="hall">
    <div class="panel"><h2>Lo que funciona</h2><ul>
      <li><span class="ok">Flujos principales:</span> inscripción, aprobación, selección de día y rango, reserva con turno y descuento de almuerzo, y asistencia por huella y cédula.</li>
      <li><span class="ok">${incrementales.filter((t) => t.casos.every((c) => c.ok)).length} de ${incrementales.length} integraciones incrementales</span> pasan completas.</li>
      <li><span class="ok">Datos correctos:</span> las pruebas comprueban la base de datos, no solo la pantalla.</li>
    </ul></div>
    <div class="panel"><h2>Hallazgos a corregir</h2><ul>
            ${hallazgos.map((c) => `<li><span class="mal">${esc(c.id)}</span> ${esc(c.nombre)}</li>`).join('')}
    </ul></div>
  </div>
  <div class="panel"><h2>Integración por módulo</h2><div class="barras">${barras}</div></div>
  <div class="pie"><span>Entorno local aislado (base PostgreSQL en Docker, Electron). Producción no se modificó.</span><span>SICU · Pruebas de integración (Cypress)</span></div>
</div>

<main>
  <h2 class="sec">Integración incremental</h2>
  ${incrementales.map(tarjeta).join('')}
  <h2 class="sec">Integración por hilos</h2>
  ${hilos.map(tarjeta).join('')}
</main></body></html>`

fs.writeFileSync(path.join(RAIZ, 'pruebas', 'reporte_final_pruebas.html'), html)
console.log({ integracion: `${iPasan}/${todos.length}`, incrementales: `${kOk(incrementales)}/${kN(incrementales)}`, hilos: `${kOk(hilos)}/${kN(hilos)}` })

// Una sola integración (la primera incremental) como ejemplo para la diapositiva
const estilo = html.match(/<style>[\s\S]*?<\/style>/)[0]
fs.writeFileSync(path.join(RAIZ, 'pruebas', 'integracion_unica.html'),
  `<!doctype html><html lang="es"><head><meta charset="utf-8">${estilo}<style>html{font-size:16px}body{background:#fff}main{padding:1rem;max-width:none}.tarjeta{margin:0}</style></head><body><main>${tarjeta(incrementales[0])}</main></body></html>`)
