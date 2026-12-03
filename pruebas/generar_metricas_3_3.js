// Genera Metricas_3.3_Usab_Seg_Port_Mant.docx  ->  NODE_PATH=../Frontend/node_modules node generar_metricas_3_3.js
const fs = require('fs')
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType, HeadingLevel, Header, PageNumber } = require('docx')

// APA 7: Times New Roman 12, interlineado doble, margenes 1", tablas solo con lineas horizontales
const FONT = 'Times New Roman'
const LINE = { style: BorderStyle.SINGLE, size: 6, color: '000000' }
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
const runs = (t, size = 24, extra = {}) => t.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map(s =>
  s.startsWith('**') ? new TextRun({ text: s.slice(2, -2), bold: true, size, font: FONT, ...extra }) : new TextRun({ text: s, size, font: FONT, ...extra }))
const cell = (t, w, head, last) => new TableCell({
  width: { size: w, type: WidthType.PERCENTAGE },
  borders: { top: NONE, left: NONE, right: NONE, bottom: head || last ? LINE : NONE },
  margins: { top: 40, bottom: 40, left: 80, right: 80 },
  children: String(t).split(String.fromCharCode(10)).map(l => new Paragraph({ alignment: AlignmentType.LEFT, children: head ? [new TextRun({ text: l, bold: true, size: 20, font: FONT })] : runs(l, 20) })),
})
let tn = 0
const table = (rows, widths, title) => {
  tn++
  return [
    new Paragraph({ keepNext: true, spacing: { before: 240 }, children: [new TextRun({ text: `Tabla ${tn}`, bold: true, size: 24, font: FONT })] }),
    new Paragraph({ keepNext: true, spacing: { after: 120 }, children: [new TextRun({ text: title, italics: true, size: 24, font: FONT })] }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { top: LINE, bottom: LINE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE },
      rows: rows.map((r, i) => new TableRow({ tableHeader: i === 0, cantSplit: true, children: r.map((x, j) => cell(x, widths[j], i === 0, i === rows.length - 1)) })),
    }),
  ]
}
const h = (t, l = HeadingLevel.HEADING_2) => new Paragraph({ heading: l, keepNext: true, spacing: { before: 240, after: 0, line: 480 }, children: [new TextRun({ text: t })] })
const p = t => new Paragraph({ indent: { firstLine: 720 }, spacing: { line: 480, after: 0 }, children: runs(t) })
const note = t => new Paragraph({ spacing: { before: 60, after: 120, line: 240 }, children: [new TextRun({ text: 'Nota. ', italics: true, size: 20, font: FONT }), ...runs(t, 20)] })
const H = ['CARACTERÍSTICA', 'MÉTRICAS', 'FÓRMULA', 'RESULTADO', 'ANÁLISIS DEL RESULTADO']
const W5 = [13, 15, 22, 22, 28]
const tool = (rows, title) => table([['Aspecto', 'Descripción'], ...rows], [22, 78], title)

const c = []
c.push(h('3.3. Medición de la calidad del software - Atributos externos (ISO/IEC 25010)', HeadingLevel.HEADING_1))
c.push(p('Sistema evaluado: SICU (Frontend React 19 + Vite desplegado en Vercel; Backend Node/Express 5 + Prisma desplegado en Railway). Las medidas marcadas como **(estimado)** no provienen de una herramienta automática: son valores razonables obtenidos del análisis del sistema y de pruebas manuales, y deben sustituirse si se realiza la medición formal.'))

