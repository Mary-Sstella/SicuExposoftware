import { HOY } from '../../../support/datos'

// El lector de huella (ESP32) envía POST /biometria/validar con el finger_id leído; el backend avisa a la
// pantalla por WebSocket. Cypress hace de lector con cy.request mientras el panel "Esperando huella" está abierto.
const leerHuella = (id, finger_id) => {
  cy.loginAdmin()
  cy.visit('/asistencia')
  cy.contains('button', 'Registrar por Huella').click()
  cy.contains('Esperando huella...').should('be.visible')
  cy.wait(1500) // conexión del WebSocket del panel
  cy.request('POST', `${Cypress.expose('apiUrl')}/biometria/validar`, { finger_id }).its('body').anotar(id, 'respuestaLector')
}

describe('Integración (6-15)(15-22)(22-26) ValidarBiometria() – EscanearHuella() – RegistrarAsistencia()', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CI-12 – huella registrada con reserva hoy registra la entrega', () => {
    const cedula = '1090000012'
    cy.task('seed:estudiante', { cedula }).then((est) => {
      cy.task('seed:huella', { id_estudiante: est.id_estudiante, finger_id: 7 })
      cy.task('seed:reserva', { id_estudiante: est.id_estudiante, cedula, fecha: HOY, turno: 2 }).then((id_reserva) => {
        leerHuella('CI-12', 7)
        cy.get('[data-cy=huella-ok]').should('be.visible')
        cy.screenshot('CI-12-resultado')
        cy.sql('SELECT estado, metodo FROM reservas WHERE id_reserva = $1', [id_reserva]).anotar('CI-12', 'bd').then(([fila]) => {
          expect(fila.estado).to.eq('ENTREGADA')
          expect(fila.metodo).to.eq('HUELLA')
        })
      })
    })
  })

  it('CI-13 – huella no registrada no autoriza la entrega', () => {
    const cedula = '1090000013'
    cy.task('seed:estudiante', { cedula }).then((est) => {
      cy.task('seed:reserva', { id_estudiante: est.id_estudiante, cedula, fecha: HOY, turno: 1 })
    })
    leerHuella('CI-13', 99)
    cy.get('[data-cy=huella-error]').should('be.visible').invoke('text').anotar('CI-13', 'mensaje')
    cy.screenshot('CI-13-resultado')
    cy.sql(`SELECT count(*)::int AS n FROM reservas WHERE estado = 'ENTREGADA'`).anotar('CI-13', 'bd').its('0.n').should('eq', 0)
  })
})
