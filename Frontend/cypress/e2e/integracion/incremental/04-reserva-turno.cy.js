import { MANANA, PASADO, RANGO_1 } from '../../../support/datos'
import { elegirFecha } from '../../../support/formularios'

const estadoReservaYPago = (cedula) => cy.sql(
  `SELECT (SELECT json_agg(json_build_object('fecha', r.fecha::text, 'turno', r.numero_turno, 'estado', r.estado))
             FROM reservas r WHERE r.id_estudiante = e.id_estudiante AND r.numero_turno IS NOT NULL) AS reservas,
          (SELECT almuerzos_usados FROM pagos p WHERE p.id_estudiante = e.id_estudiante) AS usados
   FROM estudiante e WHERE e.numero_identificacion = $1`, [cedula]).its(0)

describe('Integración (5-11)(11-20)(20-24) ValidarReserva() – AsignarTurno() – DescontarAlmuerzo()', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CI-07 – reserva con pago aprobado asigna turno 11 y descuenta un almuerzo', () => {
    const cedula = '1090000007'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO', cantidad: 5, usados: 0 } })
    cy.task('seed:ocupados', { fecha: MANANA, id_configuracion: RANGO_1, n: 10 })
    cy.intercept('POST', '**/reservar').as('reservar')
    cy.loginEstudiante(cedula)
    elegirFecha(MANANA)
    cy.get(`[data-cy=rango-${RANGO_1}]`).should('contain', '10 cupos').click()
    cy.wait('@reservar').its('response.statusCode').anotar('CI-07', 'status').should('eq', 201)
    cy.get('[data-cy=reserva-confirmada]').should('be.visible')
    cy.contains('#11').should('be.visible')
    cy.screenshot('CI-07-resultado')

    estadoReservaYPago(cedula).anotar('CI-07', 'bd').then((bd) => {
      expect(bd.reservas).to.deep.eq([{ fecha: MANANA, turno: 11, estado: 'PENDIENTE' }])
      expect(bd.usados, 'saldo de almuerzos −1').to.eq(1)
    })
  })

  it('CI-08 – reserva sin pago aprobado es rechazada', () => {
    const cedula = '1090000008'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'PENDIENTE', cantidad: 5, usados: 0 } })
    cy.intercept('POST', '**/reservar').as('reservar')
    cy.loginEstudiante(cedula)
    elegirFecha(MANANA)
    cy.get(`[data-cy=rango-${RANGO_1}]`).click()
    cy.wait('@reservar').its('response').then((r) => cy.obs('CI-08', { status: r.statusCode, respuesta: r.body }))
    cy.get('[data-cy=error-reserva]').should('be.visible').invoke('text').anotar('CI-08', 'mensaje')
    cy.screenshot('CI-08-resultado')

    estadoReservaYPago(cedula).anotar('CI-08', 'bd').then((bd) => {
      expect(bd.reservas, 'sin turno asignado').to.be.null
      expect(bd.usados, 'sin descuento').to.eq(0)
    })
  })

  it('CI-09 – estudiante con reserva activa no puede crear otra', () => {
    const cedula = '1090000009'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO' } }).then((est) => {
      cy.task('seed:reserva', { id_estudiante: est.id_estudiante, cedula, fecha: MANANA, turno: 1 })
      cy.loginEstudiante(cedula)
      cy.contains('button', 'Nueva reserva').click()
      // La interfaz muestra la reserva vigente en lugar del selector de fecha
      cy.get('[data-cy=reserva-activa]').should('be.visible')
      cy.get('[data-cy=fecha-reserva]').should('not.exist')
      cy.screenshot('CI-09-resultado')
      // Intento directo a la API con otra fecha válida (la interfaz no permite llegar a confirmar)
      cy.api('POST', `/turnos/estudiante/${est.id_estudiante}/reservar`, { fecha: PASADO, id_configuracion: RANGO_1 })
        .then((r) => cy.obs('CI-09', { statusApi: r.status, respuestaApi: r.body }).then(() => {
          expect(r.status).to.eq(409)
        }))
    })
    estadoReservaYPago(cedula).anotar('CI-09', 'bd').its('reservas').should('have.length', 1)
  })
})