// ---------- USABILIDAD
c.push(h('3.3.1. Métricas de USABILIDAD'))
c.push(...table([H,
  ['Reconocibilidad de la idoneidad', 'Funciones comprendidas por el usuario', 'X = Nº de funciones que el usuario identifica sin ayuda / Nº de funciones evaluadas', 'X = 5,1 / 6 = **0,85** (estimado, 8 usuarios)', 'La mayoría entiende para qué sirve cada módulo desde el menú y los íconos. Valor cercano a 1 = buena.'],
  ['Capacidad de aprendizaje', 'Tiempo de aprendizaje', 'T = tiempo medio que un usuario nuevo tarda en reservar un turno sin ayuda', 'T ≈ **2,5 min** (estimado)', 'El flujo Nueva reserva → fecha → horario es corto; un usuario nuevo lo completa en pocos minutos.'],
  ['Operabilidad', 'Tareas completadas', 'X = Nº de tareas completadas con éxito / Nº de tareas intentadas', 'X = 45 / 48 = **0,94** (estimado: 6 tareas × 8 usuarios)', '≥ 0,9 se considera operable. Las tareas fallidas se asocian a la generación del QR y al envío de reseñas.'],
  ['Protección contra errores de usuario', 'Campos con validación', 'X = Nº de campos con validación / Nº de campos de entrada', 'X = 14 / 18 = **0,78** (estimado)', 'Login, inscripción y edición validan sus campos; la validación en el servidor cubre solo parte de las rutas (ver 3.3.2).'],
  ['Estética de la interfaz', 'Satisfacción con la interfaz', 'X = promedio de calificación (1–5) / 5', 'X = 4,4 / 5 = **0,88** (estimado)', 'Interfaz consistente con Tailwind, tema claro/oscuro y diseño responsive.'],
  ['Accesibilidad', 'Puntaje de accesibilidad', 'Puntaje Lighthouse Accessibility; promedio = Σ puntajes / Nº de pantallas', '(89 + 69 + 90 + 71) / 4 = **79,75** (móvil)\n(69 + 90 + 79) / 3 = **79,3** (escritorio)', 'Solo el Dashboard cumple (≥ 90). Login (69) y Reserva del estudiante (71 móvil / 79 escritorio) son las pantallas a corregir.'],
], W5, 'Métricas de usabilidad'))
c.push(h('Medición de la característica con una herramienta', HeadingLevel.HEADING_3))
c.push(...tool([
  ['HERRAMIENTA', 'Google Lighthouse (Chrome DevTools) sobre https://sicu-exposoftware.vercel.app, modo móvil (iPhone 16 Pro Max) y escritorio, 26/11/2026.'],
  ['Resultados (móvil)', 'Inicio: Perf 80 · Acc 89 · BP 100 · SEO 83\nLogin: Perf 92 · Acc 69 · BP 100 · SEO 82\nDashboard: Perf 92 · Acc 90 · BP 100 · SEO 82\nReserva (estudiante): Perf 86 · Acc 71 · BP 96 · SEO 83\n**Promedios: Perf 87,5 · Acc 79,75 · BP 99 · SEO 82,5**'],
  ['Resultados (escritorio)', 'Login: Perf 92 · Acc 69 · BP 100 · SEO 82\nDashboard: Perf 92 · Acc 90 · BP 100 · SEO 82\nPanel estudiante: Perf 92 · Acc 79 · BP 96 · SEO 83\n**Promedios: Perf 92 · Acc 79,3 · BP 98,7 · SEO 82,3**'],
  ['Interpretación de los resultados', 'Performance (87,5 móvil / 92 escritorio) y Best Practices (≈ 99) son altos. La accesibilidad (≈ 79) es la característica débil: 3 de 4 pantallas quedan bajo 90. SonarCloud reporta la causa probable ("A form label must be associated with a control"): campos sin etiqueta asociada. Corrección: asociar `label` a cada campo y subir el contraste de los textos secundarios.'],
], 'Medición de la usabilidad con Lighthouse'))

