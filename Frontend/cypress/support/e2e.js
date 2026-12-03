import './commands'
import { FECHA_FIJA } from './datos'

// Reloj fijo: el navegador ve la misma fecha que el backend (miércoles 28/10/2026, 10:00), y el tiempo sigue corriendo.
// Se usa el mismo desplazamiento que el backend (RELOJ_OFFSET_MS lo calcula ejecutar-integracion.mjs).
const OFFSET = Number(Cypress.expose('RELOJ_OFFSET_MS')) || (Date.parse(FECHA_FIJA) - Date.now())

Cypress.on('window:before:load', (win) => {
  const DateReal = win.Date
  class DateFijo extends DateReal {
    constructor(...args) {
      if (args.length) super(...args)
      else super(DateReal.now() + OFFSET)
    }
    static now() { return DateReal.now() + OFFSET }
  }
  win.Date = DateFijo
})

// Al reiniciar la BD entre casos, la página anterior sigue consultando la API con un token de un usuario
// que ya no existe y deja un rechazo 401 sin manejar. Solo ese error se ignora; cualquier otro hace fallar la prueba.
Cypress.on('uncaught:exception', (err) => !/status code 401/.test(err.message))
