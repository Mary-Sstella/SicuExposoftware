import { HOY, QR_CODIGO } from '../../../support/datos'

// Hilo 3: IUAsistencia – Asistencia – BD. Los tres casos comparten estado (CH-08 usa al estudiante de CH-07).
// QR por cámara falsa de Chrome; huella simulada con POST /biometria/validar (lo que envía el lector ESP32).
const A = '1090000107' // reserva hoy + QR
const B = '1090000109' // huella registrada, sin reserva hoy

describe('Hilo 3 – Registro de asistencia', () => {
  before(() => {
    cy.task('db:reset')
    cy.task('seed:estudiante', { cedula: A, nombres: 'Camila' }).then((est) =>
      cy.task('seed:reserva', { id_estudiante: est.id_estudiante, cedula: A, fecha: HOY, turno: 4 }).then((id_reserva) =>
        cy.task('seed:qr', { id_reserva, id_estudiante: est.id_estudiante, codigo: QR_CODIGO, valido_hasta: `${HOY} 23:59:59-05` })))
    cy.task('seed:estudiante', { cedula: B, nombres: 'Mateo' }).then((est) =>
      cy.task('seed:huella', { id_estudiante: est.id_estudiante, finger_id: 9 }))
  })

  const entregadas = (cedula) => cy.sql(`SELECT r.estado, r.metodo FROM reservas r JOIN estudiante e USING (id_estudiante)
    WHERE e.numero_identificacion = $1 AND r.numero_turno IS NOT NULL`, [cedula])

  it('CH-07 – QR de estudiante con reserva hoy muestra datos y turno y registra la entrega', () => {
    cy.intercept('POST', '**/qr/escanear').as('escanear')
    cy.loginAdmin()
    cy.visit('/asistencia')
    cy.contains('button', 'Activar cámara').click()
    cy.wait('@escanear', { timeout: 30000 }).its('response').then((r) => cy.obs('CH-07', { status: r.statusCode, respuesta: r.body }))
    cy.get('[data-cy=qr-ok]').should('be.visible')
    cy.contains('Camila Prueba').should('be.visible')
    cy.contains('Turno #4').should('be.visible')
    cy.screenshot('CH-07-resultado')
    entregadas(A).anotar('CH-07', 'bd').should('deep.eq', [{ estado: 'ENTREGADA', metodo: 'QR' }])
  })

  it('CH-08 – validar por cédula al mismo estudiante ya atendido no permite segunda entrega', () => {
    cy.intercept('POST', '**/asistencia').as('asistencia')
    cy.loginAdmin()
    cy.visit('/asistencia')
    cy.get('[data-cy=cedula-manual]').type(A)
    cy.contains('button', 'Registrar Entrada').click()
    cy.wait('@asistencia').its('response').then((r) => cy.obs('CH-08', { status: r.statusCode, respuesta: r.body }))
    cy.get('[data-cy=mensaje-manual]').should('be.visible').invoke('text').anotar('CH-08', 'mensaje')
      .should('not.contain', 'Asistencia registrada correctamente')
    cy.screenshot('CH-08-resultado')
    entregadas(A).anotar('CH-08', 'bd').should('have.length', 1)
  })

  it('CH-09 – huella de estudiante sin reserva hoy no autoriza la entrega', () => {
    cy.loginAdmin()
    cy.visit('/asistencia')
    cy.contains('button', 'Registrar por Huella').click()
    cy.contains('Esperando huella...').should('be.visible')
    cy.wait(1500)
    cy.request('POST', `${Cypress.expose('apiUrl')}/biometria/validar`, { finger_id: 9 }).its('body').anotar('CH-09', 'respuestaLector')
    cy.get('[data-cy=huella-error]').should('be.visible').invoke('text').anotar('CH-09', 'mensaje')
    cy.screenshot('CH-09-resultado')
    cy.sql(`SELECT count(*)::int AS n FROM reservas r JOIN estudiante e USING (id_estudiante)
            WHERE e.numero_identificacion = $1 AND r.estado = 'ENTREGADA'`, [B]).anotar('CH-09', 'bd').its('0.n').should('eq', 0)
  })
})
