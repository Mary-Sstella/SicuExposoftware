// Piezas del entorno de prueba que viven en el proceso de Cypress:
//  - Supabase Storage simulado (puerto 54321) para que los archivos no salgan del equipo.
//  - Video .y4m con el código QR, usado como cámara falsa de Chrome (simula el escaneo).
//  - Registro de observaciones por caso (cypress/reports/observaciones.json).
import fs from 'fs'
import path from 'path'
import http from 'http'
import QRCode from 'qrcode'

const subidas = []

export const iniciarStorageSimulado = () => {
  const server = http.createServer((req, res) => {
    const partes = []
    req.on('data', (d) => partes.push(d))
    req.on('end', () => {
      const body = Buffer.concat(partes)
      const url = decodeURIComponent(req.url.split('?')[0])
      const json = (obj) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)) }
      if (url.startsWith('/storage/v1/object/sign/')) {
        return json({ signedURL: `/object/sign/${url.replace('/storage/v1/object/sign/', '')}?token=prueba` })
      }
      if (req.method === 'POST' && url.startsWith('/storage/v1/object/')) {
        const ruta = url.replace('/storage/v1/object/', '')
        subidas.push({ ruta, bytes: body.length, contentType: req.headers['content-type'] })
        return json({ Key: ruta, Id: `simulado-${subidas.length}` })
      }
      json([])
    })
  })
  server.on('error', (e) => console.warn('Storage simulado no iniciado:', e.message))
  server.listen(54321)
}

export const tareasStorage = {
  'storage:reset'() { subidas.length = 0; return null },
  'storage:subidas'() { return subidas },
}

// Video YUV4MPEG2 (1280x720, como una webcam HD: el escáner exige alto mínimo de 640) con el QR centrado
export const generarVideoQr = async (codigo, destino) => {
  const qr = QRCode.create(codigo, { errorCorrectionLevel: 'M' })
  const W = 1280, H = 720, n = qr.modules.size, escala = Math.floor(560 / (n + 8))
  const x0 = Math.floor((W - n * escala) / 2), y0 = Math.floor((H - n * escala) / 2)
  const y = Buffer.alloc(W * H, 255)
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!qr.modules.get(r, c)) continue
    for (let dy = 0; dy < escala; dy++) y.fill(0, (y0 + r * escala + dy) * W + x0 + c * escala, (y0 + r * escala + dy) * W + x0 + (c + 1) * escala)
  }
  const uv = Buffer.alloc((W / 2) * (H / 2) * 2, 128)
  const frame = Buffer.concat([Buffer.from('FRAME\n'), y, uv])
  fs.mkdirSync(path.dirname(destino), { recursive: true })
  fs.writeFileSync(destino, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F15:1 Ip A1:1 C420jpeg\n`), ...Array(5).fill(frame)]))
  return destino
}

export const tareasObservaciones = (archivo) => ({
  obs({ id, ...datos }) {
    const todo = fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, 'utf8')) : {}
    todo[id] = { ...(todo[id] || {}), ...datos }
    fs.mkdirSync(path.dirname(archivo), { recursive: true })
    fs.writeFileSync(archivo, JSON.stringify(todo, null, 2))
    return null
  },
})
