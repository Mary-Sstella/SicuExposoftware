// Genera Pruebas_integracion_2.4.3.docx (raíz del proyecto) a partir del reporte mochawesome,
// las observaciones registradas por las pruebas y las capturas de cypress/screenshots.
// Uso (desde Frontend/): node cypress/scripts/generar-word.mjs
import fs from 'fs'
import path from 'path'
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, WidthType, ShadingType,
  AlignmentType, HeadingLevel, BorderStyle, VerticalAlign, PageBreak,
} from 'docx'
import { CASOS } from './casos.mjs'
import { ANALISIS } from './analisis.mjs'

const SALIDA = path.resolve('../Pruebas_integracion_2.4.3.docx')
const reporte = JSON.parse(fs.readFileSync('cypress/reports/integracion.json', 'utf8'))
const obs = JSON.parse(fs.readFileSync('cypress/reports/observaciones.json', 'utf8'))
const consola = fs.readFileSync('cypress/reports/consola.txt', 'utf8')
const version = (consola.match(/Cypress:\s+([\d.]+)/) || [])[1] || '16.2.0'
const navegador = (consola.match(/Browser:\s+(.+?)\s{2,}/) || [])[1] || 'Chrome'

// --- Resultados por ID ---
const pruebas = {}
const recorrer = (suite, archivo) => {
  for (const t of suite.tests || []) {
    const id = (t.title.match(/^(C[IH]-\d{2})/) || [])[1]
    if (id) pruebas[id] = { ...t, archivo }
  }
  for (const s of suite.suites || []) recorrer(s, archivo)
}
for (const r of reporte.results) recorrer(r, r.file)

const capturas = {}
const buscar = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
  const p = path.join(dir, e.name)
  if (e.isDirectory()) return buscar(p)
  const id = (e.name.match(/(C[IH]-\d{2})/) || [])[1]
  if (id) (capturas[id] ||= []).push(p)
})
buscar('cypress/screenshots')

const captura = (id, fallo) => {
  const lista = capturas[id] || []
  return (fallo && lista.find((p) => p.includes('(failed)'))) || lista.find((p) => p.includes(`${id}-resultado`)) || lista[lista.length - 1]
}

// --- Formato ---
const FUENTE = 'Times New Roman'
const t = (text, o = {}) => new TextRun({ text, font: FUENTE, size: o.size ?? 20, bold: o.bold, italics: o.italics, color: o.color })
const p = (hijos, o = {}) => new Paragraph({ children: [].concat(hijos), alignment: o.align, spacing: { after: o.after ?? 60 } })
const texto = (s, o = {}) => p(t(s, { size: o.size ?? 24, bold: o.bold, italics: o.italics }), { after: o.after ?? 120, align: o.align ?? AlignmentType.JUSTIFIED })
const borde = { style: BorderStyle.SINGLE, size: 6, color: '000000' }
const bordes = { top: borde, bottom: borde, left: borde, right: borde }
const GRIS = 'D9D9D9'
const celda = (contenido, o = {}) => new TableCell({
  children: [].concat(contenido).map((c) => (typeof c === 'string' ? p(t(c, { bold: o.bold })) : c)),
  columnSpan: o.span, width: o.width ? { size: o.width, type: WidthType.DXA } : undefined, borders: bordes,
  shading: o.gris ? { type: ShadingType.CLEAR, color: 'auto', fill: GRIS } : undefined,
  verticalAlign: VerticalAlign.CENTER, margins: { top: 60, bottom: 60, left: 80, right: 80 },
})
const ANCHOS = [2200, 5200, 2560]
const tabla = (filas, anchos = ANCHOS) => new Table({ rows: filas, width: { size: anchos.reduce((a, b) => a + b), type: WidthType.DXA }, columnWidths: anchos })

const imagen = (ruta) => {
  if (!ruta) return p(t('(sin captura)', { italics: true }))
  const buf = fs.readFileSync(ruta)
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20)
  const ancho = 320, alto = Math.min(Math.round(ancho * h / w), 420)
  return new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: buf, transformation: { width: Math.round(alto * w / h), height: alto } })] })
}

