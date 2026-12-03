// Lectura de tablas del .docx (JSZip + xmldom). Lo usan leer_casos.js y actualizar_word.js.
const fs = require('fs');
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');

const hijos = (nodo, nombre) => {
  const out = [];
  for (let c = nodo.firstChild; c; c = c.nextSibling) if (c.nodeName === nombre) out.push(c);
  return out;
};

const texto = (nodo) => {
  // Une los w:t de cada párrafo y separa párrafos con salto de línea
  return hijos(nodo, 'w:p').map((p) => {
    const ts = p.getElementsByTagName('w:t');
    let s = '';
    for (let i = 0; i < ts.length; i++) s += ts[i].textContent;
    return s;
  }).join('\n');
};

const abrir = async (ruta) => {
  const zip = await JSZip.loadAsync(fs.readFileSync(ruta));
  const xml = await zip.file('word/document.xml').async('string');
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const body = doc.getElementsByTagName('w:body')[0];
  const tablas = hijos(body, 'w:tbl').map((tbl) => ({
    nodo: tbl,
    filas: hijos(tbl, 'w:tr').map((tr) => hijos(tr, 'w:tc')),
  }));
  return { zip, doc, tablas };
};

const serializar = (doc) => new XMLSerializer().serializeToString(doc);

module.exports = { abrir, hijos, texto, serializar };
