import { llenarInscripcion, adjuntar } from '../../../support/formularios'

describe('Integración (3-7) RegistrarDatos – CrearInscripcion()', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.task('storage:reset')
  })

  it('CI-01 – inscripción con documentos válidos', () => {
    const cedula = '1090000001'
    cy.intercept('POST', '**/inscripciones').as('crear')
    cy.visit('/inscripcion')
    llenarInscripcion({ cedula })
    adjuntar('sisben_pdf', 'sisben.pdf')
    adjuntar('cedula_pdf', 'cedula.pdf')
    cy.screenshot('CI-01-paso-1-formulario')

    cy.get('[data-cy=enviar-solicitud]').click()
    cy.wait('@crear').its('response.statusCode').anotar('CI-01', 'status').should('eq', 201)
    cy.get('[data-cy=solicitud-enviada]').should('contain', '¡Solicitud enviada!')
    cy.screenshot('CI-01-resultado')

    // Integración con la BD y el almacenamiento
    cy.sql('SELECT estado, sisben_pdf, cedula_pdf FROM inscripciones WHERE cedula = $1', [cedula]).anotar('CI-01', 'bd').then((rows) => {
      expect(rows).to.have.length(1)
      expect(rows[0].estado).to.eq('PENDIENTE')
      expect(rows[0].sisben_pdf).to.match(/^sisben\/.+\.pdf$/)
      expect(rows[0].cedula_pdf).to.match(/^cedula\/.+\.pdf$/)
    })
    cy.task('storage:subidas').anotar('CI-01', 'archivos').should('have.length', 2)
  })

  it('CI-02 – documento no permitido o mayor a 5 MB', () => {
    const cedula = '1090000002'
    cy.intercept('POST', '**/inscripciones').as('crear')
    cy.visit('/inscripcion')
    llenarInscripcion({ cedula })

    // a) Archivo Word en lugar de PDF
    adjuntar('sisben_pdf', 'sisben.docx')
    adjuntar('cedula_pdf', 'cedula.pdf')
    cy.get('[data-cy=enviar-solicitud]').click()
    cy.wait('@crear').its('response').then((r) => cy.obs('CI-02', { statusDocx: r.statusCode, respuestaDocx: r.body }))
    cy.get('[data-cy=error-envio]').should('be.visible').invoke('text').anotar('CI-02', 'mensajeDocx')
    cy.screenshot('CI-02-paso-1-docx')

    // b) PDF de 7 MB
    adjuntar('sisben_pdf', 'archivo-7mb.pdf')
    cy.get('[data-cy=error-sisben_pdf]').should('be.visible').invoke('text').anotar('CI-02', 'mensaje7mb')
    cy.screenshot('CI-02-resultado')

    cy.sql('SELECT count(*)::int AS n FROM inscripciones WHERE cedula = $1', [cedula]).anotar('CI-02', 'bd')
      .its('0.n').should('eq', 0)
  })
})
