// Hilo 4: IUSoporte – Soporte – Almacenamiento – BD
const abrirSoporte = ({ asunto = 'No puedo ver mi turno', archivo = null } = {}) => {
  cy.visit('/')
  cy.get('[data-cy=btn-soporte]').click()
  cy.get('input[placeholder="Tu nombre completo"]').type('Laura Prueba')
  cy.get('input[placeholder="ejemplo@correo.com"]').type('laura.prueba@unicesar.edu.co')
  if (asunto) cy.get('input[placeholder="Describe brevemente tu problema"]').type(asunto)
  cy.get('textarea[placeholder="Explica con detalle el inconveniente..."]').type('Al ingresar al portal no aparece el turno asignado.')
  if (archivo) cy.get('#soporte-archivo').selectFile(`cypress/fixtures/${archivo}`, { force: true })
}

const tickets = () => cy.sql('SELECT asunto, estado, archivo_url FROM soporte')

const verEnBuzon = (id, asunto, conArchivo) => {
  cy.loginAdmin()
  cy.visit('/buzon')
  cy.contains('button', 'Soporte').click()
  cy.contains('[data-cy^=ticket-]', asunto).within(() => {
    cy.contains(/pendiente/i).should('be.visible')
    cy.get('[data-cy=ticket-adjunto]').should(conArchivo ? 'exist' : 'not.exist')
  })
  cy.screenshot(`${id}-resultado`)
}

describe('Hilo 4 – Solicitud de soporte', () => {
  beforeEach(() => {
    cy.task('db:reset')
    cy.task('storage:reset')
  })

  it('CH-10 – ticket con imagen adjunta queda PENDIENTE con archivo en el Buzón', () => {
    cy.intercept('POST', '**/soporte').as('soporte')
    abrirSoporte({ archivo: 'captura.png' })
    cy.screenshot('CH-10-paso-1-formulario')
    cy.get('[data-cy=enviar-ticket]').click()
    cy.wait('@soporte').its('response.statusCode').anotar('CH-10', 'status')
    cy.contains('¡Ticket enviado!').should('be.visible')
    cy.screenshot('CH-10-paso-2-enviado')
    tickets().anotar('CH-10', 'bd').then((rows) => {
      expect(rows).to.have.length(1)
      expect(rows[0].estado).to.eq('PENDIENTE')
      expect(rows[0].archivo_url, 'archivo guardado').to.be.a('string').and.not.be.empty
    })
    cy.task('storage:subidas').anotar('CH-10', 'archivos').should('have.length', 1)
    verEnBuzon('CH-10', 'No puedo ver mi turno', true)
  })

  it('CH-11 – ticket sin archivo queda PENDIENTE sin adjunto', () => {
    cy.intercept('POST', '**/soporte').as('soporte')
    abrirSoporte({ asunto: 'Consulta sobre pagos' })
    cy.get('[data-cy=enviar-ticket]').click()
    cy.wait('@soporte').its('response.statusCode').anotar('CH-11', 'status')
    cy.contains('¡Ticket enviado!').should('be.visible')
    tickets().anotar('CH-11', 'bd').then((rows) => {
      expect(rows).to.have.length(1)
      expect(rows[0].estado).to.eq('PENDIENTE')
      expect(rows[0].archivo_url).to.be.null
    })
    verEnBuzon('CH-11', 'Consulta sobre pagos', false)
  })

  it('CH-12 – asunto vacío deja deshabilitado «Enviar ticket»', () => {
    abrirSoporte({ asunto: '' })
    cy.get('[data-cy=enviar-ticket]').should('be.disabled')
    cy.screenshot('CH-12-resultado')
    tickets().anotar('CH-12', 'bd').should('have.length', 0)
  })

  it('CH-13 – adjunto .zip es rechazado y no se guarda', () => {
    cy.intercept('POST', '**/soporte').as('soporte')
    abrirSoporte({ asunto: 'Envío evidencia comprimida', archivo: 'evidencia.zip' })
    cy.get('[data-cy=enviar-ticket]').click()
    cy.wait('@soporte').its('response').then((r) => cy.obs('CH-13', { status: r.statusCode, respuesta: r.body }))
    cy.get('[data-cy=soporte-error]').should('be.visible').invoke('text').anotar('CH-13', 'mensaje')
    cy.screenshot('CH-13-resultado')
    tickets().anotar('CH-13', 'bd').should('have.length', 0)
  })
})