// mochawesome guarda el código ya transpilado por webpack: se devuelven los nombres originales de los imports
const limpiar = (s) => s.replace(/\(0, _\w+\.(\w+)\)/g, '$1').replace(/_datos\.(\w+)/g, '$1')
const codigo = (titulo, cuerpo) => {
  cuerpo = limpiar(cuerpo)
  const lineas = [`it('${titulo}', () => {`, ...cuerpo.split('\n').map((l) => `  ${l}`), '})']
  return lineas.map((l) => new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 16 })] }))
}

// Resumen legible de lo que la prueba anotó (status, mensajes, estado en BD)
const ETIQUETAS = {
  status: 'Status HTTP', statusDocx: 'Status (docx)', statusHoy: 'Status (hoy)', statusAyer: 'Status (ayer)', statusApi: 'Status API', statusDias: 'Status edición de días',
  mensaje: 'Mensaje mostrado', mensajeDocx: 'Mensaje (docx)', mensaje7mb: 'Mensaje (7 MB)', mensajeHoy: 'Mensaje (hoy)', mensajeInterfaz: 'Mensaje en la interfaz',
  mensajeError: 'Mensaje de error en la interfaz', mensajeOk: 'Mensaje de éxito en la interfaz', mensajeAlEnviar: 'Mensaje al enviar', mensajeObligatorio: 'Texto «obligatorio» en la interfaz',
  respuesta: 'Respuesta API', respuestaDocx: 'Respuesta API (docx)', respuestaHoy: 'Respuesta API (hoy)', respuestaAyer: 'Respuesta API (ayer)', respuestaApi: 'Respuesta API directa',
  respuestaLector: 'Respuesta al lector', bd: 'Estado en BD', archivos: 'Archivos recibidos por el almacenamiento', rango1: 'Rango 1', rango2: 'Rango 2',
  juevesHabilitado: 'Jueves habilitado en BD', valorFechaTrasElegir: 'Valor del selector de fecha tras elegir', rangoInterfaz: 'Rango en la interfaz', peticionesReservar: 'Peticiones a reservar desde la interfaz',
}
const valor = (v) => {
  if (v === null || v === undefined || v === '') return '(ninguno)'
  if (Array.isArray(v) && v.every((x) => x && x.ruta)) return v.length ? v.map((x) => `${x.ruta.split('/')[0]} (${x.bytes} bytes, ${x.contentType})`).join('; ') : '0 archivos'
  if (typeof v === 'object') return JSON.stringify(v).replace(/"/g, '').slice(0, 260)
  return String(v)
}
const observado = (id) => Object.entries(obs[id] || {}).map(([k, v]) => `${ETIQUETAS[k] || k}: ${valor(v)}`)

const primeraLinea = (err) => (err?.message || '').split('\n').find((l) => l.trim()) || ''

// --- Documento ---
const casos = CASOS.map((c) => {
  const prueba = pruebas[c.id]
  const ok = prueba?.state === 'passed'
  const a = ANALISIS[c.id] && ANALISIS[c.id].ok === ok ? ANALISIS[c.id] : {}
  return { ...c, prueba, ok, a }
})

const hijos = []
hijos.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { after: 200 }, children: [new TextRun({ text: '2.4.3. Ejecución y evaluación de las pruebas', font: FUENTE, size: 28, bold: true })] }))
const fecha = new Date(reporte.stats.start).toLocaleString('es-CO', { timeZone: 'America/Bogota' })
hijos.push(texto(`Las pruebas de integración de los puntos 2.4.1 (incremental, estrategia Bottom-Up) y 2.4.2 (basadas en hilos) se automatizaron con Cypress ${version} y se ejecutaron el ${fecha} en Windows 11 con el navegador ${navegador}. El frontend (React + Vite) se sirvió en http://localhost:5173 y el backend (Node.js + Express + Prisma) en http://localhost:3999/sicu, conectado a una base de datos PostgreSQL 16 de pruebas en Docker (sicu_cypress), nunca a la base real. Antes de cada caso, una tarea cy.task deja la base en el estado inicial que el caso pide (estudiante con pago aprobado, reserva PENDIENTE para hoy, rango con N ocupados, día deshabilitado, inscripción PENDIENTE, etc.), y después de cada acción en la interfaz se verifica el estado en la base de datos o en la API.`))
hijos.push(texto('Como el documento debía entregarse con ejecución del día de hoy (sábado), el reloj del backend y del navegador se fijó en el miércoles 28/10/2026 a las 10:00 (hoy = 28/10, mañana = jueves 29/10). Esto se hizo con un script de arranque del backend que desplaza la fecha del sistema sin modificar la lógica de negocio, y con el mismo desplazamiento en el navegador. Los archivos que el sistema sube a Supabase Storage se recibieron en un almacenamiento simulado local.'))
hijos.push(texto('Simulación de hardware: el escaneo del QR se hizo con una cámara falsa de Chrome que reproduce un video con el código QR, de modo que el escáner real de la pantalla de Asistencia lo decodifica y llama al backend. El lector de huella se simuló enviando POST /biometria/validar con el finger_id, que es lo mismo que envía el lector ESP32; el resultado llega a la pantalla por WebSocket. La ejecución completa se lanzó con node cypress/scripts/ejecutar-integracion.mjs, que corre npx cypress run --browser chrome por cada archivo de cypress/e2e/integracion/ en orden y genera el reporte con mochawesome.'))
hijos.push(texto('Criterio de evaluación: un caso es Exitoso cuando el comportamiento coincide con la salida esperada, tanto en la interfaz como en la base de datos. Cuando el sistema rechaza correctamente pero con un texto distinto al del diseño (por ejemplo «entrega no autorizada»), el caso se evalúa por el comportamiento y el mensaje real queda en las Observaciones. Las aserciones no se modificaron para que las pruebas pasaran.'))

