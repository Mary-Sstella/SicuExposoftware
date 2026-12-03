// Genera diagrama_componentes_sicu.svg  ->  node generar_diagrama_componentes.js
const fs = require('fs')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const o = []
const add = (s) => o.push(s)
const text = (x, y, t, { size = 17, bold = false, anchor = 'middle' } = {}) =>
  add(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}"${bold ? ' font-weight="700"' : ''}>${esc(t)}</text>`)
const L = (x1, y1, x2, y2) => add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#222" stroke-width="2"/>`)
const port = (cx, cy) => add(`<rect x="${cx - 10}" y="${cy - 10}" width="20" height="20" fill="#fff" stroke="#222" stroke-width="2"/>`)

const componente = (x, y, w, h, titulo, items) => {
  add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="#222" stroke-width="2"/>`)
  // icono de componente (esquina superior derecha)
  add(`<rect x="${x + w - 52}" y="${y + 14}" width="34" height="26" fill="#fff" stroke="#222" stroke-width="2"/>`)
  add(`<rect x="${x + w - 60}" y="${y + 19}" width="16" height="7" fill="#fff" stroke="#222" stroke-width="2"/>`)
  add(`<rect x="${x + w - 60}" y="${y + 29}" width="16" height="7" fill="#fff" stroke="#222" stroke-width="2"/>`)
  add(`<rect x="${x + w / 2 - 62}" y="${y + 14}" width="124" height="24" rx="6" fill="#efe9fb"/>`)
  text(x + w / 2, y + 32, '«component»', { size: 16 })
  text(x + w / 2, y + 66, titulo, { size: 21, bold: true })
  items.forEach((t, i) => {
    add(`<circle cx="${x + 34}" cy="${y + 100 + i * 28 - 5}" r="3" fill="#222"/>`)
    text(x + 48, y + 100 + i * 28, t, { anchor: 'start' })
  })
}

// Interfaz horizontal. proveedor: 'izq' | 'der' (de qué lado está la bola)
const ifaz = (xa, xb, cy, cx, proveedor, l1, l2) => {
  add(`<circle cx="${cx}" cy="${cy}" r="11" fill="#fff" stroke="#222" stroke-width="2"/>`)
  if (proveedor === 'izq') { // bola a la izquierda, enchufe ")" a la derecha
    L(xa, cy, cx - 11, cy)
    add(`<path d="M ${cx} ${cy - 21} A 21 21 0 0 1 ${cx} ${cy + 21}" fill="none" stroke="#222" stroke-width="2"/>`)
    L(cx + 21, cy, xb, cy)
  } else { // enchufe "(" a la izquierda, bola a la derecha
    L(xa, cy, cx - 21, cy)
    add(`<path d="M ${cx} ${cy - 21} A 21 21 0 0 0 ${cx} ${cy + 21}" fill="none" stroke="#222" stroke-width="2"/>`)
    L(cx + 11, cy, xb, cy)
  }
  text(cx, cy + 52, l1, { size: 16 })
  text(cx, cy + 72, l2, { size: 16 })
}

add(`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="940" viewBox="0 0 1800 940" font-family="Arial, Helvetica, sans-serif" fill="#111">`)
add(`<rect width="1800" height="940" fill="#fff"/>`)
text(900, 46, 'DIAGRAMA DE COMPONENTES — SICU', { size: 36, bold: true })
text(900, 82, 'Sistema de Información para el Comedor Universitario', { size: 22 })

// paquete
add(`<rect x="230" y="190" width="1540" height="700" rx="22" fill="none" stroke="#222" stroke-width="2" stroke-dasharray="9 7"/>`)
add(`<path d="M 230 142 H 400 L 428 168 V 190 H 230 Z" fill="#efe9fb" stroke="#222" stroke-width="2"/>`)
text(329, 163, '«package»', { size: 16 })
text(329, 181, 'SICU', { size: 18, bold: true })

componente(330, 240, 350, 290, 'Frontend SICU', [
  'Interfaz de usuario', 'Inscripción y solicitudes', 'Reservas y turnos', 'Pagos y comprobantes',
  'Asistencia, reportes y reseñas', 'Notificaciones'])
componente(840, 240, 350, 290, 'API REST SICU', [
  'Endpoints REST (/sicu/*)', 'Autenticación (JWT) y roles', 'Validaciones', 'Lógica de negocio', 'Tareas programadas'])
componente(1350, 240, 390, 290, 'Base de Datos SICU', [
  'Usuarios y estudiantes', 'Inscripciones y pagos', 'Reservas y turnos', 'Menú, soporte y reseñas', 'Notificaciones'])
componente(790, 650, 450, 190, 'Almacenamiento de Comprobantes', [
  'Gestión de archivos', 'Comprobantes de pago y documentos', 'Generación y consulta de URL'])

// puertos (centrados sobre el borde)
port(330, 385); port(680, 385); port(840, 385); port(1190, 385); port(1350, 385); port(1015, 530); port(1015, 650)

// actor
add(`<circle cx="90" cy="322" r="24" fill="#fff" stroke="#222" stroke-width="2"/>`)
L(90, 346, 90, 412); L(50, 372, 130, 372); L(90, 412, 55, 456); L(90, 412, 125, 456)
L(130, 385, 130, 385)
text(90, 492, '«actor»', { size: 16 }); text(90, 514, 'Usuario SICU', { size: 18, bold: true })
text(90, 536, '(Estudiante /', { size: 16 }); text(90, 556, 'Administrador)', { size: 16 })
L(130, 385, 142, 385) // salida del actor
// Usuario requiere / FrontEnd proporciona
ifaz(142, 320, 385, 282, 'der', 'InterfazWeb', '(HTTPS)')
// Frontend requiere / API proporciona
ifaz(690, 830, 385, 760, 'der', 'IApiSICU', '(REST/JSON)')
// API requiere / Base de datos proporciona
ifaz(1200, 1340, 385, 1270, 'der', 'IAccesoDatos', '(SQL)')

// API requiere / Almacenamiento proporciona (vertical)
add(`<circle cx="1015" cy="610" r="11" fill="#fff" stroke="#222" stroke-width="2"/>`)
add(`<path d="M 994 595 A 21 21 0 0 1 1036 595" fill="none" stroke="#222" stroke-width="2"/>`)
L(1015, 540, 1015, 574); L(1015, 621, 1015, 640)
text(1066, 596, 'IStorage', { size: 16, anchor: 'start' }); text(1066, 616, '(Archivos)', { size: 16, anchor: 'start' })

// tecnologías
add(`<rect x="1380" y="650" width="360" height="190" rx="18" fill="#fff" stroke="#222" stroke-width="2"/>`)
text(1560, 690, 'Tecnologías', { size: 22, bold: true })
text(1405, 735, 'Frontend: React 19 + TypeScript + Vite', { anchor: 'start' })
text(1405, 769, 'Backend: Node.js 22 + Express 5', { anchor: 'start' })
text(1405, 803, 'Base de datos: PostgreSQL', { anchor: 'start' })

add('</svg>')
fs.writeFileSync(__dirname + '/diagrama_componentes_sicu.svg', o.join('\n'))
console.log('OK')
