// Hilo 5: Interfaz reseñas – Reseña – BD – Buzón admin. Los casos comparten estado (CH-15 publica la reseña de CH-14).
const CEDULA = '1090000114'

const resenas = () => cy.sql('SELECT calificacion, texto, publicado FROM resenas ORDER BY 1')

describe('Hilo 5 – Enviar reseña', () => {
  before(() => {
    cy.task('db:reset')
    cy.task('seed:estudiante', { cedula: CEDULA, nombres: 'Sofía' })
  })

  it('CH-14 – reseña de 4 estrellas aparece en «Mis reseñas» y en el Buzón, no en el listado público', () => {
    cy.intercept('POST', '**/resenas').as('crear')
    cy.loginEstudiante(CEDULA)
    cy.visit('/student/resenas')
    cy.contains('button', 'Dejar reseña').click()
    cy.get('[data-cy=estrella-4]').click()
    cy.get('[data-cy=texto-resena]').type('Buen servicio')
    cy.get('[data-cy=enviar-resena]').click()
    cy.wait('@crear').its('response.statusCode').anotar('CH-14', 'status').should('eq', 201)
    cy.get('[data-cy=mis-resenas]').should('contain', 'Buen servicio')
    cy.get('[data-cy=resenas-publicas]').should('not.contain', 'Buen servicio')
    cy.screenshot('CH-14-paso-1-estudiante')
    resenas().anotar('CH-14', 'bd').should('deep.eq', [{ calificacion: 4, texto: 'Buen servicio', publicado: false }])

    cy.loginAdmin()
    cy.visit('/buzon')
    cy.contains('[data-cy^=resena-]', 'Buen servicio').should('contain', 'Oculto')
    cy.screenshot('CH-14-resultado')
  })

  it('CH-15 – el admin marca la reseña como pública y aparece en el listado', () => {
    cy.loginAdmin()
    cy.visit('/buzon')
    cy.contains('[data-cy^=resena-]', 'Buen servicio').find('button').click()
    cy.contains('[data-cy^=resena-]', 'Buen servicio').should('contain', 'Público')
    cy.screenshot('CH-15-paso-1-admin')
    resenas().anotar('CH-15', 'bd').its('0.publicado').should('eq', true)

    cy.loginEstudiante(CEDULA)
    cy.visit('/student/resenas')
    cy.get('[data-cy=resenas-publicas]').should('contain', 'Buen servicio').and('contain', 'Sofía')
    cy.screenshot('CH-15-resultado')
  })

  it('CH-16 – calificación 5 con comentario vacío no se envía e indica comentario obligatorio', () => {
    cy.intercept('POST', '**/resenas').as('crear')
    cy.loginEstudiante(CEDULA)
    cy.visit('/student/resenas')
    cy.contains('button', 'Dejar reseña').click()
    cy.get('[data-cy=estrella-5]').click()
    cy.get('[data-cy=enviar-resena]').should('be.disabled')
    cy.textoSiExiste('*:contains("obligatori")', 500).anotar('CH-16', 'mensajeObligatorio')
    cy.screenshot('CH-16-resultado')
    cy.get('@crear.all').should('have.length', 0)
    resenas().anotar('CH-16', 'bd').should('have.length', 1)
    cy.contains(/obligatori/i, { timeout: 2000 }).should('be.visible')
  })
})