for (const c of casos) {
  const err = primeraLinea(c.prueba?.err)
  const resultado = [p(t(c.ok ? 'Exitoso' : 'Fallido', { bold: true, color: c.ok ? '1E7B34' : 'B00020' }))]
  resultado.push(p(t(c.a.obtenido || (c.ok ? c.esperado : `No se obtuvo lo esperado: ${err}`))))
  const obsTexto = [
    ...(c.nota ? [`Simulación / aproximación: ${c.nota}`] : []),
    ...observado(c.id),
    ...(!c.ok ? [`Aserción que falló: ${err}`] : []),
    ...(c.a.observacion ? [c.a.observacion] : []),
  ]
  hijos.push(new Paragraph({ spacing: { before: 240, after: 80 }, children: [t(`${c.id} – ${c.nombre}`, { size: 24, bold: true })] }))
  hijos.push(tabla([
    new TableRow({ children: [celda('Prueba', { gris: true, bold: true, width: ANCHOS[0] }), celda(`${c.id} – ${c.nombre}`, { span: 2, gris: true, bold: true, width: ANCHOS[1] + ANCHOS[2] })] }),
    new TableRow({ children: [celda('Caso de prueba', { gris: true, bold: true, width: ANCHOS[0] }), celda('Imagen de la prueba', { gris: true, bold: true, width: ANCHOS[1] }), celda('Resultado', { gris: true, bold: true, width: ANCHOS[2] })] }),
    new TableRow({ children: [
      celda([p(t(c.integracion, { bold: true })), p(t(c.efectuado)), p(t(`Salida esperada: ${c.esperado}`, { italics: true })), p(t(`Archivo: cypress/e2e/integracion/${c.archivo}`, { size: 16 }))], { width: ANCHOS[0] }),
      celda(imagen(captura(c.id, !c.ok)), { width: ANCHOS[1] }),
      celda(resultado, { width: ANCHOS[2] }),
    ] }),
    new TableRow({ children: [celda('Observaciones Técnicas/funcionales', { gris: true, bold: true, width: ANCHOS[0] }), celda(obsTexto.map((s) => p(t(s))), { span: 2, width: ANCHOS[1] + ANCHOS[2] })] }),
    new TableRow({ children: [celda('Concepto Final', { gris: true, bold: true, width: ANCHOS[0] }), celda(c.a.concepto || (c.ok
      ? `Cumple. La integración funciona según el diseño: ${c.esperado}`
      : 'No cumple. El sistema no se comportó como indica la salida esperada; ver observaciones.'), { span: 2, width: ANCHOS[1] + ANCHOS[2] })] }),
  ]))
  hijos.push(p(t(`Código Cypress del caso (cypress/e2e/integracion/${c.archivo}):`, { size: 18, italics: true }), { after: 20 }))
  hijos.push(...codigo(c.prueba?.title || c.id, c.prueba?.code || '(no ejecutado)'))
}

