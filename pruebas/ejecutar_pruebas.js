// Corrida completa: BD local (Docker) -> servidor de apoyo -> backend real -> Newman -> resultados.json -> limpieza.
// Uso: npm run ejecutar_pruebas
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, execSync } = require('child_process');
const newman = require('newman');
const { crearApoyo, DB_URL } = require('./lib/apoyo');

const BACKEND = path.join(__dirname, '..', 'Backend');
const PUERTO = 3999;
const CONTENEDOR = 'sicu-pruebas-db';
const RESULTADOS = path.join(__dirname, 'resultados');
const casos = require('./casos.json');

const sh = (cmd, opts = {}) => execSync(cmd, { stdio: 'pipe', encoding: 'utf8', ...opts }).trim();
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const prepararBD = async () => {
  const estado = (() => { try { return sh(`docker inspect -f "{{.State.Running}}" ${CONTENEDOR}`); } catch { return 'no existe'; } })();
  if (estado === 'no existe') sh(`docker run -d --name ${CONTENEDOR} -e POSTGRES_PASSWORD=pruebas -e POSTGRES_DB=sicu_pruebas -p 55432:5432 postgres:16-alpine`);
  else if (estado !== 'true') sh(`docker start ${CONTENEDOR}`);
  for (let i = 0; i < 30; i++) {
    try { sh(`docker exec ${CONTENEDOR} pg_isready -U postgres -d sicu_pruebas`); break; } catch { await esperar(1000); }
  }
  const env = { ...process.env, DATABASE_URL: DB_URL };
  sh('npx prisma generate', { cwd: BACKEND, env });
  sh('npx prisma db push', { cwd: BACKEND, env });
};

const puertoLibre = (p) => new Promise((resolve) => {
  const s = net.createServer().once('error', () => resolve(false)).once('listening', () => s.close(() => resolve(true))).listen(p);
});

const levantarBackend = async () => {
  if (!(await puertoLibre(PUERTO))) throw new Error(`El puerto ${PUERTO} está ocupado; ciérralo para que la corrida use su propio backend.`);
  const log = fs.createWriteStream(path.join(RESULTADOS, 'servidor.log'));
  // Las variables de entorno tienen prioridad sobre Backend/.env (dotenv no sobrescribe)
  const env = {
    ...process.env,
    PORT: String(PUERTO),
    NODE_ENV: 'production',
    DATABASE_URL: DB_URL,
    DB_HOST: 'localhost', DB_PORT: '55432', DB_USER: 'postgres', DB_PASSWORD: 'pruebas', DB_NAME: 'sicu_pruebas',
    SUPABASE_URL: 'http://localhost:54321',
    SUPABASE_SERVICE_KEY: 'clave-falsa-de-pruebas',
    GMAIL_USER: '', GMAIL_APP_PASSWORD: '',
  };
  const proc = spawn(process.execPath, ['src/server.js'], { cwd: BACKEND, env });
  proc.stdout.pipe(log);
  proc.stderr.pipe(log);
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://localhost:${PUERTO}/health`);
      if (r.ok) return proc;
    } catch { /* aún arrancando */ }
    await esperar(500);
  }
  proc.kill();
  throw new Error('El backend no respondió en /health');
};

// Los pm.sendRequest de apoyo también emiten 'request'; solo se guarda la petición al endpoint real
const correrNewman = () => new Promise((resolve, reject) => {
  const porCaso = {};
  newman.run({
    collection: require('./createInscripcion.postman_collection.json'),
    environment: require('./local.postman_environment.json'),
    workingDir: __dirname,
    reporters: ['cli', 'json'],
    reporter: { json: { export: path.join(RESULTADOS, 'newman_report.json') } },
  }, (err) => (err ? reject(err) : resolve(porCaso)))
    .on('request', (err, a) => {
      if (!a.request.url.getPath().endsWith('/sicu/inscripciones')) return;
      const id = a.item.name.split(' ')[0];
      (porCaso[id] ||= { assertions: [] }).item = a.item;
      Object.assign(porCaso[id], { response: a.response, requestError: err ? err.message : null });
    })
    .on('assertion', (err, a) => {
      const id = a.item.name.split(' ')[0];
      (porCaso[id] ||= { assertions: [] }).assertions.push({ nombre: a.assertion, ok: !err, error: err ? err.message : null });
    });
});

