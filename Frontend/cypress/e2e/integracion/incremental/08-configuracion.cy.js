import { MANANA, RANGO_1 } from '../../../support/datos'
import { elegirFecha } from '../../../support/formularios'

// "Deshabilitar un día" = el admin edita los días habilitados del estudiante (Estudiantes → Editar).
// Es lo que consulta asignarTurnoAutomatico para lanzar DIA_NO_HABILITADO. MANANA es jueves.
const cambiarJueves = (id, id_estudiante) => {
  cy.intercept('PUT', '**/estudiantes/*/dias').as('dias')
  cy.loginAdmin()
  cy.visit('/estudiantes')
  cy.get(`[data-cy=editar-${id_estudiante}]`).click()
  cy.get('[data-cy=dia-jueves]').click()
  cy.screenshot(`${id}-paso-1-admin-dias`)
  cy.get('[data-cy=guardar-estudiante]').click()
  cy.wait('@dias').its('response.statusCode').anotar(id, 'statusDias').should('eq', 200)
}
const juevesEnBd = (cedula) => cy.sql(`SELECT r.jueves FROM reservas r JOIN estudiante e USING (id_estudiante)
  WHERE e.numero_identificacion = $1 AND r.numero_turno IS NULL`, [cedula]).its('0.jueves')

describe('Integración (1-2)(2-5) ActualizarConfiguracion() – Reservas', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CI-16 – día deshabilitado por el admin: la reserva es rechazada', () => {
    const cedula = '1090000016'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO' } }).then((est) => {
      cambiarJueves('CI-16', est.id_estudiante)
      juevesEnBd(cedula).anotar('CI-16', 'juevesHabilitado').should('eq', false)

      cy.loginEstudiante(cedula)
      elegirFecha(MANANA)
      cy.textoSiExiste('[data-cy=error-reserva]').anotar('CI-16', 'mensajeInterfaz')
      cy.get('[data-cy=fecha-reserva]').invoke('val').anotar('CI-16', 'valorFechaTrasElegir')
      cy.screenshot('CI-16-resultado')
      // La API también se consulta para dejar constancia de la regla del backend
      cy.api('POST', `/turnos/estudiante/${est.id_estudiante}/reservar`, { fecha: MANANA, id_configuracion: RANGO_1 })
        .then((r) => cy.obs('CI-16', { statusApi: r.status, respuestaApi: r.body }))
    })
    cy.sql(`SELECT count(*)::int AS n FROM reservas WHERE numero_turno IS NOT NULL`).anotar('CI-16', 'bd').its('0.n').should('eq', 0)
    cy.get('[data-cy=error-reserva]', { timeout: 2000 }).should('be.visible')
  })

  it('CI-17 – día habilitado de nuevo: la reserva se crea con turno', () => {
    const cedula = '1090000017'
    const dias = { lunes: true, martes: true, miercoles: true, jueves: false, viernes: true }
    cy.task('seed:estudiante', { cedula, dias, pago: { estado: 'APROBADO' } }).then((est) => {
      cambiarJueves('CI-17', est.id_estudiante)
      juevesEnBd(cedula).anotar('CI-17', 'juevesHabilitado').should('eq', true)
    })
    cy.intercept('POST', '**/reservar').as('reservar')
    cy.loginEstudiante(cedula)
    elegirFecha(MANANA)
    cy.get(`[data-cy=rango-${RANGO_1}]`).click()
    cy.wait('@reservar').its('response.statusCode').anotar('CI-17', 'status').should('eq', 201)
    cy.get('[data-cy=reserva-confirmada]').should('be.visible')
    cy.screenshot('CI-17-resultado')
    cy.sql(`SELECT r.estado, r.numero_turno FROM reservas r JOIN estudiante e USING (id_estudiante)
            WHERE e.numero_identificacion = $1 AND r.numero_turno IS NOT NULL`, [cedula]).anotar('CI-17', 'bd')
      .then((rows) => {
        expect(rows).to.have.length(1)
        expect(rows[0]).to.deep.eq({ estado: 'PENDIENTE', numero_turno: 1 })
      })
  })
})
