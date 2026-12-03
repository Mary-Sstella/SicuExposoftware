import { HOY, MANANA, AYER, RANGO_1, RANGO_2 } from '../../../support/datos'
import { elegirFecha } from '../../../support/formularios'

describe('Integración (5-10)(10-19) SeleccionDia() – SeleccionRango()', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CI-05 – seleccionar mañana lista los rangos activos con sus cupos', () => {
    const cedula = '1090000005'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO' } })
    cy.task('seed:ocupados', { fecha: MANANA, id_configuracion: RANGO_1, n: 3 })
    cy.loginEstudiante(cedula)
    elegirFecha(MANANA)
    cy.get(`[data-cy=rango-${RANGO_1}]`).invoke('text').anotar('CI-05', 'rango1')
    cy.get(`[data-cy=rango-${RANGO_2}]`).invoke('text').anotar('CI-05', 'rango2')
    cy.screenshot('CI-05-resultado')

    // Cupos mostrados = capacidad − ocupados en la BD
    cy.sql(`SELECT c.id_configuracion, c.capacidad_maxima - count(r.id_reserva)::int AS disponibles
            FROM configuracion_turnos c LEFT JOIN reservas r
              ON r.hora_inicio = c.hora_inicio AND r.fecha = $1 AND r.numero_turno IS NOT NULL
            WHERE c.activo GROUP BY c.id_configuracion ORDER BY c.id_configuracion`, [MANANA])
      .anotar('CI-05', 'bd').then((rows) => {
        expect(rows.map((r) => r.disponibles)).to.deep.eq([17, 20])
        rows.forEach((r) => cy.get(`[data-cy=rango-${r.id_configuracion}]`).should('contain', `${r.disponibles} cupos`))
      })
  })

  it('CI-06 – reservar para hoy o una fecha pasada es rechazado', () => {
    const cedula = '1090000006'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO' } })
    cy.intercept('POST', '**/reservar').as('reservar')
    cy.loginEstudiante(cedula)

    elegirFecha(HOY)
    cy.get(`[data-cy=rango-${RANGO_1}]`).click()
    cy.wait('@reservar').its('response').then((r) => cy.obs('CI-06', { statusHoy: r.statusCode, respuestaHoy: r.body }))
    cy.get('[data-cy=error-reserva]').should('be.visible').invoke('text').anotar('CI-06', 'mensajeHoy')
    cy.screenshot('CI-06-paso-1-hoy')

    cy.get('[data-cy=volver]').click()
    cy.get('[data-cy=fecha-reserva]').type(AYER)
    cy.get(`[data-cy=rango-${RANGO_1}]`).click()
    cy.wait('@reservar').its('response').then((r) => cy.obs('CI-06', { statusAyer: r.statusCode, respuestaAyer: r.body }))
    cy.get('[data-cy=error-reserva]').should('be.visible')
    cy.screenshot('CI-06-resultado')

    cy.sql(`SELECT count(*)::int AS n FROM reservas r JOIN estudiante e USING (id_estudiante)
            WHERE e.numero_identificacion = $1 AND r.numero_turno IS NOT NULL`, [cedula])
      .anotar('CI-06', 'bd').its('0.n').should('eq', 0)
  })
})