const construirResultados = (porCaso, apoyo, fecha) => casos.map((caso) => {
  const ex = porCaso[caso.id];
  if (!ex || !ex.item) throw new Error(`Sin ejecución para ${caso.id}`);
  const crudo = ex.response ? ex.response.stream.toString('utf8') : null;
  let body = crudo;
  try { body = JSON.parse(crudo); } catch { /* no JSON */ }
  const { assertions } = ex;
  const veredicto = assertions.length > 0 && assertions.every((a) => a.ok) ? 'Exitoso' : 'Fallido';
  const campos = {};
  const archivos = {};
  for (const [k, { valor, descripcion }] of Object.entries(caso.campos)) {
    if (k.endsWith('_pdf')) {
      archivos[k] = { archivo: valor, bytes: fs.statSync(path.join(__dirname, 'fixtures', valor)).size, descripcion };
    } else {
      campos[k] = valor === null ? { enviado: false, descripcion } : { enviado: true, valor, longitud: valor.length, descripcion };
    }
  }
  const status = ex.response ? ex.response.code : null;
  const msg = body && typeof body === 'object' ? body.msg : null;
  return {
    id: caso.id,
    nombre: ex.item.name,
    tipo: caso.tipo,
    clases: caso.clases,
    descripcion: caso.descripcion,
    fecha,
    request: { metodo: 'POST', url: `http://localhost:${PUERTO}/sicu/inscripciones`, contentType: 'multipart/form-data', campos, archivos },
    status,
    statusTexto: ex.response ? ex.response.status : null,
    body,
    tiempoMs: ex.response ? ex.response.responseTime : null,
    resultadoEsperado: caso.esperado,
    resultadoReal: status === null ? 'Sin respuesta del servidor'
      : `Status ${status} ${ex.response.status}` + (msg ? ` – "${msg}"` : body && body.id_inscripcion ? ` – inscripción id ${body.id_inscripcion}, estado ${body.estado}` : ''),
    assertions,
    veredicto,
    verificacionBD: apoyo.verificaciones[caso.id] || null,
    subidasStorageSimulado: apoyo.subidas[caso.id] || [],
  };
});

// Cada respuesta 500 corresponde, en orden, a un bloque "[ERROR NO CONTROLADO]" del log del backend
const asignarErroresServidor = (resultados) => {
  const bloques = fs.readFileSync(path.join(RESULTADOS, 'servidor.log'), 'utf8').split('[ERROR NO CONTROLADO]').slice(1);
  const con500 = resultados.filter((r) => r.status === 500);
  if (bloques.length !== con500.length) throw new Error(`Log con ${bloques.length} errores y ${con500.length} respuestas 500`);
  con500.forEach((r, i) => {
    const b = bloques[i];
    const tipo = b.trim().split(':')[0];
    const codigo = (b.match(/code: '(\w+)'/) || [])[1] || null;
    const falta = (b.match(/Argument `(\w+)` is missing/) || [])[1];
    const detalle = codigo === 'P2000' ? 'The provided value for the column is too long for the column\'s type'
      : falta ? `Argument \`${falta}\` is missing` : b.split('\n').find((l) => l.trim()) || '';
    r.errorServidor = { tipo, codigo, detalle };
  });
};

(async () => {
  fs.mkdirSync(RESULTADOS, { recursive: true });
  console.log('1) Base de datos local en Docker…');
  await prepararBD();
  const cedulas = [...new Set(casos.map((c) => c.campos.cedula.valor).filter((v) => v !== null))];
  const apoyo = crearApoyo(cedulas);
  await apoyo.iniciar();
  let backend;
  try {
    console.log('2) Limpieza inicial de cédulas de prueba…');
    await apoyo.limpiarTodo();
    console.log(`3) Backend real en http://localhost:${PUERTO} (BD local, Storage simulado)…`);
    backend = await levantarBackend();
    const fecha = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
    console.log('4) Newman…');
    const porCaso = await correrNewman();
    // Se detiene el backend antes de leer su log para que esté completo
    await new Promise((r) => { backend.once('close', r); backend.kill(); });
    backend = null;
    const resultados = construirResultados(porCaso, apoyo, fecha);
    asignarErroresServidor(resultados);
    fs.writeFileSync(path.join(RESULTADOS, 'resultados.json'), JSON.stringify(resultados, null, 2));
    const ok = resultados.filter((r) => r.veredicto === 'Exitoso').length;
    console.log(`resultados.json: ${ok} Exitoso / ${resultados.length - ok} Fallido`);
  } finally {
    console.log('5) Limpieza final…');
    await apoyo.limpiarTodo();
    console.log(`   inscripciones restantes en BD local: ${await apoyo.total()}`);
    if (backend) backend.kill();
    await apoyo.cerrar();
  }
})().catch((e) => { console.error(e); process.exit(1); });
