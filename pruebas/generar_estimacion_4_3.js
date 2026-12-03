// Genera Estimacion_4.3_Puntos_Historia.docx -> NODE_PATH=../Frontend/node_modules node generar_estimacion_4_3.js
const fs = require('fs')
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType, ShadingType } = require('docx')

const FONT = 'Times New Roman'
const B = { style: BorderStyle.SINGLE, size: 4, color: '000000' }
const runs = (t, size = 24) => t.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(s =>
  s.startsWith('**') ? new TextRun({ text: s.slice(2, -2), bold: true, size, font: FONT }) : new TextRun({ text: s, size, font: FONT }))
const cell = (t, w, head, center) => new TableCell({
  width: { size: w, type: WidthType.PERCENTAGE },
  borders: { top: B, bottom: B, left: B, right: B },
  shading: head ? { type: ShadingType.CLEAR, fill: 'D9D9D9' } : undefined,
  margins: { top: 40, bottom: 40, left: 80, right: 80 },
  children: String(t).split('|').map(l => new Paragraph({ alignment: head || center ? AlignmentType.CENTER : AlignmentType.LEFT, children: runs(l, 20).map(r => r) })),
})
// cols: porcentajes; centered: indices de columnas centradas
const table = (rows, widths, centered = []) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  rows: rows.map((r, i) => new TableRow({ tableHeader: i === 0, cantSplit: true, children: r.map((x, j) => {
    const head = i === 0
    return cell(head ? `**${x}**` : x, widths[j], head, centered.includes(j))
  }) })),
})
const h = t => new Paragraph({ keepNext: true, spacing: { before: 240, after: 60, line: 480 }, children: [new TextRun({ text: t, bold: true, size: 24, font: FONT })] })
const p = t => new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { line: 480, after: 0 }, children: runs(t) })
const f = t => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120, line: 360 }, children: [new TextRun({ text: t, bold: true, size: 24, font: FONT })] })
const gap = () => new Paragraph({ spacing: { after: 120 }, children: [] })
const bullet = t => new Paragraph({ alignment: AlignmentType.JUSTIFIED, numbering: undefined, indent: { left: 720, hanging: 360 }, spacing: { line: 480, after: 0 }, children: runs('•  ' + t) })

// ---- datos de la compañera (no se modifican): 20 procesos con su CFP, 3 personas, 8 h/día, 20 días/mes
const FIB = [1, 2, 3, 5, 8, 13]
const nearest = c => FIB.reduce((best, v) => (Math.abs(v - c) < Math.abs(best - c) || (Math.abs(v - c) === Math.abs(best - c) && v < best) ? v : best))
const HU = [
  ['HU1', 'Como estudiante quiero consultar las fechas de mis turnos y los almuerzos que me quedan para planear mi asistencia.', 'RF1', 4],
  ['HU2', 'Como usuario quiero ver el menú del comedor para saber qué se sirve.', 'RF2', 4],
  ['HU3', 'Como estudiante quiero enviar mi solicitud de inscripción con los PDF requeridos para acceder al comedor.', 'RF3', 4],
  ['HU4', 'Como administrador quiero aprobar o rechazar una inscripción para habilitar al estudiante, su usuario y su reserva.', 'RF3', 13],
  ['HU5', 'Como administrador quiero consultar las solicitudes de inscripción para revisarlas.', 'RF3', 3],
  ['HU6', 'Como personal del comedor quiero registrar la entrega del almuerzo para llevar el control diario.', 'RF4', 5],
  ['HU7', 'Como estudiante quiero asignarme un turno en un rango horario para evitar aglomeraciones.', 'RF5', 8],
  ['HU8', 'Como administrador quiero actualizar horarios y capacidad de los rangos para ajustar la operación.', 'RF5', 3],
  ['HU9', 'Como administrador quiero consultar los turnos y horarios de una fecha para supervisar la atención.', 'RF5', 5],
  ['HU10', 'Como administrador quiero generar reportes de consumo, pagos e inscritos para tomar decisiones.', 'RF6', 7],
  ['HU11', 'Como estudiante quiero recibir un recordatorio de mi turno para no perder el almuerzo.', 'RF7', 7],
  ['HU12', 'Como estudiante quiero enviar una crítica o comentario para opinar sobre el servicio.', 'RF8', 4],
  ['HU13', 'Como administrador quiero consultar los comentarios de los estudiantes para mejorar el servicio.', 'RF8', 4],
  ['HU14', 'Como estudiante quiero registrar un pago subiendo el comprobante para cubrir mis almuerzos.', 'RF9', 7],
  ['HU15', 'Como administrador quiero confirmar o rechazar un pago para validar los comprobantes y avisar al estudiante.', 'RF9', 9],
  ['HU16', 'Como administrador quiero consultar los pagos con filtro por estado para hacer seguimiento.', 'RF9', 4],
  ['HU17', 'Como estudiante quiero ver cuántos almuerzos me quedan según lo que pagué.', 'RF10', 4],
  ['HU18', 'Como administrador quiero crear o editar el menú para mantenerlo actualizado.', 'RF11', 5],
  ['HU19', 'Como administrador quiero eliminar el menú publicado para retirarlo cuando sea necesario.', 'RF11', 5],
  ['HU20', 'Como personal del comedor quiero validar la identidad del estudiante con huella o QR para entregar el almuerzo al titular.', 'RF12', 6],
].map(([id, txt, rf, cfp]) => ({ id, txt, rf, cfp, ph: nearest(cfp) }))

