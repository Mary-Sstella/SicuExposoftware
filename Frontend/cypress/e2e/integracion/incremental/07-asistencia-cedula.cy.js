import { HOY } from '../../../support/datos'

const registrarCedula = (cedula) => {
  cy.intercept('POST', '**/asistencia').as('asistencia')
  cy.loginAdmin()
  cy.visit('/asistencia')
  cy.get('[data-cy=cedula-manual]').type(cedula)
  cy.contains('button', 'Registrar Entrada').click()
  return cy.wait('@asistencia').its('response')
}

describe('Integración (6-16)(16-23) ValidarCedulaManual() – RegistrarAsistencia()', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CI-14 – cédula con reserva hoy registra la entrega manual', () => {
    const cedula = '1090000014'
    cy.task('seed:estudiante', { cedula }).then((est) =>
      cy.task('seed:reserva', { id_estudiante: est.id_estudiante, cedula, fecha: HOY, turno: 5 })).then((id_reserva) => {
      registrarCedula(cedula).then((r) => cy.obs('CI-14', { status: r.statusCode, respuesta: r.body }).then(() => r.statusCode))
        .should('eq', 200)
      cy.get('[data-cy=mensaje-manual]').should('be.visible').invoke('text').anotar('CI-14', 'mensaje')
        .should('contain', 'Asistencia registrada correctamente')
      cy.screenshot('CI-14-resultado')
      cy.sql('SELECT estado, metodo FROM reservas WHERE id_reserva = $1', [id_reserva]).anotar('CI-14', 'bd').then(([fila]) => {
        expect(fila.estado).to.eq('ENTREGADA')
        expect(fila.metodo).to.eq('MANUAL')
      })
    })
  })

  it('CI-15 – cédula inexistente no registra asistencia', () => {
    registrarCedula('1099999999').then((r) => cy.obs('CI-15', { status: r.statusCode, respuesta: r.body }))
    cy.get('[data-cy=mensaje-manual]').should('be.visible').invoke('text').anotar('CI-15', 'mensaje')
      .should('not.contain', 'Asistencia registrada correctamente')
    cy.screenshot('CI-15-resultado')
    cy.sql(`SELECT count(*)::int AS n FROM reservas WHERE estado = 'ENTREGADA'`).anotar('CI-15', 'bd').its('0.n').should('eq', 0)
  })
})
