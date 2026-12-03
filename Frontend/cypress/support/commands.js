import { ADMIN, correoDe } from './datos'

Cypress.Commands.add('loginAdmin', () => {
  cy.visit('/login')
  cy.get('[data-cy=admin-usuario]').type(ADMIN.email)
  cy.get('[data-cy=admin-password]').type(ADMIN.password, { log: false })
  cy.get('[data-cy=admin-login]').click()
  cy.location('pathname').should('eq', '/dashboard')
})

// Contraseña inicial del estudiante = su cédula (así la crea aprobarInscripcion)
Cypress.Commands.add('loginEstudiante', (cedula) => {
  cy.visit('/login')
  cy.get('[data-cy=ir-estudiante]').click() // en escritorio el panel del estudiante está tapado hasta elegirlo
  cy.get('[data-cy=estudiante-usuario]').type(correoDe(cedula))
  cy.get('[data-cy=estudiante-password]').type(String(cedula), { log: false })
  cy.get('[data-cy=estudiante-login]').click()
  cy.location('pathname').should('eq', '/student')
})

Cypress.Commands.add('sql', (sql, params = []) => cy.task('db:query', { sql, params }, { log: false }))

// Guarda lo observado (mensaje real, estado en BD) para el informe, antes de las aserciones
Cypress.Commands.add('obs', (id, datos) => cy.task('obs', { id, ...datos }, { log: false }))

// Petición directa a la API con el token de la sesión actual
Cypress.Commands.add('api', (method, ruta, body) => cy.window().then((win) => cy.request({
  method,
  url: `${Cypress.expose('apiUrl')}${ruta}`,
  body,
  headers: { Authorization: `Bearer ${win.localStorage.getItem('token')}` },
  failOnStatusCode: false,
})))

// Anota el valor recibido en las observaciones del caso y lo deja pasar a la siguiente aserción
Cypress.Commands.add('anotar', { prevSubject: true }, (valor, id, clave) => cy.obs(id, { [clave]: valor }).then(() => valor))

// Texto de un elemento si existe (sin fallar si no aparece); sirve para registrar qué mostró la interfaz
Cypress.Commands.add('textoSiExiste', (selector, espera = 1500) => {
  cy.wait(espera)
  return cy.get('body').then(($b) => {
    const el = $b.find(selector)
    return el.length ? el.first().text().trim() : null
  })
})
