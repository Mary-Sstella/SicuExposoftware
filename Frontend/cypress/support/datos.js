// Datos comunes de las pruebas de integración.
// El reloj del backend y del navegador se fija en un día hábil (ver cypress/scripts/reloj-backend.cjs y support/e2e.js).
export const FECHA_FIJA = '2026-10-28T10:00:00-05:00' // miércoles
export const HOY = '2026-10-28'      // miércoles
export const MANANA = '2026-10-29'   // jueves
export const AYER = '2026-10-27'     // martes
export const PASADO = '2026-10-30'   // viernes

export const ADMIN = { email: 'admin@sicu.test', password: 'Admin123*' }
export const QR_CODIGO = 'c1a2b3c4d5e6f708' // mismo formato que genera qr.service (16 hex)

export const RANGO_1 = 1 // 11:30 – 12:00, capacidad 20
export const RANGO_2 = 2 // 12:00 – 12:30, capacidad 20

export const correoDe = (cedula) => `est${cedula}@unicesar.edu.co`
