// Corre las pruebas de integración de punta a punta:
//   BD local (Docker) -> backend de pruebas (reloj fijo en día hábil) -> Vite -> Cypress (un spec a la vez, en orden) -> reporte.
// Uso (desde Frontend/): node cypress/scripts/ejecutar-integracion.mjs
import fs from 'fs'
import net from 'net'
import path from 'path'
import { spawn, execSync, execFileSync } from 'child_process'
import { FECHA_FIJA } from '../support/datos.js'
import { DB_URL } from '../plugins/db.js'

const RAIZ = path.resolve('..')
const BACKEND = path.join(RAIZ, 'Backend')
const REPORTES = path.resolve('cypress/reports')
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
// Bottom-Up: primero las integraciones de hojas (01) hasta las de nivel superior (08); luego los hilos
const SPECS = [
  'incremental/01-inscripcion', 'incremental/02-aprobacion', 'incremental/03-dia-rango', 'incremental/04-reserva-turno',
  'incremental/05-asistencia-qr', 'incremental/06-asistencia-huella', 'incremental/07-asistencia-cedula', 'incremental/08-configuracion',
  'hilos/hilo1-inscripcion', 'hilos/hilo2-reserva', 'hilos/hilo3-asistencia', 'hilos/hilo4-soporte', 'hilos/hilo5-resena',
].map((s) => `cypress/e2e/integracion/${s}.cy.js`)

// Filtro opcional: node ejecutar-integracion.mjs 05-asistencia
// --agregar: vuelve a correr solo esos specs y reemplaza sus resultados sin borrar los demás
const AGREGAR = process.argv.includes('--agregar')
const FILTRO = process.argv.slice(2).find((a) => !a.startsWith('--'))
const A_CORRER = FILTRO ? SPECS.filter((s) => FILTRO.split(',').some((f) => s.includes(f))) : SPECS
const OFFSET = Date.parse(FECHA_FIJA) - Date.now()
const sh = (cmd, opts = {}) => execSync(cmd, { encoding: 'utf8', stdio: 'pipe', ...opts }).trim()
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))
const puertoLibre = (p) => new Promise((ok) => {
  const s = net.createServer().once('error', () => ok(false)).once('listening', () => s.close(() => ok(true))).listen(p)
})
const esperarUrl = async (url, intentos = 120) => {
  for (let i = 0; i < intentos; i++) {
    try { if ((await fetch(url)).ok) return } catch { /* aún no responde */ }
    await esperar(500)
  }
  throw new Error(`No respondió ${url}`)
}

const prepararBD = () => {
  const estado = (() => { try { return sh('docker inspect -f "{{.State.Running}}" sicu-pruebas-db') } catch { return 'no' } })()
  if (estado === 'no') sh('docker run -d --name sicu-pruebas-db -e POSTGRES_PASSWORD=pruebas -p 55432:5432 postgres:16-alpine')
  else if (estado !== 'true') sh('docker start sicu-pruebas-db')
  for (let i = 0; i < 30; i++) { try { sh('docker exec sicu-pruebas-db pg_isready -U postgres'); break } catch { execSync('ping -n 2 127.0.0.1 >NUL', { shell: true }) } }
  if (!sh('docker exec sicu-pruebas-db psql -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname=\'sicu_cypress\'"')) {
    sh('docker exec sicu-pruebas-db psql -U postgres -c "CREATE DATABASE sicu_cypress"')
  }
  // El pool pg del backend (config/db.js) exige SSL, como Supabase: se activa SSL en el Postgres local con un
  // certificado autofirmado generado con el openssl de Git for Windows
  if (sh('docker exec sicu-pruebas-db psql -U postgres -tAc "SHOW ssl"') !== 'on') {
    const tmp = path.resolve('cypress/reports')
    fs.mkdirSync(tmp, { recursive: true })
    execFileSync('C:/Program Files/Git/mingw64/bin/openssl.exe', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '30',
      '-subj', '/CN=localhost', '-keyout', `${tmp}/server.key`, '-out', `${tmp}/server.crt`], { stdio: 'ignore' })
    sh(`docker cp "${tmp}/server.crt" sicu-pruebas-db:/var/lib/postgresql/data/server.crt`)
    sh(`docker cp "${tmp}/server.key" sicu-pruebas-db:/var/lib/postgresql/data/server.key`)
    fs.rmSync(`${tmp}/server.key`); fs.rmSync(`${tmp}/server.crt`)
    sh('docker exec sicu-pruebas-db sh -c "chown postgres:postgres /var/lib/postgresql/data/server.* && chmod 600 /var/lib/postgresql/data/server.key"')
    sh('docker exec sicu-pruebas-db psql -U postgres -c "ALTER SYSTEM SET ssl = on" -c "SELECT pg_reload_conf()"')
  }
  const env = { ...process.env, DATABASE_URL: DB_URL }
  sh('npx prisma generate', { cwd: BACKEND, env })
  sh('npx prisma db push', { cwd: BACKEND, env })
}

const levantarBackend = async (log) => {
  if (!(await puertoLibre(3999))) throw new Error('El puerto 3999 está ocupado')
  const env = {
    ...process.env, PORT: '3999', NODE_ENV: 'production', RELOJ_OFFSET_MS: String(OFFSET),
    DATABASE_URL: DB_URL, DB_HOST: 'localhost', DB_PORT: '55432', DB_USER: 'postgres', DB_PASSWORD: 'pruebas', DB_NAME: 'sicu_cypress',
    SUPABASE_URL: 'http://localhost:54321', SUPABASE_SERVICE_KEY: 'clave-falsa-de-pruebas', GMAIL_USER: '', GMAIL_APP_PASSWORD: '',
  }
  const proc = spawn(process.execPath, ['-r', path.resolve('cypress/scripts/reloj-backend.cjs'), 'src/server.js'], { cwd: BACKEND, env })
  proc.stdout.pipe(log, { end: false })
  proc.stderr.pipe(log, { end: false })
  await esperarUrl('http://localhost:3999/health')
  return proc
}