// --- Tabla resumen ---
hijos.push(new Paragraph({ children: [new PageBreak()] }))
hijos.push(new Paragraph({ spacing: { after: 120 }, children: [t('Resumen de resultados (columnas «¿OK?» y «Observaciones» de 2.4.1 y 2.4.2)', { size: 24, bold: true })] }))
const AR = [1400, 1100, 7460]
hijos.push(tabla([
  new TableRow({ children: [celda('ID del caso', { gris: true, bold: true, width: AR[0] }), celda('¿OK?', { gris: true, bold: true, width: AR[1] }), celda('Observaciones', { gris: true, bold: true, width: AR[2] })] }),
  ...casos.map((c) => new TableRow({ children: [celda(c.id, { width: AR[0] }), celda(c.ok ? 'Sí' : 'No', { width: AR[1] }),
    celda(c.a.resumen || (c.ok ? 'Comportamiento esperado verificado en interfaz y BD.' : primeraLinea(c.prueba?.err).slice(0, 160)), { width: AR[2] })] })),
], AR))

// --- Evaluación general ---
const total = casos.length, pasaron = casos.filter((c) => c.ok).length, fallaron = total - pasaron
hijos.push(new Paragraph({ spacing: { before: 240, after: 120 }, children: [t('Evaluación general', { size: 24, bold: true })] }))
hijos.push(texto(`Se ejecutaron ${total} casos de prueba de integración (17 incrementales y 16 basados en hilos): ${pasaron} pasaron y ${fallaron} fallaron, para un porcentaje de éxito de ${(pasaron * 100 / total).toFixed(1)} %.`))
const modulos = [...new Set(casos.map((c) => c.modulo))]
hijos.push(texto('Defectos encontrados por módulo:', { bold: true, after: 60 }))
for (const m of modulos) {
  const fallidos = casos.filter((c) => c.modulo === m && !c.ok)
  hijos.push(texto(`• ${m}: ${fallidos.length ? fallidos.map((c) => `${c.id} – ${c.a.defecto || c.nombre}`).join('; ') : 'sin defectos en los casos ejecutados.'}`, { after: 60 }))
}
if (ANALISIS.conclusion) hijos.push(texto(`Conclusión: ${ANALISIS.conclusion}`))

// --- Captura del reporte ---
hijos.push(new Paragraph({ spacing: { before: 240, after: 120 }, children: [t('Reporte de ejecución de Cypress (mochawesome)', { size: 24, bold: true })] }))
const rep = 'cypress/screenshots/reporte-mochawesome.png'
if (fs.existsSync(rep)) {
  const buf = fs.readFileSync(rep)
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20)
  hijos.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: buf, transformation: { width: 600, height: Math.round(600 * h / w) } })] }))
}
hijos.push(texto(`Totales del reporte: ${reporte.stats.tests} pruebas, ${reporte.stats.passes} pasaron, ${reporte.stats.failures} fallaron (${reporte.stats.passPercent.toFixed(1)} %). Reporte HTML completo: Frontend/cypress/reports/html/reporte-integracion.html; capturas en Frontend/cypress/screenshots/ y videos en Frontend/cypress/videos/.`, { size: 20 }))

const doc = new Document({
  styles: { default: { document: { run: { font: FUENTE, size: 24 } } } },
  sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: hijos }],
})
fs.writeFileSync(SALIDA, await Packer.toBuffer(doc))
console.log(`Word: ${SALIDA} (${pasaron}/${total} exitosos)`)