const TOTAL_PH = HU.reduce((s, x) => s + x.ph, 0)
const TOTAL_CFP = HU.reduce((s, x) => s + x.cfp, 0)
const PERSONAS = 3, HORAS_DIA = 8, DIAS_SPRINT = 10, DIAS_MES = 20
const VELOCIDAD = 21                                  // supuesto: 7 PH por persona por sprint
const SPRINTS = Math.ceil(TOTAL_PH / VELOCIDAD)
const H_SPRINT = PERSONAS * HORAS_DIA * DIAS_SPRINT   // 240
const ESFUERZO = SPRINTS * H_SPRINT
const DIAS = SPRINTS * DIAS_SPRINT
const MESES = DIAS / DIAS_MES
const PM = ESFUERZO / (HORAS_DIA * DIAS_MES)
const TARIFA = 25000                                  // supuesto: COP por hora-persona
const COSTO = ESFUERZO * TARIFA
const COSMIC_H = 111 * 12                             // 1.332 h (compañera)
const fmt = n => n.toLocaleString('es-CO', { maximumFractionDigits: 1 })
const cop = n => '$' + n.toLocaleString('es-CO') + ' COP'
if (TOTAL_CFP !== 111) throw new Error('Los CFP no suman 111: ' + TOTAL_CFP)
if (TOTAL_PH !== 105) console.warn('Aviso: total PH =', TOTAL_PH)

const byRF = {}
HU.forEach(x => { byRF[x.rf] = (byRF[x.rf] || 0) + x.ph })

const c = []
c.push(h('4.3. Estimación por puntos de historia (PH)'))
c.push(p('Los puntos de historia (story points) son una unidad relativa con la que los equipos ágiles estiman el tamaño de una historia de usuario. No miden horas, sino el esfuerzo, la complejidad y la incertidumbre de una historia comparada con las demás (Cohn, 2005). Se asignan con una escala de Fibonacci (1, 2, 3, 5, 8, 13), porque a medida que una historia crece también crece la imprecisión de la estimación. Con la suma de los puntos y la velocidad del equipo (puntos que termina por sprint) se calcula el número de sprints, y de ahí el tiempo, el esfuerzo y el costo (Schwaber y Sutherland, 2020).'))
c.push(p(`Para que esta estimación sea comparable con las secciones 4.1 y 4.2 se usaron los mismos datos de la compañera, sin modificarlos: los 12 requerimientos funcionales, los 20 procesos funcionales de la sección 4.2.3 con sus ${TOTAL_CFP} CFP, un equipo de ${PERSONAS} personas, jornadas de ${HORAS_DIA} horas y ${DIAS_MES} días hábiles por mes.`))

