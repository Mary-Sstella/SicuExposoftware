// Se carga con `node -r` SOLO al levantar el backend de pruebas: desplaza el reloj a un día hábil
// (RELOJ_OFFSET_MS) sin tocar la lógica del backend. El tiempo sigue avanzando normalmente.
const OFFSET = Number(process.env.RELOJ_OFFSET_MS || 0)
const DateReal = Date

class DateFijo extends DateReal {
  constructor(...args) {
    if (args.length) super(...args)
    else super(DateReal.now() + OFFSET)
  }
  static now() { return DateReal.now() + OFFSET }
}

global.Date = DateFijo
