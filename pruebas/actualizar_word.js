// Escribe los resultados en una copia del Word: sección B (fecha, estados, resultados actuales),
// sección C (imagen + resultado) y la tabla final (borrador de observaciones y concepto).
// Uso: node actualizar_word.js   ->  word/3_modulo_software_2_con_resultados.docx
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { abrir, hijos, texto, serializar } = require('./lib/word');
const { textoResultado, observaciones, conceptoFinal } = require('./lib/redaccion');

const ORIGINAL = path.join(__dirname, 'word', '3_modulo_software_2_original.docx');
const SALIDA = path.join(__dirname, 'word', '3_modulo_software_2_con_resultados.docx');
const resultados = Object.fromEntries(require('./resultados/resultados.json').map((r) => [r.id, r]));
const ANCHO_EMU = 4.0 * 914400;

// Reemplaza el texto de una celda conservando el formato del primer párrafo y del primer run
const ponerTexto = (tc, lineas) => {
  const doc = tc.ownerDocument;
  const [p, ...resto] = hijos(tc, 'w:p');
  resto.forEach((x) => tc.removeChild(x));
  let run = hijos(p, 'w:r')[0];
  hijos(p, 'w:r').slice(1).forEach((x) => p.removeChild(x));
  if (!run) {
    run = doc.createElement('w:r');
    p.appendChild(run);
  }
  hijos(run, 'w:t').forEach((x) => run.removeChild(x));
  const t = doc.createElement('w:t');
  t.setAttribute('xml:space', 'preserve');
  run.appendChild(t);
  const lista = [].concat(lineas);
  t.textContent = lista[0];
  lista.slice(1).forEach((linea) => {
    const copia = p.cloneNode(true);
    hijos(hijos(copia, 'w:r')[0], 'w:t')[0].textContent = linea;
    tc.appendChild(copia);
  });
};

const xmlImagen = (rId, docPrId, nombre, cx, cy) => `<w:r xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docPrId}" name="Evidencia ${nombre}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="${nombre}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;

const tamPng = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });

(async () => {
  const { zip, doc, tablas } = await abrir(ORIGINAL);
  const nTablas = tablas.length;
  const { DOMParser } = require('@xmldom/xmldom');
  let rels = await zip.file('word/_rels/document.xml.rels').async('string');
  const docXml = await zip.file('word/document.xml').async('string');
  let docPrId = Math.max(0, ...[...docXml.matchAll(/<wp:docPr id="(\d+)"/g)].map((m) => Number(m[1]))) + 1;
  let rIdN = Math.max(...[...rels.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]))) + 1;
  const vistos = { B: new Set(), C: new Set() };

  tablas.forEach((t, i) => {
    const cab = texto(t.filas[0][0]).trim();
    // Sección B: tabla 1 (ID/fecha/estado) y tabla 3 (escenario) de cada bloque
    if (cab === 'Caso de prueba ID') {
      const id = texto(t.filas[0][1]).trim();
      const r = resultados[id];
      assert(r, `Sin resultado para ${id}`);
      assert.strictEqual(texto(t.filas[2][0]).trim(), 'Fecha de prueba');
      ponerTexto(t.filas[2][1], r.fecha);
      ponerTexto(t.filas[2][3], r.veredicto);
      const esc = tablas[i + 2];
      assert.strictEqual(texto(esc.filas[0][0]).trim(), 'Escenario de pruebas');
      assert.strictEqual(texto(esc.filas[1][3]).trim(), 'Resultados Actuales');
      ponerTexto(esc.filas[2][3], textoResultado(r));
      ponerTexto(esc.filas[2][4], r.veredicto);
      vistos.B.add(id);
    }
    // Sección C: fila 3 = [caso | imagen | resultado]
    if (cab === 'Prueba') {
      const id = texto(t.filas[2][0]).match(/^CP-\d{2}/)[0];
      const r = resultados[id];
      const png = fs.readFileSync(path.join(__dirname, 'evidencias', `${id}.png`));
      const { w, h } = tamPng(png);
      zip.file(`word/media/evidencia_${id}.png`, png);
      const rId = `rId${rIdN++}`;
      rels = rels.replace('</Relationships>', `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/evidencia_${id}.png"/></Relationships>`);
      const celda = t.filas[2][1];
      const p = hijos(celda, 'w:p')[0];
      hijos(p, 'w:r').forEach((x) => p.removeChild(x));
      const pPr = hijos(p, 'w:pPr')[0];
      hijos(pPr, 'w:jc').forEach((x) => pPr.removeChild(x));
      const jc = doc.createElement('w:jc');
      jc.setAttribute('w:val', 'center');
      pPr.appendChild(jc);
      const run = new DOMParser().parseFromString(xmlImagen(rId, docPrId++, id, ANCHO_EMU, Math.round(ANCHO_EMU * h / w)), 'text/xml').documentElement;
      p.appendChild(doc.importNode(run, true));
      ponerTexto(t.filas[2][2], textoResultado(r));
      vistos.C.add(id);
    }
    if (cab === 'Observaciones Técnicas/funcionales') {
      const todos = Object.values(resultados);
      ponerTexto(t.filas[0][1], observaciones(todos));
      ponerTexto(t.filas[1][1], conceptoFinal(todos));
    }
  });

  assert.strictEqual(vistos.B.size, 62);
  assert.strictEqual(vistos.C.size, 62);
  zip.file('word/document.xml', serializar(doc));
  zip.file('word/_rels/document.xml.rels', rels);
  fs.writeFileSync(SALIDA, await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));

  // Comprobación: el archivo se vuelve a abrir y conserva el mismo número de tablas
  const verif = await abrir(SALIDA);
  assert.strictEqual(verif.tablas.length, nTablas);
  const pendientes = verif.tablas.flatMap((t) => t.filas.flat()).filter((c) => /Pendiente de ejecución|No Ejecutado|Por definir|Por completar/.test(texto(c)));
  assert.strictEqual(pendientes.length, 0, `Quedaron ${pendientes.length} celdas sin actualizar`);
  console.log(`OK: ${SALIDA} (${nTablas} tablas, 62 CP en B y C, 62 imágenes)`);
})().catch((e) => { console.error(e); process.exit(1); });
