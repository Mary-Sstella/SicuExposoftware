# Diapositiva de ejemplo: pruebas de integración (un solo caso). Uso: python generar_diapositiva_ejemplo.py
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN

AZUL = RGBColor(0x0B, 0x4F, 0x8A); GRIS = RGBColor(0x59, 0x59, 0x59); NEGRO = RGBColor(0x20, 0x20, 0x20)
prs = Presentation(); prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
s = prs.slides.add_slide(prs.slide_layouts[6])

def texto(x, y, w, h, parrafos):
    tf = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    tf.word_wrap = True
    for i, (t, tam, neg, cur, col, al) in enumerate(parrafos):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = al; p.space_after = Pt(4)
        r = p.add_run(); r.text = t; f = r.font
        f.name = 'Calibri'; f.size = Pt(tam); f.bold = neg; f.italic = cur; f.color.rgb = col
    return tf

L = PP_ALIGN.LEFT
texto(0.9, 0.55, 9, 1.0, [('Pruebas de integración', 44, False, False, RGBColor(0, 0, 0), L)])
texto(0.9, 1.5, 10, 0.5, [('Integración incremental: RegistrarDatos() → CrearInscripcion()', 18, True, False, AZUL, L)])

# imagen del caso (izquierda) y su pie de figura
s.shapes.add_picture('integracion_3-7.png', Inches(0.9), Inches(2.4), width=Inches(7.2))
texto(0.9, 4.2, 7.2, 0.5, [('Integración (3-7): RegistrarDatos() – CrearInscripcion(), 2 de 2 casos aprobados', 12, False, True, GRIS, PP_ALIGN.CENTER)])

# texto (derecha): encabezado azul + viñetas
def seccion(y, titulo, items):
    texto(8.6, y, 4.3, 0.4, [(titulo, 18, True, False, AZUL, L)])
    return texto(8.6, y + 0.4, 4.3, 0.2 + 0.55 * len(items), [('•  ' + t, 14, False, False, NEGRO, L) for t in items])

seccion(2.3, 'Casos de prueba', ['17 casos de integración incremental ascendente.', 'Ejemplo: integración (3-7), casos CI-01 y CI-02.'])
seccion(3.9, 'Ejecución', ['Cypress sobre interfaz, API y base de datos.'])
seccion(4.9, 'Evaluación: 2 de 2 casos aprobados', ['CI-01: inscripción con documentos válidos queda PENDIENTE.', 'CI-02: documento no permitido o mayor a 5 MB se rechaza.'])

prs.save('diapositiva_ejemplo_integracion.pptx')
print('OK')
