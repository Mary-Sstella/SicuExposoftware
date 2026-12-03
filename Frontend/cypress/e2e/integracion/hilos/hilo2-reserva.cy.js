import { MANANA, RANGO_1 } from '../../../support/datos'
import { elegirFecha } from '../../../support/formularios'

// Hilo 2: IUReserva – Reserva – BD
const estado = (cedula) => cy.sql(
  `SELECT (SELECT count(*)::int FROM reservas r WHERE r.id_estudiante = e.id_estudiante AND r.numero_turno IS NOT NULL) AS reservas,
          (SELECT max(numero_turno) FROM reservas r WHERE r.id_estudiante = e.id_estudiante) AS turno,
          (SELECT almuerzos_usados FROM pagos p WHERE p.id_estudiante = e.id_estudiante) AS usados
   FROM estudiante e WHERE e.numero_identificacion = $1`, [cedula]).its(0)

describe('Hilo 2 – Reservar turno', () => {
  beforeEach(() => cy.task('db:reset'))

  it('CH-04 – reserva con pago aprobado en rango con 5 ocupados asigna turno 6', () => {
    const cedula = '1090000104'
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO', cantidad: 5, usados: 0 } })
    cy.task('seed:ocupados', { fecha: MANANA, id_configuracion: RANGO_1, n: 5 })
    cy.intercept('POST', '**/reservar').as('reservar')
    cy.loginEstudiante(cedula)
    elegirFecha(MANANA)
    cy.get(`[data-cy=rango-${RANGO_1}]`).click()
    cy.wait('@reservar').its('response.statusCode').anotar('CH-04', 'status').should('eq', 201)
    cy.contains('#6').should('be.visible')
    cy.screenshot('CH-04-resultado')
    estado(cedula).anotar('CH-04', 'bd').should('deep.eq', { reservas: 1, turno: 6, usados: 1 })
  })

  it('CH-05 – día no habilitado para el estudiante: error y sin reserva ni descuento', () => {
    const cedula = '1090000105'
    const dias = { lunes: true, martes: true, miercoles: true, jueves: false, viernes: true }
    cy.task('seed:estudiante', { cedula, dias, pago: { estado: 'APROBADO' } }).then((est) => {
      cy.loginEstudiante(cedula)
      elegirFecha(MANANA) // jueves
      cy.textoSiExiste('[data-cy=error-reserva]').anotar('CH-05', 'mensajeInterfaz')
      cy.get('[data-cy=fecha-reserva]').invoke('val').anotar('CH-05', 'valorFechaTrasElegir')
      cy.screenshot('CH-05-resultado')
      cy.api('POST', `/turnos/estudiante/${est.id_estudiante}/reservar`, { fecha: MANANA, id_configuracion: RANGO_1 })
        .then((r) => cy.obs('CH-05', { statusApi: r.status, respuestaApi: r.body }))
    })
    estado(cedula).anotar('CH-05', 'bd').should('deep.include', { reservas: 0, usados: 0 })
    cy.get('[data-cy=error-reserva]', { timeout: 2000 }).should('be.visible')
  })

  it('CH-06 – rango sin cupos: error de rango lleno, sin reserva ni descuento', () => {
    const cedula = '1090000106'
    cy.task('config:capacidad', { id_configuracion: RANGO_1, capacidad: 5 })
    cy.task('seed:ocupados', { fecha: MANANA, id_configuracion: RANGO_1, n: 5 })
    cy.task('seed:estudiante', { cedula, pago: { estado: 'APROBADO' } }).then((est) => {
      cy.intercept('POST', '**/reservar').as('reservar')
      cy.loginEstudiante(cedula)
      elegirFecha(MANANA)
      cy.get(`[data-cy=rango-${RANGO_1}]`).invoke('text').anotar('CH-06', 'rangoInterfaz')
      cy.get(`[data-cy=rango-${RANGO_1}]`).click()
      cy.screenshot('CH-06-resultado')
      cy.get('@reservar.all').its('length').anotar('CH-06', 'peticionesReservar')
      cy.api('POST', `/turnos/estudiante/${est.id_estudiante}/reservar`, { fecha: MANANA, id_configuracion: RANGO_1 })
        .then((r) => cy.obs('CH-06', { statusApi: r.status, respuestaApi: r.body }))
    })
    estado(cedula).anotar('CH-06', 'bd').should('deep.include', { reservas: 0, usados: 0 })
    cy.get(`[data-cy=rango-${RANGO_1}]`).should('contain', 'Lleno')
  })
})
