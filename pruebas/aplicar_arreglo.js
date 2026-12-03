// Aplica el arreglo del menu flotante movil. Uso (desde la raiz del repo): node pruebas/aplicar_arreglo.js
// Con --prueba solo muestra que cambiaria, sin escribir nada.
const fs = require('fs')
const path = require('path')
const dry = process.argv.includes('--prueba')
const F = 'Frontend/'
const cambios = [
  [F + 'index.html', 'initial-scale=1.0" />', 'initial-scale=1.0, viewport-fit=cover" />'],
  [F + 'src/shared/components/layout/BottomNav.tsx', 'fixed bottom-4 ', 'fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] '],
  [F + 'src/shared/components/layout/MainLayout.tsx', 'pb-24 md:pb-0', 'pb-32 md:pb-0'],
  [F + 'src/features/dashboard/pages/DashboardPage.tsx', 'pb-24 md:pb-8', 'pb-32 md:pb-8'],
  [F + 'src/features/dashboard/pages/DashboardPage.tsx', 'gap-6 mb-6">', 'gap-6 mb-8 md:mb-6">'],
]
for (const [file, antes, despues] of cambios) {
  const p = path.join(__dirname, '..', file)
  const s = fs.readFileSync(p, 'utf8')
  if (s.includes(despues)) { console.log('YA ARREGLADO ', file); continue }
  if (!s.includes(antes)) { console.log('NO ENCONTRADO', file, '->', antes); process.exitCode = 1; continue }
  if (!dry) fs.writeFileSync(p, s.replace(antes, despues))
  console.log((dry ? 'CAMBIARIA     ' : 'ARREGLADO     ') + file)
}
