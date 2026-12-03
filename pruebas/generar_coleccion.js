// Genera la colección Postman (una request por CP) y el entorno local a partir de casos.json.
const fs = require('fs');
const path = require('path');
const casos = require('./casos.json');

const MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

const descCorta = (c) => {
  const sinClases = c.descripcion.replace(/^\[[^\]]*\]\s*/, '');
  return sinClases.split(';')[0].replace(/\.$/, '');
};

// Errores que el controlador/middleware sí define (status y mensaje exactos)
const errorDefinido = (c) => {
  if (c.id === 'CP-24') return { status: 409, msg: 'La cédula ya tiene una solicitud registrada' };
  const archivos = [c.campos.sisben_pdf.valor, c.campos.cedula_pdf.valor];
  if (archivos.some((a) => /_(6MB|5242881)\.pdf$/.test(a))) return { status: 400, msg: 'El archivo no debe superar 5MB' };
  if (archivos.some((a) => a.endsWith('.docx'))) return { status: 400, msgIncluye: 'Tipo de archivo no permitido' };
  return null;
};

const preRequest = (c) => `// Prerrequisito: no debe existir inscripción previa con la cédula (salvo CP-24, que depende de CP-01)
const CP = '${c.id}';
const CEDULA = ${JSON.stringify(c.campos.cedula.valor)};
pm.sendRequest({
  url: pm.environment.get('helperUrl') + '/__pruebas/preparar',
  method: 'POST',
  header: { 'Content-Type': 'application/json' },
  body: { mode: 'raw', raw: JSON.stringify({ cp: CP, cedula: CEDULA, limpiar: CP !== 'CP-24' }) }
}, (err, res) => {
  if (err) throw err;
  pm.variables.set('total_antes', res.json().total);
});`;

const tests = (c) => `const CP = '${c.id}';
const CEDULA = ${JSON.stringify(c.campos.cedula.valor)};
const ESPERADO = '${c.tipo}';
const ERROR_DEFINIDO = ${JSON.stringify(errorDefinido(c))};
let body = null;
try { body = pm.response.json(); } catch (e) { /* respuesta no JSON */ }

if (ESPERADO === 'valido') {
  pm.test('Status 201 Created', () => pm.response.to.have.status(201));
  pm.test('Respuesta con estado PENDIENTE y fecha_solicitud automática', () => {
    pm.expect(body).to.be.an('object');
    pm.expect(body.estado).to.eql('PENDIENTE');
    pm.expect(body.fecha_solicitud).to.be.a('string');
  });
} else {
  pm.test('Status 4xx (solicitud rechazada por validación)', () => pm.expect(pm.response.code).to.be.within(400, 499));
  pm.test('Respuesta con mensaje de error (msg)', () => {
    pm.expect(body).to.be.an('object');
    pm.expect(body.msg).to.be.a('string').and.not.empty;
  });
  if (ERROR_DEFINIDO) {
    pm.test('Status y mensaje definidos por el controlador', () => {
      pm.response.to.have.status(ERROR_DEFINIDO.status);
      if (ERROR_DEFINIDO.msg) pm.expect(body && body.msg).to.eql(ERROR_DEFINIDO.msg);
      if (ERROR_DEFINIDO.msgIncluye) pm.expect(body && body.msg).to.include(ERROR_DEFINIDO.msgIncluye);
    });
  }
}

pm.sendRequest({
  url: pm.environment.get('helperUrl') + '/__pruebas/verificar',
  method: 'POST',
  header: { 'Content-Type': 'application/json' },
  body: { mode: 'raw', raw: JSON.stringify({ cp: CP, cedula: CEDULA }) }
}, (err, res) => {
  if (err) throw err;
  const v = res.json();
  const antes = Number(pm.variables.get('total_antes'));
  if (ESPERADO === 'valido') {
    pm.test('BD: el registro existe con estado PENDIENTE', () => {
      pm.expect(v.registro, 'registro en BD').to.not.be.null;
      pm.expect(v.registro.estado).to.eql('PENDIENTE');
      pm.expect(v.total).to.eql(antes + 1);
    });
  } else {
    pm.test('BD: no se creó ningún registro', () => {
      pm.expect(v.total, 'total de inscripciones').to.eql(antes);
      if (CEDULA !== null && CP !== 'CP-24') pm.expect(v.registro, 'registro con esa cédula').to.be.null;
    });
  }
});`;

const item = (c) => {
  const formdata = Object.entries(c.campos).map(([key, { valor, descripcion }]) => {
    if (key.endsWith('_pdf')) {
      return { key, type: 'file', src: `fixtures/${valor}`, contentType: MIME[valor.split('.').pop()], description: descripcion };
    }
    if (valor === null) return { key, value: '', type: 'text', disabled: true, description: '(null): campo no enviado' };
    return { key, value: valor, type: 'text', description: descripcion };
  });
  return {
    name: `${c.id} – ${descCorta(c)}`,
    event: [
      { listen: 'prerequest', script: { type: 'text/javascript', exec: preRequest(c).split('\n') } },
      { listen: 'test', script: { type: 'text/javascript', exec: tests(c).split('\n') } },
    ],
    request: {
      method: 'POST',
      header: [],
      body: { mode: 'formdata', formdata },
      url: { raw: '{{baseUrl}}/sicu/inscripciones', host: ['{{baseUrl}}'], path: ['sicu', 'inscripciones'] },
      description: `${c.descripcion}\n\nClases cubiertas: ${c.clases}\n\nResultado esperado: ${c.esperado}`,
    },
  };
};

const coleccion = {
  info: {
    name: 'SICU – createInscripcion (CP-01 a CP-62)',
    description: 'POST /sicu/inscripciones (multipart/form-data). Generada desde las tablas de 3_modulo_software_2.docx por generar_coleccion.js.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: casos.map(item),
};

const entorno = {
  name: 'SICU local (pruebas)',
  values: [
    { key: 'baseUrl', value: 'http://localhost:3999', enabled: true },
    { key: 'helperUrl', value: 'http://localhost:54321', enabled: true },
  ],
};

fs.writeFileSync(path.join(__dirname, 'createInscripcion.postman_collection.json'), JSON.stringify(coleccion, null, 2));
fs.writeFileSync(path.join(__dirname, 'local.postman_environment.json'), JSON.stringify(entorno, null, 2));
console.log(`Colección: ${coleccion.item.length} requests`);
