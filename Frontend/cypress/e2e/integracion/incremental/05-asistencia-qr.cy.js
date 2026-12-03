import { HOY, MANANA, QR_CODIGO } from '../../../support/datos'

// El QR se "escanea" con la cámara falsa de Chrome, que reproduce un video con QR_CODIGO
// (ver cypress.config.js). El código se siembra en qr_generados como lo haría qr.service.
const sembrarConQr = (cedula, fechaReserva, turno) => cy.task('seed:estudiante', { cedula }).then((est) =>
  cy.task('seed:reserva', { id_estudiante: est.id_estudiante, cedula, fecha: fechaReserva, turno }).then((id_reserva) =>
    cy.task('seed:qr', { id_reserva, id_estudiante: est.id_estudiante, codigo: QR_CODIGO, valido_hasta: `${HOY} 23:59:59-05` })
      .then(() => id_reserva)))

const escanear = () => {
  cy.intercept('POST', '**/qr/escanear').as('escanear')
  cy.loginAdmin()
  cy.visit('/asistencia')
  cy.contains('button', 'Activar cámara').click()
  return cy.wait('@escanear', { timeout: 30000 }).its('response')
}

describe('Integración (6-14)(14-21)(21-25) ValidarQr() – EscanearQr() – RegistrarAsistencia()', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CI-10 – QR de estudiante con reserva hoy registra la entrega', () => {
    sembrarConQr('1090000010', HOY, 3).then((id_reserva) => {
      escanear().then((r) => cy.obs('CI-10', { status: r.statusCode, respuesta: r.body }))
      cy.get('[data-cy=qr-ok]').should('be.visible')
      cy.contains('Turno #3').should('be.visible')
      cy.screenshot('CI-10-resultado')
      cy.sql(`SELECT r.estado, r.metodo, q.usado FROM reservas r JOIN qr_generados q USING (id_reserva)
              WHERE r.id_reserva = $1`, [id_reserva]).anotar('CI-10', 'bd').then(([fila]) => {
        expect(fila.estado).to.eq('ENTREGADA')
        expect(fila.metodo).to.eq('QR')
      })
    })
  })

  it('CI-11 – QR válido de estudiante sin reserva hoy no autoriza la entrega', () => {
    // El QR existe y no ha expirado, pero su reserva es para mañana: hoy no hay reserva
    sembrarConQr('1090000011', MANANA, 1).then((id_reserva) => {
      escanear().then((r) => cy.obs('CI-11', { status: r.statusCode, respuesta: r.body }))
      cy.textoSiExiste('[data-cy=qr-error]').anotar('CI-11', 'mensajeError')
      cy.textoSiExiste('[data-cy=qr-ok]', 0).anotar('CI-11', 'mensajeOk')
      cy.screenshot('CI-11-resultado')
      cy.sql('SELECT estado, metodo FROM reservas WHERE id_reserva = $1', [id_reserva]).anotar('CI-11', 'bd').then(([fila]) => {
        expect(fila.estado, 'no se registra asistencia').to.eq('PENDIENTE')
      })
      cy.get('[data-cy=qr-error]').should('be.visible')
    })
  })
})
