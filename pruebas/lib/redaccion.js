// Textos para el Word, construidos solo con datos de resultados.json.
const LISTAS = ['genero', 'carrera', 'medio_transporte', 'dias_semana'];

// Campo bajo prueba de un caso no válido, tomado de su descripción ("[Clase 41] genero con ...")
const campoProbado = (r) => r.descripcion.replace(/^\[[^\]]*\]\s*/, '').replace(/^Valor límite: /, '').split(' ')[0];

const condicion = (r) => {
  let c = r.descripcion.replace(/^\[[^\]]*\]\s*/, '').split(';')[0]
    .replace(/^Valor límite: /, '').replace(/\s*\(uno por [^)]*\)/, '').replace(/\.$/, '').trim();
  const campo = campoProbado(r);
  if (LISTAS.includes(campo)) c += ` ("${r.request.campos[campo].valor}")`;
  return c;
};

const causa500 = (e) => (e.codigo === 'P2000'
  ? 'Prisma lanzó el error P2000 porque el valor supera el tamaño de la columna'
  : `Prisma lanzó ${e.tipo} porque el campo obligatorio no fue enviado (${e.detalle})`);

const textoResultado = (r) => {
  const st = `status ${r.status} ${r.statusTexto}`;
  const msg = r.body && r.body.msg;
  if (r.tipo === 'valido') {
    if (r.status === 201 && r.veredicto === 'Exitoso') {
      return `Exitoso. El sistema registró la inscripción con estado PENDIENTE y fecha de solicitud automática (${st}, id_inscripcion ${r.body.id_inscripcion}); se verificó en la base de datos que el registro existe con estado PENDIENTE. Resultado: Ok`;
    }
    const bytes = Object.values(r.request.archivos).map((a) => a.bytes);
    return `Fallido. El sistema rechazó la solicitud (${st}) con el mensaje "${msg}", aunque los archivos pesan ${bytes[0]} bytes, tamaño dentro del máximo de 5 MB; no se creó el registro. Resultado: Error`;
  }
  if (r.status >= 400 && r.status < 500 && r.veredicto === 'Exitoso') {
    return `Exitoso. El sistema rechazó la solicitud (${st}) con el mensaje "${msg}" y no creó el registro en la base de datos. Resultado: Error`;
  }
  if (r.status === 500) {
    return `Fallido. El sistema no registró la inscripción, pero respondió con ${st} y el mensaje genérico "${msg}" en lugar de un mensaje de validación; ${causa500(r.errorServidor)}. Resultado: Error`;
  }
  if (r.status === 201) {
    return `Fallido. El sistema registró la inscripción con estado PENDIENTE (${st}, id_inscripcion ${r.body.id_inscripcion}) aunque el caso envía ${condicion(r)}; el backend no valida este campo. Resultado: Ok`;
  }
  return `${r.veredicto}. Respuesta: ${st}${msg ? ` – "${msg}"` : ''}.`;
};

const lista = (rs) => rs.map((r) => r.id).join(', ');

const observaciones = (resultados) => {
  const ok = resultados.filter((r) => r.veredicto === 'Exitoso');
  const f = resultados.filter((r) => r.veredicto === 'Fallido');
  const de = (fn) => resultados.filter(fn);
  const validosOk = de((r) => r.tipo === 'valido' && r.veredicto === 'Exitoso');
  const largo = de((r) => r.status === 500 && r.errorServidor.codigo === 'P2000');
  const faltan = de((r) => r.status === 500 && r.errorServidor.codigo !== 'P2000');
  const invalidos201 = de((r) => r.tipo === 'invalido' && r.status === 201);
  const vacios = invalidos201.filter((r) => Object.values(r.request.campos).some((c) => c.enviado && c.valor === ''));
  const fueraLista = invalidos201.filter((r) => !vacios.includes(r));
  const limite5 = de((r) => r.tipo === 'valido' && r.status === 400);
  const rechazosOk = de((r) => r.tipo === 'invalido' && r.veredicto === 'Exitoso');
  const huerfanos = de((r) => r.status >= 400 && r.subidasStorageSimulado.length > 0);
  return [
    `[BORRADOR – pendiente de revisión] Se ejecutaron los 62 casos de prueba el ${resultados[0].fecha} con Postman/Newman contra el endpoint POST /sicu/inscripciones (backend del proyecto ejecutado en local, base de datos PostgreSQL de pruebas en Docker y almacenamiento de archivos simulado). Resultado global: ${ok.length} casos Exitoso y ${f.length} casos Fallido.`,
    `Validaciones que funcionan: ${validosOk.length} casos válidos (${lista(validosOk)}) registraron la inscripción con estado PENDIENTE y fecha automática. El sistema rechaza correctamente la cédula duplicada (status 409, "La cédula ya tiene una solicitud registrada"), los archivos con formato distinto de PDF/PNG (status 400) y los archivos de más de 5 MB (status 400, "El archivo no debe superar 5MB"): ${lista(rechazosOk)}.`,
    `Comportamientos inesperados: (1) Longitudes máximas sin validar: los valores que superan el tamaño de la columna producen el error P2000 de Prisma y la API responde 500 "Error interno del servidor" en lugar de un mensaje de validación (${lista(largo)}). (2) Campos obligatorios no enviados: la API responde 500 por PrismaClientValidationError (${lista(faltan)}). (3) Cadenas vacías aceptadas: los campos obligatorios con 0 caracteres se registraron con status 201 (${lista(vacios)}). (4) Valores fuera de las listas aceptados con status 201: ${fueraLista.map((r) => `${r.id} (${campoProbado(r)} = "${r.request.campos[campoProbado(r)].valor}")`).join(', ')}. (5) Límite de 5 MB: los archivos de exactamente 5242880 bytes se rechazan con status 400 (${lista(limite5)}), porque multer/busboy da por superado el límite al alcanzarlo. (6) Los archivos se suben al almacenamiento antes de insertar el registro, por lo que en ${huerfanos.length} casos rechazados con 409 o 500 los dos archivos quedaron subidos sin inscripción asociada. Además, el backend no valida el formato ni el dominio del correo institucional ni que la cédula tenga solo dígitos; esas reglas solo existen en el formulario del frontend y el endpoint es público.`,
  ];
};

const conceptoFinal = (resultados) => {
  const f = resultados.filter((r) => r.veredicto === 'Fallido').length;
  return [
    `[BORRADOR – pendiente de revisión] El método createInscripcion cumple el flujo principal: con datos válidos registra la inscripción con estado PENDIENTE y fecha de solicitud automática, y controla la cédula duplicada, el formato de archivo y el tamaño máximo de archivo. Sin embargo, ${f} de los 62 casos fallaron porque el backend no aplica las reglas de obligatoriedad, longitud y listas de opciones definidas en el análisis de clases de equivalencia y valores límite. Concepto: no aprobado; requiere corrección y una nueva ejecución de las pruebas.`,
    'Recomendaciones: agregar validación de entrada en el backend para esta ruta (el proyecto ya usa express-validator en otros módulos) que devuelva 400 con mensajes claros para campos obligatorios, longitudes máximas, listas de opciones, cédula numérica y correo @unicesar.edu.co; validar los datos antes de subir los archivos o eliminarlos si la inserción falla; y definir si el límite de 5 MB es inclusivo para ajustar MAX_SIZE en consecuencia.',
  ];
};

module.exports = { textoResultado, observaciones, conceptoFinal };
