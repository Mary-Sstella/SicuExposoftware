// Lee los 62 casos de las 4 tablas de datos del Word y genera casos.json.
// Uso: node leer_casos.js [ruta.docx]
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { abrir, texto } = require('./lib/word');

const WORD = process.argv[2] || path.join(__dirname, 'word', '3_modulo_software_2_original.docx');
const CAMPOS = ['nombre', 'apellidos', 'cedula', 'genero', 'carrera', 'correo_institucional', 'correo_personal',
  'lugar_origen', 'lugar_residencia', 'medio_transporte', 'ocupacion_padres', 'dias_semana', 'sisben_pdf', 'cedula_pdf'];
const ARCHIVOS = ['sisben_pdf', 'cedula_pdf'];
const DOMINIO = '@unicesar.edu.co';
const ALFANUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

const generar = (campo, n) => {
  if (campo === 'cedula') return Array.from({ length: n }, (_, i) => String((i + 1) % 10)).join('');
  const base = (k) => Array.from({ length: k }, (_, i) => ALFANUM[i % ALFANUM.length]).join('');
  if (campo.startsWith('correo') && n > DOMINIO.length) return base(n - DOMINIO.length).toLowerCase() + DOMINIO;
  return base(n);
};

// Devuelve { valor, descripcion }: valor null = campo no enviado; para archivos, valor = nombre del fixture
const interpretar = (campo, celda) => {
  const c = celda.trim();
  if (ARCHIVOS.includes(campo)) {
    const prefijo = campo.replace('_pdf', '');
    let m;
    if ((m = c.match(/^(\d+) bytes$/))) return { valor: `${prefijo}_${m[1]}.pdf`, descripcion: c };
    if ((m = c.match(/^(\w+)\.pdf \(6 MB\)$/))) return { valor: `${m[1]}_6MB.pdf`, descripcion: c };
    if (/^\w+\.(pdf|docx)$/.test(c)) return { valor: c, descripcion: c };
    throw new Error(`Archivo no reconocido en ${campo}: "${c}"`);
  }
  if (c === '(null)') return { valor: null, descripcion: c };
  let m;
  if ((m = c.match(/^\((?:vacío, )?0 (?:caracteres|dígitos)\)$/))) return { valor: '', descripcion: c };
  if ((m = c.match(/^\((\d+) (?:caracteres|dígitos)\)$/))) return { valor: generar(campo, Number(m[1])), descripcion: c };
  if ((m = c.match(/^(\S+) \((\d+) (?:carácter|caracteres|dígitos)\)$/))) {
    assert.strictEqual(m[1].length, Number(m[2]), `Longitud declarada no coincide: ${c}`);
    return { valor: m[1], descripcion: c };
  }
  if ((m = c.match(/^(\d+) \(ya registrada\)$/))) return { valor: m[1], descripcion: c };
  assert(!c.includes('('), `Celda no reconocida en ${campo}: "${c}"`);
  return { valor: c, descripcion: c };
};

(async () => {
  const { tablas } = await abrir(WORD);
  const deDatos = tablas.filter((t) => texto(t.filas[0][0]) === 'nombre');
  assert.strictEqual(deDatos.length, 4, 'Se esperaban 4 tablas de datos');
  const grupos = [
    { tipo: 'valido', tabla: 'Clases de equivalencia – Casos Válidos' },
    { tipo: 'invalido', tabla: 'Clases de equivalencia – Casos no Válidos' },
    { tipo: 'valido', tabla: 'Valores límite – Casos Válidos' },
    { tipo: 'invalido', tabla: 'Valores límite – Casos no Válidos' },
  ];

  // Sección B: bloques de 3 tablas que empiezan con "Caso de prueba ID"
  const bloquesB = {};
  tablas.forEach((t, i) => {
    if (texto(t.filas[0][0]) !== 'Caso de prueba ID') return;
    const id = texto(t.filas[0][1]).trim();
    const datos = {};
    tablas[i + 1].filas.slice(1).forEach((fila) => {
      const m = texto(fila[fila.length - 1]).match(/^(\w+) = (.*)$/s);
      if (m) datos[m[1]] = m[2].trim();
    });
    bloquesB[id] = {
      descripcion: texto(t.filas[0][3]).trim(),
      datos,
      esperado: texto(tablas[i + 2].filas[2][2]).trim(),
    };
  });

  const casos = [];
  deDatos.forEach((t, g) => {
    const enc = t.filas[0].map((c) => texto(c).trim());
    assert.deepStrictEqual(enc, [...CAMPOS, 'Clases cubiertas']);
    t.filas.slice(1).forEach((fila) => {
      const id = `CP-${String(casos.length + 1).padStart(2, '0')}`;
      const celdas = fila.map((c) => texto(c).trim());
      const campos = {};
      CAMPOS.forEach((campo, j) => { campos[campo] = interpretar(campo, celdas[j]); });
      const b = bloquesB[id];
      assert(b, `Falta ${id} en la sección B`);
      // La sección B debe repetir los mismos datos que la tabla de casos
      CAMPOS.forEach((campo, j) => assert.strictEqual(b.datos[campo], celdas[j], `${id}.${campo}: tabla="${celdas[j]}" B="${b.datos[campo]}"`));
      casos.push({
        id,
        tipo: grupos[g].tipo,
        tabla: grupos[g].tabla,
        clases: celdas[CAMPOS.length],
        descripcion: b.descripcion,
        esperado: b.esperado,
        campos,
      });
    });
  });
  assert.strictEqual(casos.length, 62);
  fs.writeFileSync(path.join(__dirname, 'casos.json'), JSON.stringify(casos, null, 2));
  console.log(`casos.json: ${casos.length} casos (${casos.filter((c) => c.tipo === 'valido').length} válidos)`);
})().catch((e) => { console.error(e.message); process.exit(1); });