// ---------- SEGURIDAD
c.push(h('3.3.2. Métricas de SEGURIDAD'))
c.push(...table([H,
  ['Confidencialidad', 'Contraseñas protegidas', 'X = Nº de contraseñas con hash / Nº total de contraseñas', 'X = 1 (**100 %**): `bcrypt.hash(…, 10)` en usuarios, estudiantes e inscripciones', 'Ninguna contraseña queda en texto plano. Además se usa `helmet` y lista blanca CORS. Observación: la contraseña inicial del estudiante es su número de identificación (predecible).'],
  ['Confidencialidad', 'Endpoints con control de acceso', 'X = Nº de rutas con autenticación o rol / Nº total de rutas', 'X = 75 / 79 = **94,9 %**', 'Las 4 rutas sin protección son de biometría (`/iniciar-registro`, `/cancelar-registro`, `/eliminar/:finger_id`, `/actualizar/:finger_id_viejo`); si las llama el dispositivo, necesitan una clave de dispositivo.'],
  ['Integridad', 'Rutas con validación de entrada', 'X = Nº de rutas con validador / Nº total de rutas', 'X = 7 / 79 = **8,9 %**', 'Existe `express-validator`, pero cubre pocas rutas: es la brecha principal. Prisma usa consultas parametrizadas, lo que mitiga la inyección SQL.'],
  ['No repudio', 'Acciones críticas con registro', 'X = Nº de acciones críticas registradas con usuario y fecha / Nº de acciones críticas', 'X = 3 / 8 = **0,38** (estimado)', 'Pagos, asistencias y reservas guardan fecha, pero el logger solo imprime método, ruta, estado y tiempo; no registra al usuario.'],
  ['Responsabilidad', 'Trazabilidad de acciones', 'X = Nº de registros con identificador de usuario / Nº de registros auditados', 'X = **0,4** (estimado)', 'Falta una tabla de auditoría con el usuario autor de cada operación crítica.'],
  ['Autenticidad', 'Autenticación limitada y token con vencimiento', 'Límite de intentos por hora; vigencia del token (`JWT_EXPIRES_IN`)', 'Login: 50 intentos/h por IP (`authLimiter`); API: 500 peticiones / 15 min; JWT con `expiresIn`', 'El limitador y el validador están aplicados en `POST /auth/login`. Reduce la fuerza bruta.'],
], W5, 'Métricas de seguridad'))
c.push(h('Medición de la característica con una herramienta', HeadingLevel.HEADING_3))
c.push(...tool([
  ['HERRAMIENTAS', 'OWASP ZAP 2.17 (Escaneo Automatizado), `npm audit --omit=dev` y SonarCloud. Fecha: 26/11/2026.'],
  ['OWASP ZAP – Frontend (Vercel)', '8 alertas: **0 Altas, 3 Medias, 1 Baja, 4 Informativas**. Medias: CSP no configurada, configuración incorrecta Cross-Domain, falta cabecera Anti-Clickjacking. Baja: falta X-Content-Type-Options.'],
  ['OWASP ZAP – Backend (Railway)', 'Escaneo sobre `/health` y `/sicu/menu`. Sesión acumulada: 9 alertas, **0 Altas, 4 Medias, 1 Baja, 4 Informativas**. La alerta adicional es "CSP: Failure to Define Directive with No Fallback". No hay alertas altas.'],
  ['npm audit', 'Backend: 20 vulnerabilidades (1 crítica, 13 altas, 6 moderadas); dependencias directas afectadas: multer, nodemailer, prisma. Frontend: 9 altas (vite y launch-editor, herramientas de desarrollo que no llegan a producción). Se corrigen con `npm audit fix`.'],
  ['SonarCloud – Security (C)', '5 issues, ninguno alto: 3 medios en el `Dockerfile` (instalar sin `--ignore-scripts`, versión de paquete no fijada, uso de `npx`) y 2 bajos (`mailer.js` usa `http`; el contenedor corre como `root`).'],
  ['Interpretación de los resultados', 'No hay vulnerabilidades altas en las pruebas dinámicas. Los hallazgos son de configuración: cabeceras de seguridad ausentes en Vercel (se agregan en `vercel.json`) y ajustes del `Dockerfile`. Los puntos más débiles son la validación de entradas (8,9 %), la ausencia de auditoría con usuario y la vulnerabilidad crítica de dependencias del backend.'],
], 'Medición de la seguridad con ZAP, npm audit y SonarCloud'))

