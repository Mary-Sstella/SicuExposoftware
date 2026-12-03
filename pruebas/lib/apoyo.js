// Servidor de apoyo para las pruebas (puerto 54321):
//  - Simula Supabase Storage para que los PDF no se suban al proyecto real.
//  - /__pruebas/preparar y /__pruebas/verificar: limpian y consultan la BD LOCAL por cédula.
const http = require('http');
const { Pool } = require('pg');

const DB_URL = 'postgresql://postgres:pruebas@localhost:55432/sicu_pruebas';

const crearApoyo = (cedulasPrueba) => {
  const pool = new Pool({ connectionString: DB_URL, max: 2 });
  const permitidas = new Set(cedulasPrueba);
  const subidas = {};       // cp -> [{ ruta, bytes, contentType }]
  const verificaciones = {}; // cp -> { total, registro }
  let cpActual = null;

  const borrar = (cedula) => {
    // Solo se borran cédulas que pertenecen a los casos de prueba
    if (!permitidas.has(cedula)) throw new Error(`Cédula fuera de la lista de pruebas: ${cedula}`);
    return pool.query('DELETE FROM inscripciones WHERE cedula = $1', [cedula]);
  };
  const total = async () => Number((await pool.query('SELECT count(*) FROM inscripciones')).rows[0].count);
  const registro = async (cedula) => {
    if (cedula === null) return null;
    const r = await pool.query('SELECT id_inscripcion, cedula, estado, fecha_solicitud, sisben_pdf, cedula_pdf FROM inscripciones WHERE cedula = $1', [cedula]);
    return r.rows[0] || null;
  };

  const leerBody = (req) => new Promise((resolve) => {
    const partes = [];
    req.on('data', (d) => partes.push(d));
    req.on('end', () => resolve(Buffer.concat(partes)));
  });

  const server = http.createServer(async (req, res) => {
    const json = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    try {
      const body = await leerBody(req);
      if (req.url.startsWith('/storage/v1/object/')) {
        const ruta = decodeURIComponent(req.url.replace('/storage/v1/object/', '').split('?')[0]);
        (subidas[cpActual] ||= []).push({ ruta, bytes: body.length, contentType: req.headers['content-type'] });
        return json(200, { Key: ruta, Id: `mock-${Date.now()}` });
      }
      const datos = body.length ? JSON.parse(body) : {};
      if (req.url === '/__pruebas/preparar') {
        cpActual = datos.cp;
        if (datos.limpiar && datos.cedula !== null) await borrar(datos.cedula);
        return json(200, { total: await total() });
      }
      if (req.url === '/__pruebas/verificar') {
        const v = { total: await total(), registro: await registro(datos.cedula) };
        verificaciones[datos.cp] = v;
        return json(200, v);
      }
      json(404, { msg: 'no encontrado' });
    } catch (e) {
      json(500, { msg: e.message });
    }
  });

  return {
    iniciar: () => new Promise((resolve, reject) => server.once('error', reject).listen(54321, resolve)),
    cerrar: async () => { server.close(); await pool.end(); },
    limpiarTodo: async () => { for (const c of permitidas) await borrar(c); },
    total,
    subidas,
    verificaciones,
  };
};

module.exports = { crearApoyo, DB_URL };
