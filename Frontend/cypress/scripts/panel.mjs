// Panel web local para ejecutar las pruebas de integración y ver sus resultados.
// Uso (desde Frontend/): node cypress/scripts/panel.mjs   ->   http://localhost:4600
import fs from 'fs'
import http from 'http'
import path from 'path'
import { spawn, execSync } from 'child_process'
import { CASOS } from './casos.mjs'

process.chdir(path.resolve(import.meta.dirname, '../..'))
const PUERTO = 4600
const MW = 'cypress/reports/mochawesome'
const base = (p) => String(p).split(/[\\/]/).pop()
const SPECS = [...new Set(CASOS.map((c) => c.archivo))]
const leerJson = (f, defecto) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return defecto } }
const listar = (d) => { try { return fs.readdirSync(d) } catch { return [] } }

let corrida = null // { proc, specs, inicio, log, fin, codigo, detenida }

// Pruebas (y hooks fallidos) de un reporte mochawesome
const pruebasDe = (suite) => [
  ...(suite.tests || []),
  ...[...(suite.beforeHooks || []), ...(suite.afterHooks || [])].filter((h) => h.fail),
  ...(suite.suites || []).flatMap(pruebasDe),
]

const resultados = () => {
  const porSpec = {}
  for (const f of listar(MW).filter((f) => f.endsWith('.json'))) {
    const j = leerJson(path.join(MW, f))
    if (!j) continue // a medio escribir
    for (const r of j.results) {
      const nombre = base(r.file || r.fullFile)
      if (!porSpec[nombre] || porSpec[nombre].fecha < j.stats.start) porSpec[nombre] = { fecha: j.stats.start, ms: j.stats.duration, pruebas: pruebasDe(r) }
    }
  }
  return porSpec
}

const estado = () => {
  const res = resultados()
  const obs = leerJson('cypress/reports/observaciones.json', {})
  const viva = corrida && !corrida.fin
  const actual = viva ? [...corrida.log.matchAll(/Running:\s+(\S+\.cy\.js)/g)].pop()?.[1] : null
  const specs = SPECS.map((archivo) => {
    const nombre = base(archivo)
    const r = res[nombre]
    // Durante una corrida, un resultado anterior a su inicio no cuenta para los specs pedidos
    const pedido = viva && corrida.specs.includes(archivo)
    const vigente = r && (!pedido || r.fecha >= corrida.inicio) ? r : null
    const capturas = listar(`cypress/screenshots/${nombre}`)
    const casos = CASOS.filter((c) => c.archivo === archivo).map((c) => ({ ...c }))
    for (const t of vigente?.pruebas || []) {
      let c = casos.find((c) => t.title.includes(c.id))
      if (!c) casos.push((c = { id: '', nombre: t.title }))
      c.estado = t.pass ? 'pasa' : t.fail ? 'falla' : 'omitida'
      c.ms = t.duration
      c.error = t.err?.message
    }
    for (const c of casos) {
      c.observado = obs[c.id]
      c.capturas = c.id ? capturas.filter((f) => f.includes(c.id)).map((f) => `screenshots/${nombre}/${f}`) : []
    }
    return {
      archivo, nombre, casos, fecha: vigente?.fecha, ms: vigente?.ms,
      fase: actual === nombre && !vigente ? 'ejecutando' : pedido && !vigente ? 'en cola' : null,
      video: vigente && fs.existsSync(`cypress/videos/${nombre}.mp4`) ? `videos/${nombre}.mp4` : null,
    }
  })
  return {
    specs,
    corrida: corrida && { activa: viva, codigo: corrida.codigo, detenida: corrida.detenida, actual, log: corrida.log.slice(-6000) },
  }
}