const detener = (proc) => new Promise((ok) => { if (!proc || proc.exitCode !== null) return ok(); proc.once('exit', ok); spawn('taskkill', ['/pid', String(proc.pid), '/T', '/F']) })

const correr = (cmd, args, log) => new Promise((ok) => {
  // VS Code exporta ELECTRON_RUN_AS_NODE=1 y eso impide que arranque el Electron de Cypress
  const { ELECTRON_RUN_AS_NODE, ...env } = process.env
  // Electron no ejecuta el before:browser:launch de cypress.config: la cámara falsa del QR se pasa por esta variable
  const video = path.resolve('cypress/fixtures/camara-qr.y4m')
  const camara = `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-video-capture=${video}`
  const p = spawn(cmd, args, { shell: true, env: { ...env, FORCE_COLOR: '0', ELECTRON_EXTRA_LAUNCH_ARGS: camara } })
  p.stdout.on('data', (d) => { process.stdout.write(d); log.write(d) })
  p.stderr.on('data', (d) => { process.stderr.write(d); log.write(d) })
  p.on('exit', ok)
})

if (AGREGAR) {
  const DIR_MW = path.join(REPORTES, 'mochawesome')
  for (const spec of A_CORRER) {
    const nombre = path.basename(spec)
    for (const j of fs.readdirSync(DIR_MW)) if (fs.readFileSync(path.join(DIR_MW, j), 'utf8').includes(nombre)) fs.rmSync(path.join(DIR_MW, j))
    fs.rmSync(path.join('cypress/screenshots', nombre), { recursive: true, force: true })
  }
} else {
  fs.rmSync(REPORTES, { recursive: true, force: true })
  fs.rmSync('cypress/screenshots', { recursive: true, force: true })
  fs.rmSync('cypress/videos', { recursive: true, force: true })
}
fs.mkdirSync(REPORTES, { recursive: true })
const logBackend = fs.createWriteStream(path.join(REPORTES, 'backend.log'), { flags: AGREGAR ? 'a' : 'w' })
const consola = fs.createWriteStream(path.join(REPORTES, 'consola.txt'), { flags: AGREGAR ? 'a' : 'w' })

console.log(`Reloj de prueba: ${FECHA_FIJA} (desplazamiento ${OFFSET} ms)`)
prepararBD()
if (!(await puertoLibre(5173))) throw new Error('El puerto 5173 está ocupado: cierra el frontend que tengas abierto')
// Build de producción + preview: el servidor de desarrollo recarga la página cuando Cypress escribe capturas/reportes
const envVite = { ...process.env, VITE_API_URL: 'http://localhost:3999/sicu' }
sh('npx vite build --outDir dist-pruebas --emptyOutDir', { env: envVite })
const vite = spawn('npx', ['vite', 'preview', '--outDir', 'dist-pruebas', '--port', '5173', '--strictPort'], { shell: true, env: envVite })
vite.stdout.pipe(fs.createWriteStream(path.join(REPORTES, 'vite.log')))
let backend
try {
  await esperarUrl('http://localhost:5173')
  for (const spec of A_CORRER) {
    // Backend nuevo por spec: reinicia los contadores del rate limiter (500 req / 15 min, 50 logins / hora)
    backend = await levantarBackend(logBackend)
    await correr('npx', ['cypress', 'run', '--browser', process.env.NAVEGADOR || 'electron', '--spec', spec, '--expose', `RELOJ_OFFSET_MS=${OFFSET}`], consola)
    await detener(backend)
    backend = null
  }
} finally {
  await detener(backend)
  await detener(vite)
}

// Reporte mochawesome unificado + captura del resumen
const DIR_JSON = path.join(REPORTES, 'mochawesome')
if (!fs.existsSync(DIR_JSON) || !fs.readdirSync(DIR_JSON).length) {
  console.error('Ninguna prueba llegó a ejecutarse: revisa el error de Cypress más arriba.')
  process.exit(1)
}
sh('npx mochawesome-merge "cypress/reports/mochawesome/*.json" -o cypress/reports/integracion.json')
sh('npx marge cypress/reports/integracion.json --reportDir cypress/reports/html --reportFilename reporte-integracion --reportTitle "SICU – Pruebas de integración" --reportPageTitle "SICU – Pruebas de integración" --inline --charts')
const html = path.resolve('cypress/reports/html/reporte-integracion.html').replace(/\\/g, '/')
fs.mkdirSync('cypress/screenshots', { recursive: true })
execSync(`"${CHROME}" --headless=new --disable-gpu --hide-scrollbars --window-size=1366,1400 --virtual-time-budget=8000 --screenshot="${path.resolve('cypress/screenshots/reporte-mochawesome.png')}" "file:///${html}"`, { stdio: 'ignore' })
const r = JSON.parse(fs.readFileSync('cypress/reports/integracion.json', 'utf8')).stats
console.log(`\nResumen: ${r.tests} pruebas · ${r.passes} pasaron · ${r.failures} fallaron · ${r.passPercent}%`)