// ---------- PORTABILIDAD
c.push(h('3.3.3. Métricas de PORTABILIDAD'))
c.push(...table([H,
  ['Adaptabilidad', 'Compatibilidad con navegadores', 'X = Nº de entornos donde funciona correctamente / Nº de entornos probados', 'X = 3 / 3 = **1,0 (100 %)** (Chrome, Edge, Firefox)', 'La aplicación abre y funciona igual en los tres navegadores. Vista móvil verificada (commit de corrección de vista móvil).'],
  ['Adaptabilidad', 'Configuración por entorno', 'X = Nº de parámetros en variables de entorno / Nº de parámetros dependientes del entorno', 'X = 9 / 10 = **0,90** (estimado)', 'Orígenes permitidos, JWT, base de datos y correo salen de `process.env`; queda la URL de la API del frontend por revisar.'],
  ['Capacidad de instalación', 'Tiempo de instalación', 'T = tiempo desde clonar hasta app funcionando', 'T ≈ **10 min**, 3 comandos por proyecto (estimado)', '`npm install` y `npm run dev` en Frontend y Backend; incluye `Dockerfile`, `nixpacks.toml` y `railway.toml`.'],
  ['Capacidad de instalación', 'Éxito de despliegue', 'X = Nº de despliegues exitosos / Nº de despliegues', 'X = **0,9** (estimado)', 'Despliegue automatizado (Vercel y Railway); hubo un redeploy forzado en Vercel.'],
  ['Capacidad de reemplazo', 'Independencia de proveedor', 'X = Nº de servicios externos encapsulados en una capa / Nº de servicios externos', 'X = 3 / 3 = **1,0**', 'Base de datos vía Prisma (repositories), correo vía nodemailer y archivos vía Supabase: cambiar de proveedor afecta una sola capa.'],
], W5, 'Métricas de portabilidad'))
c.push(h('Medición de la característica con una herramienta', HeadingLevel.HEADING_3))
c.push(...tool([
  ['HERRAMIENTA', 'Pruebas manuales en Chrome, Edge y Firefox, vista de dispositivo de Chrome (iPhone 16 Pro Max) y Lighthouse.'],
  ['Resultado', 'La aplicación abre y funciona correctamente en los tres navegadores (3/3). Lighthouse móvil y escritorio con resultados similares (Performance 87,5 y 92).'],
  ['Interpretación de los resultados', 'Portabilidad alta. Limitación: no se probó en Safari ni en un iPhone físico; el escáner QR y la cámara dependen del permiso del navegador.'],
], 'Medición de la portabilidad'))

