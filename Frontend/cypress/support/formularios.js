// Llena los pasos 1 y 2 del formulario de inscripción y marca los días del paso 3
export const llenarInscripcion = ({ cedula, nombre = 'Andrea', dias = ['Lunes', 'Miércoles'], saltarCedula = false }) => {
  cy.get('[name=nombre]').type(nombre)
  cy.get('[name=apellidos]').type('Prueba Integración')
  if (!saltarCedula) cy.get('[name=cedula]').type(cedula)
  cy.get('[name=genero]').select('Femenino')
  cy.get('[name=carrera]').select('Ingeniería de Sistemas')
  cy.get('[data-cy=siguiente]').click()
  if (saltarCedula) return
  cy.get('[name=correo_institucional]').type(`est${cedula}@unicesar.edu.co`)
  cy.get('[name=correo_personal]').type(`est${cedula}@gmail.com`)
  cy.get('[name=lugar_origen]').type('Valledupar')
  cy.get('[name=lugar_residencia]').type('Valledupar')
  cy.get('[name=medio_transporte]').select('Bus')
  cy.get('[name=ocupacion_padres]').type('Docente')
  cy.get('[data-cy=siguiente]').click()
  dias.forEach((d) => cy.get(`[data-cy="dia-${d}"]`).click())
}

export const adjuntar = (campo, fixture) =>
  cy.get(`[data-cy=archivo-${campo}]`).selectFile(`cypress/fixtures/${fixture}`, { force: true })

// Estudiante: abre "Nueva reserva" y escribe la fecha en el selector
export const elegirFecha = (fecha) => {
  cy.contains('button', 'Nueva reserva').click()
  cy.get('[data-cy=fecha-reserva]').type(fecha)
}
