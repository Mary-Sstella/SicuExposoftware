// Tareas cy.task para sembrar, limpiar y consultar la BD de pruebas (PostgreSQL local en Docker).
import pg from 'pg'
import bcrypt from 'bcryptjs'

export const DB_URL = 'postgresql://postgres:pruebas@localhost:55432/sicu_cypress'

const pool = new pg.Pool({ connectionString: DB_URL, max: 3 })
const q = async (sql, params = []) => (await pool.query(sql, params)).rows

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
const diaDe = (fecha) => {
  const [y, m, d] = fecha.split('-').map(Number)
  return DIAS[new Date(y, m - 1, d).getDay()]
}
const flags = (dias) => ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'].map((d) => Boolean(dias[d]))
const TODOS = { lunes: true, martes: true, miercoles: true, jueves: true, viernes: true }

let relleno = 0

export const tareasDb = {
  async 'db:reset'() {
    await q(`TRUNCATE actividades, qr_generados, reservas, usuarios, soporte, resenas, inscripciones,
      configuracion_formulario, pagos, huellas, menu, notificaciones, push_suscripciones, estudiante,
      configuracion_turnos RESTART IDENTITY CASCADE`)
    await q(`INSERT INTO configuracion_turnos (hora_inicio, hora_fin, capacidad_maxima, activo)
      VALUES ('11:30', '12:00', 20, true), ('12:00', '12:30', 20, true)`)
    await q(`INSERT INTO configuracion_formulario (activo, cupo_lunes, cupo_martes, cupo_miercoles, cupo_jueves, cupo_viernes)
      VALUES (true, 50, 50, 50, 50, 50)`)
    await q(`INSERT INTO usuarios (username, email, password_hash, rol) VALUES ('admin', 'admin@sicu.test', $1, 'ADMIN')`,
      [await bcrypt.hash('Admin123*', 10)])
    relleno = 0
    return null
  },

  // Estudiante aprobado: estudiante + usuario (contraseña = cédula) + reserva-horario con sus días + pago opcional
  async 'seed:estudiante'({ cedula, nombres = 'Laura', apellidos = 'Prueba', dias = TODOS, pago = null }) {
    const correo = `est${cedula}@unicesar.edu.co`
    const [est] = await q(`INSERT INTO estudiante (numero_identificacion, tipo_identificacion, nombres, apellidos,
      correo_institucional, programa, estado) VALUES ($1, 'CC', $2, $3, $4, 'Ingeniería de Sistemas', 'ACTIVO')
      RETURNING id_estudiante`, [cedula, nombres, apellidos, correo])
    await q(`INSERT INTO usuarios (email, password_hash, rol, id_estudiante) VALUES ($1, $2, 'ESTUDIANTE', $3)`,
      [correo, await bcrypt.hash(String(cedula), 10), est.id_estudiante])
    await q(`INSERT INTO reservas (id_estudiante, fecha, lunes, martes, miercoles, jueves, viernes, estado,
      numero_identificacion, nombre_estudiante, numero_turno) VALUES ($1, '2026-10-01', $2, $3, $4, $5, $6, 'PENDIENTE', $7, $8, NULL)`,
    [est.id_estudiante, ...flags(dias), cedula, `${nombres} ${apellidos}`])
    let id_pago = null
    if (pago) {
      const [p] = await q(`INSERT INTO pagos (id_estudiante, tipo_periodo, dias_pagados, cantidad_almuerzos, almuerzos_usados,
        estado, pdf_url, fecha_revision) VALUES ($1, 'SEMANAL', $2, $3, $4, $5, 'pagos/prueba.pdf', '2026-10-27 09:00')
        RETURNING id_pago`, [est.id_estudiante, JSON.stringify(pago.dias ?? Object.keys(TODOS)),
        pago.cantidad ?? 5, pago.usados ?? 0, pago.estado ?? 'APROBADO'])
      id_pago = p.id_pago
    }
    return { id_estudiante: est.id_estudiante, cedula: String(cedula), correo, id_pago }
  },

  // N turnos ya ocupados por otros estudiantes en un rango y fecha
  async 'seed:ocupados'({ fecha, id_configuracion, n }) {
    const [r] = await q('SELECT hora_inicio, hora_fin FROM configuracion_turnos WHERE id_configuracion = $1', [id_configuracion])
    const dia = diaDe(fecha)
    for (let i = 1; i <= n; i++) {
      relleno++
      const [est] = await q(`INSERT INTO estudiante (numero_identificacion, nombres, apellidos, programa)
        VALUES ($1, 'Relleno', $2, 'Derecho') RETURNING id_estudiante`, [3000000000 + relleno, String(relleno)])
      await q(`INSERT INTO reservas (id_estudiante, fecha, hora_inicio, hora_fin, ${dia}, estado, numero_turno, nombre_estudiante)
        VALUES ($1, $2, $3, $4, true, 'PENDIENTE', $5, 'Relleno')`, [est.id_estudiante, fecha, r.hora_inicio, r.hora_fin, i])
    }
    return null
  },

  async 'seed:reserva'({ id_estudiante, cedula, fecha, id_configuracion = 1, turno = 1, estado = 'PENDIENTE' }) {
    const [r] = await q('SELECT hora_inicio, hora_fin FROM configuracion_turnos WHERE id_configuracion = $1', [id_configuracion])
    const [res] = await q(`INSERT INTO reservas (id_estudiante, fecha, hora_inicio, hora_fin, ${diaDe(fecha)}, estado,
      numero_turno, numero_identificacion, nombre_estudiante) VALUES ($1, $2, $3, $4, true, $5, $6, $7, 'Laura Prueba')
      RETURNING id_reserva`, [id_estudiante, fecha, r.hora_inicio, r.hora_fin, estado, turno, cedula])
    return res.id_reserva
  },

  async 'seed:qr'({ id_reserva, id_estudiante, codigo, valido_hasta }) {
    await q(`INSERT INTO qr_generados (id_reserva, id_estudiante, codigo_qr, url_qr, valido_hasta, usado)
      VALUES ($1, $2, $3, $3, $4, false)`, [id_reserva, id_estudiante, codigo, valido_hasta])
    return null
  },

  async 'seed:huella'({ id_estudiante, finger_id }) {
    await q('INSERT INTO huellas (id_estudiante, finger_id) VALUES ($1, $2)', [id_estudiante, finger_id])
    return null
  },

  async 'seed:inscripcion'({ cedula, nombre = 'Andrea', dias_semana = 'Lunes,Miércoles' }) {
    const [i] = await q(`INSERT INTO inscripciones (nombre, apellidos, correo_institucional, cedula, sisben_pdf, cedula_pdf,
      dias_semana, medio_transporte, lugar_origen, lugar_residencia, genero, ocupacion_padres, carrera)
      VALUES ($1, 'Prueba', $2, $3, 'sisben/seed.pdf', 'cedula/seed.pdf', $4, 'Bus', 'Valledupar', 'Valledupar',
      'Femenino', 'Docente', 'Ingeniería de Sistemas') RETURNING id_inscripcion`,
    [nombre, `est${cedula}@unicesar.edu.co`, String(cedula), dias_semana])
    return i.id_inscripcion
  },

  async 'config:cupos'(cupo) {
    await q(`UPDATE configuracion_formulario SET cupo_lunes = $1, cupo_martes = $1, cupo_miercoles = $1,
      cupo_jueves = $1, cupo_viernes = $1`, [cupo])
    return null
  },

  async 'config:capacidad'({ id_configuracion, capacidad }) {
    await q('UPDATE configuracion_turnos SET capacidad_maxima = $1 WHERE id_configuracion = $2', [capacidad, id_configuracion])
    return null
  },

  // Consulta libre para las verificaciones (bigint llega como string)
  async 'db:query'({ sql, params = [] }) {
    return q(sql, params)
  },
}
