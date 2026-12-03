// Genera los archivos de cypress/fixtures con el tamaño exacto pedido por los casos.
// Uso: node cypress/scripts/generar-fixtures.mjs
import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import assert from 'assert'
import JSZip from 'jszip'

const DIR = path.resolve('cypress/fixtures')
const KB = 1024, MB = 1024 * KB
fs.mkdirSync(DIR, { recursive: true })

// PDF de una página con un stream de relleno; el xref usa offsets reales
const pdf = (titulo, relleno) => {
  const texto = `BT /F1 18 Tf 72 720 Td (${titulo}) Tj ET`
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${texto.length} >>\nstream\n${texto}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${relleno} >>\nstream\n${'0'.repeat(relleno)}\nendstream`,
  ]
  let s = '%PDF-1.4\n'
  const off = objs.map((o, i) => { const p = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return p })
  const xref = s.length
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  s += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(s, 'latin1')
}
const pdfExacto = (titulo, bytes) => {
  let r = 0
  for (let i = 0; i < 10; i++) {
    const b = pdf(titulo, r)
    if (b.length === bytes) return b
    r += bytes - b.length
  }
  throw new Error(`No se ajustó ${titulo}`)
}

// JPEG 1x1 válido + segmentos COM de relleno hasta el tamaño exacto
const JPEG_1X1 = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64')
const jpegExacto = (bytes) => {
  let falta = bytes - JPEG_1X1.length
  const segmentos = []
  while (falta > 0) {
    const datos = Math.min(65533, falta - 4)
    const seg = Buffer.alloc(4 + datos, 0x20)
    seg.writeUInt16BE(0xfffe, 0)
    seg.writeUInt16BE(datos + 2, 2)
    segmentos.push(seg)
    falta -= seg.length
  }
  return Buffer.concat([JPEG_1X1.subarray(0, 2), ...segmentos, JPEG_1X1.subarray(2)])
}

// PNG 1x1 válido con un chunk tEXt de relleno
const chunk = (tipo, datos) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(datos.length)
  const td = Buffer.concat([Buffer.from(tipo, 'latin1'), datos])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0)
  return Buffer.concat([len, td, crc])
}
const pngExacto = (bytes) => {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2
  const base = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.from([0, 120, 80, 200]))), chunk('IEND', Buffer.alloc(0))]
  const tam = base.reduce((a, b) => a + b.length, 0) + 12 + 'Comment\0'.length
  const texto = chunk('tEXt', Buffer.concat([Buffer.from('Comment\0'), Buffer.alloc(bytes - tam, 0x20)]))
  return Buffer.concat([base[0], base[1], texto, base[2], base[3]])
}

const docx = async (titulo) => {
  const z = new JSZip()
  z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${titulo}</w:t></w:r></w:p></w:body></w:document>`)
  return z.generateAsync({ type: 'nodebuffer' })
}

const zip = async () => {
  const z = new JSZip()
  z.file('evidencia.txt', 'Evidencia de prueba del ticket de soporte')
  return z.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}

const archivos = {
  'sisben.pdf': [pdfExacto('SISBEN - prueba', 1 * MB), 1 * MB],
  'cedula.pdf': [pdfExacto('Cedula - prueba', 800 * KB), 800 * KB],
  'cedula.jpg': [jpegExacto(500 * KB), 500 * KB],
  'sisben-6mb.pdf': [pdfExacto('SISBEN 6 MB', 6 * MB), 6 * MB],
  'archivo-7mb.pdf': [pdfExacto('Archivo 7 MB', 7 * MB), 7 * MB],
  'sisben.docx': [await docx('SISBEN en formato Word'), null],
  'captura.png': [pngExacto(2 * MB), 2 * MB],
  'evidencia.zip': [await zip(), null],
}
for (const [nombre, [buf, esperado]] of Object.entries(archivos)) {
  fs.writeFileSync(path.join(DIR, nombre), buf)
  if (esperado) assert.strictEqual(buf.length, esperado, nombre)
  console.log(nombre.padEnd(16), buf.length, 'bytes')
}
