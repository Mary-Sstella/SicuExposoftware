import { defineConfig } from 'cypress'
import path from 'path'
import { tareasDb } from './cypress/plugins/db.js'
import { iniciarStorageSimulado, tareasStorage, generarVideoQr, tareasObservaciones } from './cypress/plugins/entorno.js'
import { QR_CODIGO } from './cypress/support/datos.js'

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:5173',
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    defaultCommandTimeout: 10000,
    requestTimeout: 10000,
    responseTimeout: 20000,
    expose: { apiUrl: 'http://localhost:3999/sicu' },
    async setupNodeEvents(on) {
      iniciarStorageSimulado()
      const videoQr = await generarVideoQr(QR_CODIGO, path.resolve('cypress/fixtures/camara-qr.y4m'))
      on('task', { ...tareasDb, ...tareasStorage, ...tareasObservaciones(path.resolve('cypress/reports/observaciones.json')) })
      // Cámara falsa: Chrome usa el video con el QR en lugar de la webcam
      on('before:browser:launch', (browser, opciones) => {
        if (browser.family === 'chromium' && browser.name !== 'electron') {
          opciones.args.push('--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
            `--use-file-for-fake-video-capture=${videoQr}`)
        }
        return opciones
      })
    },
  },
  viewportWidth: 1366,
  viewportHeight: 768,
  video: true,
  trashAssetsBeforeRuns: false, // se corre un spec por invocación; la limpieza la hace ejecutar-integracion.mjs
  screenshotOnRunFailure: true,
  reporter: 'mochawesome',
  reporterOptions: { reportDir: 'cypress/reports/mochawesome', overwrite: false, html: false, json: true },
})