c.push(h('4.3.1. Escala y criterio de estimación'))
c.push(p('Cada proceso funcional se convirtió en una historia de usuario. Como el equipo no tiene historial de sprints, el tamaño relativo de cada historia se tomó de su tamaño funcional ya medido en COSMIC, con este criterio: la historia recibe el número de Fibonacci más cercano a su CFP (si hay empate, el menor).'))
c.push(table([
  ['Puntos de historia', 'Significado', 'Procesos COSMIC (CFP)'],
  ['3', 'Historia pequeña: consulta o registro simple', '3 y 4 CFP'],
  ['5', 'Historia mediana: varias lecturas y una escritura', '5 y 6 CFP'],
  ['8', 'Historia grande: varias tablas, escrituras y envíos externos', '7, 8 y 9 CFP'],
  ['13', 'Historia muy grande: conviene dividirla en el backlog', '13 CFP'],
], [22, 48, 30], [0, 2]))
c.push(gap())

c.push(h('4.3.2. Historias de usuario y puntos asignados'))
c.push(table([
  ['ID', 'Historia de usuario', 'Req.', 'CFP', 'PH'],
  ...HU.map(x => [x.id, x.txt, x.rf, String(x.cfp), String(x.ph)]),
  ['**Total**', '', '', `**${TOTAL_CFP}**`, `**${TOTAL_PH}**`],
], [8, 62, 10, 10, 10], [0, 2, 3, 4]))
c.push(gap())
c.push(p(`El backlog suma **${TOTAL_PH} puntos de historia**. Por requerimiento, los que más aportan son RF3 (inscripción) y RF9 (pagos) con ${byRF.RF3} PH cada uno, y RF5 (turnos) con ${byRF.RF5} PH. Esto coincide con la conclusión de la sección 4.2.6: inscripción, turnos y pagos son los módulos de mayor tamaño de SICU.`))
c.push(table([
  ['Req.', ...Object.keys(byRF)],
  ['PH', ...Object.values(byRF).map(String)],
], [8, ...Object.keys(byRF).map(() => 92 / Object.keys(byRF).length)], Array.from({ length: 13 }, (_, i) => i)))
c.push(gap())

c.push(h('4.3.3. Velocidad, sprints y tiempo'))
c.push(p(`El equipo no tiene datos históricos propios de velocidad, así que se adoptó un supuesto razonable: **${VELOCIDAD} PH por sprint**, es decir, 7 PH por persona. Los sprints son de 2 semanas (${DIAS_SPRINT} días hábiles). Al terminar el primer sprint real, este valor debe reemplazarse por la velocidad medida.`))
c.push(f(`Sprints = PH totales / velocidad = ${TOTAL_PH} / ${VELOCIDAD} = ${SPRINTS} sprints`))
c.push(f(`Tiempo = ${SPRINTS} sprints × ${DIAS_SPRINT} días = ${DIAS} días hábiles ≈ ${fmt(MESES)} meses`))

c.push(h('4.3.4. Esfuerzo y número de personas'))
c.push(p(`En cada sprint trabajan las ${PERSONAS} personas del equipo, ${HORAS_DIA} horas diarias durante ${DIAS_SPRINT} días, lo que da ${H_SPRINT} horas-persona por sprint. Para llevarlo a persona-mes se usan ${HORAS_DIA * DIAS_MES} horas por mes (${HORAS_DIA} h × ${DIAS_MES} días).`))
c.push(f(`Esfuerzo = ${SPRINTS} × ${H_SPRINT} = ${fmt(ESFUERZO)} horas-persona = ${fmt(PM)} persona-mes`))
c.push(p(`Esto equivale a ${fmt(ESFUERZO / TOTAL_PH)} horas por punto de historia. El número de personas es ${PERSONAS}, el mismo equipo de las secciones anteriores.`))

