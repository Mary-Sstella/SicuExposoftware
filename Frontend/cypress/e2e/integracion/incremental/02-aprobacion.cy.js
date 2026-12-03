describe('Integración (3-8)(8-17) AprobarDatos() – RegistrarEstudiante()', () => {
  beforeEach(() => cy.task('db:reset'))

  const aprobar = (id) => {
    cy.intercept('PATCH', '**/inscripciones/*/estado').as('aprobar')
    cy.loginAdmin()
    cy.visit('/solicitudes')
    cy.get(`[data-cy=solicitud-${id}]`).should('contain', 'PENDIENTE').click()
    cy.get('[data-cy=aprobar]').click()
    cy.get('[data-cy=confirmar-modal]').click()
  }

  it('CI-03 – aprobar inscripción con cupo en los días solicitados', () => {
    const cedula = '1090000003'
    cy.task('seed:inscripcion', { cedula, dias_semana: 'Lunes,Miércoles' }).then((id) => {
      aprobar(id)
      cy.wait('@aprobar').its('response.statusCode').anotar('CI-03', 'status').should('eq', 200)
      cy.screenshot('CI-03-resultado')
    })

    cy.sql(`SELECT i.estado AS inscripcion, e.id_estudiante, u.rol, r.lunes, r.miercoles, r.martes
            FROM inscripciones i
            LEFT JOIN estudiante e ON e.numero_identificacion = i.cedula::bigint
            LEFT JOIN usuarios u ON u.id_estudiante = e.id_estudiante
            LEFT JOIN reservas r ON r.id_estudiante = e.id_estudiante
            WHERE i.cedula = $1`, [cedula]).anotar('CI-03', 'bd').then(([fila]) => {
      expect(fila.inscripcion).to.eq('APROBADO')
      expect(fila.id_estudiante, 'estudiante creado').to.not.be.null
      expect(fila.rol).to.eq('ESTUDIANTE')
      expect([fila.lunes, fila.miercoles, fila.martes], 'días aprobados lun/mié').to.deep.eq([true, true, false])
    })
  })

  it('CI-04 – aprobar inscripción sin cupo en ningún día', () => {
    const cedula = '1090000004'
    cy.task('config:cupos', 0)
    cy.task('seed:inscripcion', { cedula }).then((id) => {
      aprobar(id)
      cy.wait('@aprobar').its('response.statusCode').anotar('CI-04', 'status')
      cy.get('[data-cy=error-modal]').should('be.visible').invoke('text').anotar('CI-04', 'mensaje')
        .should('match', /cupo/i)
      cy.screenshot('CI-04-resultado')
    })

    cy.sql(`SELECT i.estado, (SELECT count(*)::int FROM estudiante WHERE numero_identificacion = $2) AS estudiantes
            FROM inscripciones i WHERE i.cedula = $1`, [cedula, Number(cedula)]).anotar('CI-04', 'bd').then(([fila]) => {
      expect(fila.estudiantes, 'no se crea el estudiante').to.eq(0)
      expect(fila.estado).to.eq('PENDIENTE')
    })
  })
})
