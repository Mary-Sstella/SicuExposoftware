// Genera los archivos de prueba en fixtures/ (PDF válidos de tamaño exacto y .docx reales).
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const JSZip = require('jszip');

const DIR = path.join(__dirname, 'fixtures');
fs.mkdirSync(DIR, { recursive: true });

// PDF de 1 página con un stream de relleno no referenciado; el xref se calcula con offsets reales
const construirPdf = (titulo, relleno) => {
  const contenido = `BT /F1 18 Tf 72 720 Td (${titulo}) Tj ET`;
  const objetos = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${relleno} >>\nstream\n${'0'.repeat(relleno)}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objetos.map((obj, i) => {
    const off = pdf.length;
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    return off;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
};

const pdfExacto = (titulo, bytes) => {
  let relleno = 0;
  for (let i = 0; i < 10; i++) {
    const tam = construirPdf(titulo, relleno).length;
    if (tam === bytes) return construirPdf(titulo, relleno);
    relleno += bytes - tam;
  }
  throw new Error(`No se pudo ajustar ${titulo} a ${bytes} bytes`);
};

const docx = async (titulo) => {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${titulo}</w:t></w:r></w:p></w:body></w:document>`);
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
};

(async () => {
  const MB = 1024 * 1024;
  const archivos = {
    'sisben.pdf': construirPdf('SISBEN - documento de prueba', 0),
    'cedula.pdf': construirPdf('Cedula - documento de prueba', 0),
    'sisben_6MB.pdf': pdfExacto('SISBEN 6 MB', 6 * MB),
    'cedula_6MB.pdf': pdfExacto('Cedula 6 MB', 6 * MB),
    'sisben.docx': await docx('SISBEN - documento de prueba (.docx)'),
    'cedula.docx': await docx('Cedula - documento de prueba (.docx)'),
  };
  for (const bytes of [5242879, 5242880, 5242881]) {
    archivos[`sisben_${bytes}.pdf`] = pdfExacto(`SISBEN ${bytes} bytes`, bytes);
    archivos[`cedula_${bytes}.pdf`] = pdfExacto(`Cedula ${bytes} bytes`, bytes);
  }
  for (const [nombre, buf] of Object.entries(archivos)) {
    fs.writeFileSync(path.join(DIR, nombre), buf);
    const m = nombre.match(/_(\d+)\.pdf$/);
    if (m) assert.strictEqual(fs.statSync(path.join(DIR, nombre)).size, Number(m[1]));
    if (nombre.includes('6MB')) assert.strictEqual(fs.statSync(path.join(DIR, nombre)).size, 6 * MB);
    console.log(nombre.padEnd(22), fs.statSync(path.join(DIR, nombre)).size, 'bytes');
  }
})();