const ejecutar = (specs) => {
  const todas = specs.length === SPECS.length
  const args = ['cypress/scripts/ejecutar-integracion.mjs']
  if (!todas) {
    args.push(specs.map((s) => base(s).replace('.cy.js', '')).join(','))
    if (fs.existsSync(MW)) args.push('--agregar') // conserva los resultados de los demás archivos
  }
  const proc = spawn(process.execPath, args, { env: { ...process.env, NAVEGADOR: 'electron' } })
  const c = (corrida = { proc, specs, inicio: new Date().toISOString(), log: '' })
  const anotar = (d) => { c.log = (c.log + d).slice(-200000) }
  proc.stdout.on('data', anotar)
  proc.stderr.on('data', anotar)
  proc.on('close', (codigo) => { c.fin = true; c.codigo = codigo })
}

const TIPOS = { '.png': 'image/png', '.mp4': 'video/mp4' }
const enviarArchivo = (req, res, rel) => {
  const f = path.resolve('cypress', rel)
  const permitido = ['cypress/screenshots', 'cypress/videos'].some((d) => f.startsWith(path.resolve(d) + path.sep))
  if (!permitido || !TIPOS[path.extname(f)] || !fs.existsSync(f)) return res.writeHead(404).end()
  const total = fs.statSync(f).size
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '') // rango: permite adelantar el video
  const ini = m ? Number(m[1]) : 0
  const fin = m && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1
  if (ini > fin) return res.writeHead(416).end()
  res.writeHead(m ? 206 : 200, {
    'Content-Type': TIPOS[path.extname(f)], 'Accept-Ranges': 'bytes', 'Content-Length': fin - ini + 1,
    ...(m && { 'Content-Range': `bytes ${ini}-${fin}/${total}` }),
  })
  fs.createReadStream(f, { start: ini, end: fin }).pipe(res)
}

const json = (res, codigo, datos) => res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(datos))

http.createServer((req, res) => {
  // Solo peticiones locales: evita que otra página web dispare corridas o lea evidencias
  if (![`localhost:${PUERTO}`, `127.0.0.1:${PUERTO}`].includes(req.headers.host)) return res.writeHead(403).end()
  const url = new URL(req.url, 'http://localhost')
  if (req.method === 'GET') {
    if (url.pathname === '/') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(fs.readFileSync('cypress/scripts/panel.html'))
    if (url.pathname === '/estado') return json(res, 200, estado())
    return enviarArchivo(req, res, decodeURIComponent(url.pathname.slice(1)))
  }
  if (req.method !== 'POST' || req.headers['x-panel'] !== '1') return res.writeHead(403).end()
  if (url.pathname === '/detener') {
    if (corrida && !corrida.fin) { corrida.detenida = true; spawn('taskkill', ['/pid', String(corrida.proc.pid), '/T', '/F']) }
    return json(res, 200, {})
  }
  if (url.pathname === '/ejecutar') {
    if (corrida && !corrida.fin) return json(res, 409, { msg: 'Ya hay una corrida en curso' })
    const pedidos = (url.searchParams.get('specs') || '').split(',')
    const specs = SPECS.filter((s) => pedidos.includes(s))
    if (!specs.length) return json(res, 400, { msg: 'Petición no válida' })
    // Sin Docker el script borra reportes y luego falla: se comprueba antes
    try { execSync('docker version', { stdio: 'ignore', timeout: 15000 }) } catch { return json(res, 503, { msg: 'Docker no responde. Abre Docker Desktop, espera a que esté "running" y vuelve a intentar.' }) }
    ejecutar(specs)
    return json(res, 200, {})
  }
  res.writeHead(404).end()
}).on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `El panel ya está abierto: http://localhost:${PUERTO}` : e.message); process.exit(1) })
  .listen(PUERTO, 'localhost', () => {
    console.log(`Panel de pruebas: http://localhost:${PUERTO}   (Ctrl+C para cerrarlo)`)
    if (!process.argv.includes('--sin-abrir')) spawn('cmd', ['/c', 'start', '', `http://localhost:${PUERTO}`])
  })