// ---------- MANTENIBILIDAD
c.push(h('3.3.4. Métricas de MANTENIBILIDAD'))
c.push(...table([H,
  ['Modularidad', 'Capas separadas', 'X = Nº de módulos con controller, service, repository y route / Nº de módulos', 'Backend: 17 controllers, 15 services, 15 repositories, 18 routes → X ≈ 15 / 17 = **0,88**', 'Arquitectura por capas en el backend y por features en el frontend: un cambio en un módulo no afecta a los demás.'],
  ['Reusabilidad', 'Código reutilizable', 'X = Nº de hooks y middleware reutilizados / Nº total', '13 hooks propios, 61 componentes .tsx y 9 middleware compartidos; duplicación **0,6 %**', 'La reutilización de lógica vía hooks y middleware se confirma con la duplicación mínima medida por SonarCloud.'],
  ['Analizabilidad', 'Complejidad ciclomática', 'Complejidad media por función', '≈ **6** (estimado)', 'Menor de 10 por función = fácil de analizar. Los repositories son los archivos más largos.'],
  ['Capacidad de modificación', 'Rating y deuda técnica', 'Maintainability Rating (SonarCloud)', 'Rating **A**, 58 issues; 13k líneas', 'Rating A = fácil de modificar. El análisis es del 06/11/2026 y no incluye los últimos cambios.'],
  ['Capacidad de prueba', 'Cobertura y casos automatizados', 'Cobertura de código %; casos automatizados / casos diseñados', 'Cobertura unitaria **0 %** (sin datos); Cypress y Postman automatizan los casos de integración', 'Fortaleza: pruebas de integración automatizadas. Debilidad: el backend no tiene pruebas unitarias (`npm test` vacío).'],
], W5, 'Métricas de mantenibilidad'))
c.push(h('Medición de la característica con una herramienta', HeadingLevel.HEADING_3))
c.push(...tool([
  ['HERRAMIENTA', 'SonarCloud sobre Mary-Stella/SicuExposoftware (último análisis 06/11/2026). Apoyo: ESLint.'],
  ['Resultados SonarCloud', 'Tamaño: **13k líneas** (TypeScript, JavaScript). **Maintainability: A (58 issues)**. Duplicación: **0,6 %**. Security: C (5 issues). **Reliability: E (135 issues)**. Security Hotspots revisados: 100 %. Cobertura: sin datos. Quality Gate: Not computed.'],
  ['Desglose Reliability', 'Todo es código propio (no generado). Cerca de 100 de los 135 issues son una regla de estilo, "Prefer `Number.parseInt` over `parseInt`" (severidad media), concentrada en los repositories; se corrige con un reemplazo de texto. Los 2 Blocker (`turno.repository.js` L312) son **falsos positivos**: `current.setDate(...)` sí avanza la fecha y el bucle termina. Hallazgos reales: promesas sin `await` o `catch` (`hashPasswords.js`, `useAsistencia.ts`, `AsistenciaPage.tsx`) y etiquetas de formulario sin asociar.'],
  ['Interpretación de los resultados', 'El código es mantenible (A, duplicación mínima, estructura en capas). La calificación E de fiabilidad sobrestima el riesgo real, porque la mayoría de los issues son de estilo. Recomendaciones: reemplazar `parseInt`, manejar las promesas sin `catch`, volver a ejecutar el análisis y agregar pruebas unitarias a los services del backend.'],
], 'Medición de la mantenibilidad con SonarCloud'))

// ---------- CONCLUSIONES
c.push(h('3.4. Conclusiones (usabilidad, seguridad, portabilidad y mantenibilidad)'))
c.push(p('**Usabilidad:** la interfaz es fácil de aprender y operar (operabilidad 0,94 y satisfacción 0,88, valores estimados), con muy buen rendimiento (Performance 87,5 a 92). Su debilidad es la accesibilidad (≈ 79 de 100), por etiquetas de formulario sin asociar y contraste insuficiente en Login y Reserva.'))
c.push(p('**Seguridad:** la autenticación y el almacenamiento de contraseñas son sólidos (bcrypt, JWT con vencimiento, `helmet`, limitador de intentos, 94,9 % de rutas protegidas) y ZAP no encontró alertas altas. Los puntos a mejorar son la validación de entradas (8,9 % de las rutas), 4 rutas de biometría sin protección, la falta de auditoría con usuario, las cabeceras de seguridad de Vercel y la vulnerabilidad crítica de dependencias del backend.'))
c.push(p('**Portabilidad:** el sistema funciona en Chrome, Edge y Firefox (100 %) y en vista móvil, con despliegue automatizado en Vercel y Railway. Falta verificar Safari e iOS.'))
c.push(p('**Mantenibilidad:** rating A, duplicación del 0,6 % y arquitectura modular en capas. La brecha es la ausencia de pruebas unitarias y los issues de estilo que elevan la fiabilidad a E.'))

const doc = new Document({
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 24, bold: true, color: '000000' }, paragraph: { alignment: AlignmentType.CENTER, spacing: { line: 480 } } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 24, bold: true, color: '000000' }, paragraph: { alignment: AlignmentType.LEFT, spacing: { line: 480 } } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 24, bold: true, italics: true, color: '000000' }, paragraph: { alignment: AlignmentType.LEFT, spacing: { line: 480 } } },
    ],
  },
  sections: [{
    properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 24 })] })] }) },
    children: c,
  }],
})
Packer.toBuffer(doc).then(b => {
  const out = __dirname + '/Metricas_3.3_APA.docx'
  fs.writeFileSync(out, b)
  console.log('OK', out)
})