c.push(h('4.3.5. Costo'))
c.push(p(`Se asumió un costo de **${cop(TARIFA)} por hora-persona** (desarrollador de nivel junior, supuesto del equipo porque no hay una tarifa definida). El costo es el esfuerzo por esa tarifa y cambia en proporción directa si el equipo usa otro valor.`))
c.push(f(`Costo = ${fmt(ESFUERZO)} h × ${cop(TARIFA)} = ${cop(COSTO)}`))

c.push(h('4.3.6. Resumen de la estimación por puntos de historia'))
c.push(table([
  ['Concepto', 'Cálculo', 'Resultado'],
  ['Tamaño', `Suma de PH de ${HU.length} historias`, `${TOTAL_PH} PH`],
  ['Velocidad', 'Supuesto (7 PH por persona)', `${VELOCIDAD} PH/sprint`],
  ['Sprints', `${TOTAL_PH} / ${VELOCIDAD}`, `${SPRINTS} sprints de 2 semanas`],
  ['Tiempo', `${SPRINTS} × ${DIAS_SPRINT} días`, `${DIAS} días ≈ ${fmt(MESES)} meses`],
  ['Personas', 'Integrantes del equipo', `${PERSONAS}`],
  ['Esfuerzo', `${SPRINTS} × ${PERSONAS} × ${HORAS_DIA} × ${DIAS_SPRINT}`, `${fmt(ESFUERZO)} h-persona (${fmt(PM)} pm)`],
  ['Costo', `${fmt(ESFUERZO)} × ${cop(TARIFA)}`, cop(COSTO)],
], [22, 43, 35], [1, 2]))
c.push(gap())

c.push(h('4.3.7. Comparación con COSMIC y limitaciones'))
const dif = ((COSMIC_H - ESFUERZO) / COSMIC_H) * 100
c.push(p(`Con COSMIC la compañera obtuvo ${fmt(COSMIC_H)} horas-persona y 55,5 días (≈ 2,8 meses) con las mismas 3 personas. Los puntos de historia dan ${fmt(ESFUERZO)} horas-persona y ${DIAS} días (≈ ${fmt(MESES)} meses), un ${fmt(dif)} % menos. Los resultados son cercanos porque la unidad cambia pero el trabajo es el mismo, y la diferencia viene de la velocidad supuesta (11,4 h por punto frente a 12 h por CFP).`))
c.push(p('Limitaciones: (a) la velocidad y la tarifa son supuestos, no datos medidos del equipo; (b) los puntos se derivaron del tamaño COSMIC, así que no son una estimación independiente como la que daría una sesión de planning poker del equipo; (c) el tiempo supone a las tres personas trabajando en paralelo y a tiempo completo, igual que en 4.2.5, por lo que el calendario real sería mayor. Se recomienda recalibrar la velocidad al cerrar el primer sprint.'))

c.push(h('Referencias'))
const ref = t => new Paragraph({ indent: { left: 720, hanging: 720 }, spacing: { line: 480, after: 0 }, children: runs(t) })
c.push(ref('Cohn, M. (2005). *Agile estimating and planning*. Prentice Hall.'.replace(/\*/g, '')))
c.push(ref('Schwaber, K., y Sutherland, J. (2020). *La guía de Scrum*. Scrum.org. https://scrumguides.org'.replace(/\*/g, '')))

const doc = new Document({
  styles: { default: { document: { run: { font: FONT, size: 24 } } } },
  sections: [{ properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } }, children: c }],
})
Packer.toBuffer(doc).then(b => {
  const out = __dirname + '/Estimacion_4.3_Puntos_Historia.docx'
  fs.writeFileSync(out, b)
  console.log('OK', out, { TOTAL_PH, SPRINTS, ESFUERZO, DIAS, MESES, PM, COSTO, dif: dif.toFixed(1), byRF })
})
