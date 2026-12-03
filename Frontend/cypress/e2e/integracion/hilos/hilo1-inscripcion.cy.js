import { llenarInscripcion, adjuntar } from '../../../support/formularios'

// Hilo 1: IUInscripcion – Inscripcion – Documento – BD
describe('Hilo 1 – Inscripción', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.task('storage:reset')
  })

  it('CH-01 – inscripción completa aparece en Solicitudes como PENDIENTE con sus 2 documentos', () => {
    const cedula = '1090000101'
    cy.intercept('POST', '**/inscripciones').as('crear')
    cy.visit('/inscripcion')
    llenarInscripcion({ cedula, dias: ['Lunes', 'Miércoles'] })
    adjuntar('sisben_pdf', 'sisben.pdf')
    adjuntar('cedula_pdf', 'cedula.jpg')
    cy.screenshot('CH-01-paso-1-formulario')
    cy.get('[data-cy=enviar-solicitud]').click()
    cy.wait('@crear').its('response.statusCode').anotar('CH-01', 'status').should('eq', 201)
    cy.get('[data-cy=solicitud-enviada]').should('be.visible')
    cy.screenshot('CH-01-paso-2-confirmacion')

    cy.sql('SELECT id_inscripcion, estado, dias_semana, sisben_pdf, cedula_pdf FROM inscripciones WHERE cedula = $1', [cedula])
      .anotar('CH-01', 'bd').then(([fila]) => {
        expect(fila.estado).to.eq('PENDIENTE')
        expect(fila.dias_semana).to.eq('Lunes,Miércoles')
        expect(fila.sisben_pdf).to.match(/^sisben\//)
        expect(fila.cedula_pdf).to.match(/^cedula\/.+\.jpg$/)
        cy.task('storage:subidas').anotar('CH-01', 'archivos').should('have.length', 2)

        cy.loginAdmin()
        cy.visit('/solicitudes')
        cy.get(`[data-cy=solicitud-${fila.id_inscripcion}]`).should('contain', 'PENDIENTE').click()
        cy.get('[data-cy=doc-sisben]').should('be.visible')
        cy.get('[data-cy=doc-cedula]').should('be.visible')
        cy.screenshot('CH-01-resultado')
      })
  })

  it('CH-02 – cédula vacía: la interfaz la marca obligatoria y no llama a crearInscripcion()', () => {
    cy.intercept('POST', '**/inscripciones').as('crear')
    cy.visit('/inscripcion')
    llenarInscripcion({ saltarCedula: true })
    cy.get('[data-cy=error-cedula]').should('be.visible').invoke('text').anotar('CH-02', 'mensaje')
    cy.screenshot('CH-02-resultado')
    cy.get('@crear.all').should('have.length', 0)
    cy.sql('SELECT count(*)::int AS n FROM inscripciones').anotar('CH-02', 'bd').its('0.n').should('eq', 0)
  })

  it('CH-03 – SISBEN de 6 MB: error del documento, no se suben archivos ni se guarda', () => {
    const cedula = '1090000103'
    cy.intercept('POST', '**/inscripciones').as('crear')
    cy.visit('/inscripcion')
    llenarInscripcion({ cedula })
    adjuntar('sisben_pdf', 'sisben-6mb.pdf')
    cy.get('[data-cy=error-sisben_pdf]').should('be.visible').invoke('text').anotar('CH-03', 'mensaje')
    adjuntar('cedula_pdf', 'cedula.pdf')
    cy.get('[data-cy=enviar-solicitud]').click()
    cy.get('[data-cy=error-sisben_pdf]').invoke('text').anotar('CH-03', 'mensajeAlEnviar')
    cy.screenshot('CH-03-resultado')
    cy.get('@crear.all').should('have.length', 0)
    cy.task('storage:subidas').anotar('CH-03', 'archivos').should('have.length', 0)
    cy.sql('SELECT count(*)::int AS n FROM inscripciones').anotar('CH-03', 'bd').its('0.n').should('eq', 0)
  })
})
