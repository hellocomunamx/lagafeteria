"""
Genera los formatos de gafete gratis de /formatos-de-gafetes (PDF con campos
llenables y Word editable) y sus vistas previas.

    python3 scripts/formatos/generar.py

Requiere reportlab, pypdf, python-docx y Pillow; para las vistas previas,
pdftoppm y LibreOffice (soffice). Escribe en public/formatos/.

Regla de marca (pedido de Gloria, 16 dic 2026): el gafete va limpio. La marca
de LaGafetería solo va en lo que se recorta (márgenes de la hoja).
"""

import io
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, NumberObject, BooleanObject
from reportlab.lib.colors import HexColor, white, transparent
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT, WD_ROW_HEIGHT_RULE
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Mm, Pt, RGBColor

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SALIDA = os.path.join(RAIZ, "public", "formatos")
LOGO = os.path.join(RAIZ, "public", "marca", "lagafeteria-horizontal-color.png")

SITIO = "lagafeteria.com"
URL_COTIZAR = "https://lagafeteria.com/cotizar"
URL_FORMATOS = "https://lagafeteria.com/formatos-de-gafetes"

TINTA = "#1B1F3B"
ROJO = "#E63B2E"
GRIS = "#5C6178"
GRIS_CLARO = "#9AA0B4"
BANDA = "#E9EBF1"
OSCURO = "#2E3243"

HOJA_W, HOJA_H = 215.9, 279.4  # carta, en mm

FORMATOS = {
    "gafete-vertical": {
        "titulo": "Gafete vertical con foto",
        "ancho": 54.0, "alto": 85.6, "cols": 3, "filas": 3,
    },
    "gafete-horizontal": {
        "titulo": "Gafete horizontal con foto",
        "ancho": 85.6, "alto": 54.0, "cols": 2, "filas": 4,
    },
    "gafete-hola-soy": {
        "titulo": "Gafete «Hola, soy» para eventos",
        "ancho": 85.6, "alto": 54.0, "cols": 2, "filas": 4,
    },
}


def rejilla(f):
    gw, gh = f["ancho"] * f["cols"], f["alto"] * f["filas"]
    return (HOJA_W - gw) / 2, (HOJA_H - gh) / 2, gw, gh


# ---------------------------------------------------------------- PDF

MUESTRA = {
    "empresa": ["TU EMPRESA"] * 9,
    "nombre": ["Ana López", "Luis Ramírez", "Sofía Torres", "Carlos Méndez", "Valeria Ruiz",
               "Jorge Castillo", "Mariana Soto", "Diego Herrera", "Paola Navarro"],
    "puesto": ["Ventas", "Almacén", "Recepción", "Seguridad", "Caja", "Cocina", "Limpieza", "Gerencia", "Atención a clientes"],
    "numero": ["0127", "0214", "0309", "0341", "0388", "0402", "0415", "0433", "0450"],
    "vigencia": ["12/2027"] * 9,
    "evento": ["Congreso Norte 2027"] * 9,
}


class Hoja:
    """Ayuda a dibujar en mm con el origen arriba a la izquierda."""

    def __init__(self, c, muestra=False):
        self.c = c
        self.muestra = muestra

    def y(self, y):
        return (HOJA_H - y) * mm

    def rect(self, x, y, w, h, fill=None, stroke=None, ancho=0.5, dash=None):
        c = self.c
        c.saveState()
        if fill:
            c.setFillColor(HexColor(fill))
        if stroke:
            c.setStrokeColor(HexColor(stroke))
            c.setLineWidth(ancho)
        if dash:
            c.setDash(*dash)
        c.rect(x * mm, self.y(y + h), w * mm, h * mm, fill=1 if fill else 0, stroke=1 if stroke else 0)
        c.restoreState()

    def linea(self, x1, y1, x2, y2, color=GRIS_CLARO, ancho=0.4, dash=None):
        c = self.c
        c.saveState()
        c.setStrokeColor(HexColor(color))
        c.setLineWidth(ancho)
        if dash:
            c.setDash(*dash)
        c.line(x1 * mm, self.y(y1), x2 * mm, self.y(y2))
        c.restoreState()

    def texto(self, x, y, s, size=6, color=GRIS, fuente="Helvetica", alin="izq"):
        c = self.c
        c.saveState()
        c.setFillColor(HexColor(color))
        c.setFont(fuente, size)
        if alin == "centro":
            c.drawCentredString(x * mm, self.y(y), s)
        elif alin == "der":
            c.drawRightString(x * mm, self.y(y), s)
        else:
            c.drawString(x * mm, self.y(y), s)
        c.restoreState()

    def campo(self, nombre, x, y, w, h, size=9, negrita=True, color=TINTA, tooltip=None, centro=False):
        if self.muestra:
            # Solo para la vista previa del sitio: se ve lleno, como quedará.
            clave, n = nombre.rsplit("_", 1)
            fuente = "Helvetica-Bold" if negrita else "Helvetica"
            if centro:
                self.texto(x + w / 2, y + h - 1.4, MUESTRA[clave][int(n) - 1], size, color, fuente, "centro")
            else:
                self.texto(x + 0.6, y + h - 1.4, MUESTRA[clave][int(n) - 1], size, color, fuente)
            return
        self.c.acroForm.textfield(
            name=nombre, tooltip=tooltip or nombre, value="",
            x=x * mm, y=self.y(y + h), width=w * mm, height=h * mm,
            fontName="Helvetica-Bold" if negrita else "Helvetica", fontSize=size,
            textColor=HexColor(color), fillColor=transparent, borderWidth=0,
            borderColor=transparent, forceBorder=False, maxlen=60,
        )


def foto(h, x, y, w, alto):
    h.rect(x, y, w, alto, fill="#F6F7FA", stroke=GRIS_CLARO, ancho=0.5, dash=(2, 1.5))
    h.texto(x + w / 2, y + alto / 2 + 1, "Pega aquí", 6, GRIS_CLARO, alin="centro")
    h.texto(x + w / 2, y + alto / 2 + 3.6, "la foto", 6, GRIS_CLARO, alin="centro")


def renglon(h, nombre, x, y, w, etiqueta, size=9, negrita=True, tooltip=None, centro=False):
    """Campo llenable con línea para escribir a mano y su etiqueta abajo."""
    h.campo(nombre, x, y, w, 5.6, size, negrita, tooltip=tooltip, centro=centro)
    h.linea(x, y + 6, x + w, y + 6, GRIS_CLARO, 0.4)
    h.texto(x, y + 8.4, etiqueta, 5, GRIS_CLARO)


def gafete_vertical(h, n, x, y):
    h.rect(x, y, 54, 14, fill=BANDA)
    h.campo(f"empresa_{n}", x + 3, y + 4.2, 48, 5.6, 8.5, tooltip="Nombre de tu empresa", centro=True)
    h.rect(x, y + 82, 54, 3.6, fill=BANDA)
    foto(h, x + 16, y + 17, 22, 28)
    renglon(h, f"nombre_{n}", x + 5, y + 47.5, 44, "Nombre", 9.5, tooltip="Nombre", centro=True)
    renglon(h, f"puesto_{n}", x + 5, y + 58.5, 44, "Puesto", 8, False, tooltip="Puesto")
    renglon(h, f"numero_{n}", x + 5, y + 69.5, 20, "No. de empleado", 7.5, False, tooltip="Número de empleado")
    renglon(h, f"vigencia_{n}", x + 29, y + 69.5, 20, "Vigencia", 7.5, False, tooltip="Vigencia")


def gafete_horizontal(h, n, x, y):
    h.rect(x, y, 85.6, 12, fill=BANDA)
    h.campo(f"empresa_{n}", x + 5, y + 3.2, 75.6, 5.6, 8.5, tooltip="Nombre de tu empresa", centro=True)
    h.rect(x, y + 50.6, 85.6, 3.4, fill=BANDA)
    foto(h, x + 5, y + 16, 21, 28)
    renglon(h, f"nombre_{n}", x + 31, y + 15.5, 49.6, "Nombre", 9.5, tooltip="Nombre")
    renglon(h, f"puesto_{n}", x + 31, y + 26.5, 49.6, "Puesto", 8, False, tooltip="Puesto")
    renglon(h, f"numero_{n}", x + 31, y + 37.5, 23, "No. de empleado", 7.5, False, tooltip="Número de empleado")
    renglon(h, f"vigencia_{n}", x + 57.6, y + 37.5, 23, "Vigencia", 7.5, False, tooltip="Vigencia")


def gafete_hola(h, n, x, y):
    h.rect(x, y, 85.6, 15, fill=OSCURO)
    h.texto(x + 42.8, y + 10.2, "HOLA, SOY", 15, "#FFFFFF", "Helvetica-Bold", "centro")
    h.campo(f"nombre_{n}", x + 6, y + 21, 73.6, 13, 22, tooltip="Tu nombre", centro=True)
    h.linea(x + 8, y + 35, x + 77.6, y + 35, GRIS_CLARO, 0.5)
    h.campo(f"evento_{n}", x + 6, y + 38.5, 73.6, 5.6, 8, False, color=GRIS, tooltip="Empresa o evento", centro=True)
    h.rect(x, y + 50, 85.6, 4, fill=OSCURO)


DIBUJOS = {
    "gafete-vertical": gafete_vertical,
    "gafete-horizontal": gafete_horizontal,
    "gafete-hola-soy": gafete_hola,
}


def marcas_de_corte(h, f):
    x0, y0, gw, gh = rejilla(f)
    dash = (2.2, 1.6)
    for i in range(f["cols"] + 1):
        x = x0 + i * f["ancho"]
        h.linea(x, y0, x, y0 + gh, GRIS_CLARO, 0.45, dash)
        h.linea(x, y0 - 1.2, x, y0 - 3.6, TINTA, 0.3)
        h.linea(x, y0 + gh + 1.2, x, y0 + gh + 3.6, TINTA, 0.3)
    for j in range(f["filas"] + 1):
        y = y0 + j * f["alto"]
        h.linea(x0, y, x0 + gw, y, GRIS_CLARO, 0.45, dash)
        h.linea(x0 - 1.2, y, x0 - 4.5, y, TINTA, 0.3)
        h.linea(x0 + gw + 1.2, y, x0 + gw + 4.5, y, TINTA, 0.3)


def margenes_con_marca(h, f, medida):
    """La marca va solo aquí: en la orilla de la hoja, que se recorta."""
    x0, y0, gw, gh = rejilla(f)
    c = h.c
    alto_logo = 6.0 if y0 > 20 else 4.6
    ancho_logo = alto_logo * 600 / 166
    top = max(3.2, y0 - 4.5 - alto_logo - 2.5) if y0 > 20 else 2.2
    c.drawImage(LOGO, x0 * mm, h.y(top + alto_logo), ancho_logo * mm, alto_logo * mm, mask="auto")
    base = top + alto_logo - 1.1
    h.texto(x0 + gw, base - (2.6 if y0 > 20 else 2.2), f"Formato gratis · {f['titulo']}", 7 if y0 > 20 else 6, TINTA, "Helvetica-Bold", "der")
    h.texto(x0 + gw, base, f"Tamaño estándar CR80 ({medida}) · {SITIO}/formatos-de-gafetes", 6 if y0 > 20 else 5.2, GRIS, alin="der")
    c.linkURL(URL_FORMATOS, (x0 * mm, h.y(top + alto_logo), (x0 + ancho_logo) * mm, h.y(top)), relative=0)

    pie = y0 + gh + (8.5 if y0 > 20 else 5.6)
    t1 = "Recorta por la línea punteada. Imprime al 100 % («tamaño real»), sin ajustar a la página."
    t2 = "¿Los quieres en PVC, rígidos como tarjeta de banco y con tu logo a todo color? Cotízalos en línea en lagafeteria.com/cotizar"
    s = 6.4 if y0 > 20 else 5.2
    h.texto(HOJA_W / 2, pie, t1, s, GRIS, alin="centro")
    h.texto(HOJA_W / 2, pie + s * 0.42, t2, s, ROJO, "Helvetica-Bold", "centro")
    w2 = c.stringWidth(t2, "Helvetica-Bold", s) / mm
    c.linkURL(URL_COTIZAR, ((HOJA_W - w2) / 2 * mm, h.y(pie + s * 0.42 + 0.8), (HOJA_W + w2) / 2 * mm, h.y(pie + s * 0.42 - 2.4)), relative=0)


def medida_texto(f):
    a, b = f["ancho"] / 10, f["alto"] / 10
    fmt = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")
    return f"{fmt(a)} × {fmt(b)} cm"


def generar_pdf(clave, f, ruta, muestra=False):
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    c.setTitle(f"{f['titulo']} · formato gratis para imprimir")
    c.setAuthor("LaGafetería")
    c.setSubject("Formato de gafete CR80 para imprimir, con campos para llenar en pantalla")
    c.setKeywords("formato de gafete, gafete para imprimir, plantilla de gafete, CR80")
    h = Hoja(c, muestra)
    x0, y0, _, _ = rejilla(f)
    n = 1
    for j in range(f["filas"]):
        for i in range(f["cols"]):
            DIBUJOS[clave](h, n, x0 + i * f["ancho"], y0 + j * f["alto"])
            n += 1
    marcas_de_corte(h, f)
    margenes_con_marca(h, f, medida_texto(f))
    c.showPage()
    c.save()

    # Centrar los campos de nombre y empresa, y pedir que el visor dibuje lo escrito.
    lector = PdfReader(io.BytesIO(buf.getvalue()))
    if muestra:
        with open(ruta, "wb") as fh:
            fh.write(buf.getvalue())
        return
    escritor = PdfWriter()
    escritor.append(lector)
    for pagina in escritor.pages:
        for a in pagina.get("/Annots", []) or []:
            a = a.get_object()
            nombre = str(a.get("/T", ""))
            if nombre.startswith(("empresa_", "evento_")) or (nombre.startswith("nombre_") and clave != "gafete-horizontal"):
                a[NameObject("/Q")] = NumberObject(1)
    escritor._root_object["/AcroForm"][NameObject("/NeedAppearances")] = BooleanObject(True)
    escritor.add_metadata({"/Title": f"{f['titulo']} · formato gratis para imprimir", "/Author": "LaGafetería"})
    with open(ruta, "wb") as fh:
        escritor.write(fh)


# ---------------------------------------------------------------- Word

def placeholder_foto(ruta):
    w, h = 660, 840  # 22 × 28 mm a 762 dpi aprox.: nítido al imprimir
    im = Image.new("RGB", (w, h), "#F6F7FA")
    d = ImageDraw.Draw(im)
    for i in range(0, w, 28):
        d.line([(i, 2), (min(i + 16, w), 2)], fill=GRIS_CLARO, width=4)
        d.line([(i, h - 3), (min(i + 16, w), h - 3)], fill=GRIS_CLARO, width=4)
    for i in range(0, h, 28):
        d.line([(2, i), (2, min(i + 16, h))], fill=GRIS_CLARO, width=4)
        d.line([(w - 3, i), (w - 3, min(i + 16, h))], fill=GRIS_CLARO, width=4)
    try:
        fuente = ImageFont.truetype("DejaVuSans.ttf", 56)
    except OSError:
        fuente = ImageFont.load_default()
    for k, t in enumerate(["Clic derecho:", "Cambiar", "imagen"]):
        bb = d.textbbox((0, 0), t, font=fuente)
        d.text(((w - (bb[2] - bb[0])) / 2, h / 2 - 100 + k * 70), t, fill=GRIS_CLARO, font=fuente)
    im.save(ruta, dpi=(762, 762))


def sombra(celda, color):
    tcPr = celda._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), color.lstrip("#"))
    tcPr.append(shd)


def bordes_tabla(tabla, valor="nil", color="9AA0B4", sz=4):
    tblPr = tabla._tbl.tblPr
    b = OxmlElement("w:tblBorders")
    for lado in ("top", "left", "bottom", "right", "insideH", "insideV"):
        e = OxmlElement(f"w:{lado}")
        e.set(qn("w:val"), valor)
        if valor != "nil":
            e.set(qn("w:sz"), str(sz))
            e.set(qn("w:space"), "0")
            e.set(qn("w:color"), color)
        b.append(e)
    tblPr.append(b)


def sin_margenes_tabla(tabla):
    tblPr = tabla._tbl.tblPr
    m = OxmlElement("w:tblCellMar")
    for lado in ("top", "left", "bottom", "right"):
        e = OxmlElement(f"w:{lado}")
        e.set(qn("w:w"), "0")
        e.set(qn("w:type"), "dxa")
        m.append(e)
    tblPr.append(m)
    lay = OxmlElement("w:tblLayout")
    lay.set(qn("w:type"), "fixed")
    tblPr.append(lay)
    ind = OxmlElement("w:tblInd")
    ind.set(qn("w:w"), "0")
    ind.set(qn("w:type"), "dxa")
    tblPr.append(ind)


def anchos(tabla, lista_mm):
    grid = tabla._tbl.tblGrid
    for k, gc in enumerate(grid.findall(qn("w:gridCol"))):
        gc.set(qn("w:w"), str(int(lista_mm[k] / 25.4 * 1440)))
    for fila in tabla.rows:
        for k, celda in enumerate(fila.cells):
            celda.width = Mm(lista_mm[k])


def alto(fila, mm_):
    fila.height = Mm(mm_)
    fila.height_rule = WD_ROW_HEIGHT_RULE.EXACTLY


def parrafo(celda, texto="", size=9, negrita=False, color=TINTA, alin=WD_ALIGN_PARAGRAPH.CENTER, nuevo=False):
    p = celda.add_paragraph() if nuevo else celda.paragraphs[0]
    p.alignment = alin
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.line_spacing = 1.0
    if texto:
        r = p.add_run(texto)
        r.font.size = Pt(size)
        r.font.bold = negrita
        r.font.name = "Arial"
        r.font.color.rgb = RGBColor.from_string(color.lstrip("#"))
    return p


def parrafo_minimo(p):
    """Párrafo final obligatorio de una celda o del documento: lo más chico posible."""
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.line_spacing = Pt(1)
    rPr = p._p.get_or_add_pPr()
    r = OxmlElement("w:rPr")
    sz = OxmlElement("w:sz")
    sz.set(qn("w:val"), "2")
    r.append(sz)
    rPr.append(r)


def vcentro(celda):
    celda.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def tarjeta_vertical(celda, img):
    t = celda.add_table(rows=7, cols=1)
    sin_margenes_tabla(t)
    bordes_tabla(t)
    anchos(t, [54])
    filas = [(14, "TU EMPRESA O LOGO", 9, True, TINTA), (33, None, 0, False, None),
             (9, "Nombre Apellido", 11, True, TINTA), (6.5, "Puesto", 9, False, GRIS),
             (7.5, "No. 0000 · Vigencia 12/2027", 7.5, False, GRIS), (9, "", 0, False, None),
             (3.6, "", 0, False, None)]
    for k, (a, txt, s, b, col) in enumerate(filas):
        alto(t.rows[k], a)
        cel = t.rows[k].cells[0]
        vcentro(cel)
        if k == 1:
            p = parrafo(cel)
            p.add_run().add_picture(img, width=Mm(22))
        elif txt:
            parrafo(cel, txt, s, b, col)
        else:
            parrafo_minimo(cel.paragraphs[0])
    sombra(t.rows[0].cells[0], BANDA)
    sombra(t.rows[6].cells[0], BANDA)


def tarjeta_horizontal(celda, img):
    t = celda.add_table(rows=6, cols=2)
    sin_margenes_tabla(t)
    bordes_tabla(t)
    anchos(t, [31, 54.6])
    for k, a in enumerate([12, 11, 9, 9, 8.5, 3.4]):
        alto(t.rows[k], a)
        for cel in t.rows[k].cells:
            vcentro(cel)
    banda = t.cell(0, 0).merge(t.cell(0, 1))
    parrafo(banda, "TU EMPRESA O LOGO", 9, True)
    sombra(banda, BANDA)
    pie = t.cell(5, 0).merge(t.cell(5, 1))
    parrafo_minimo(pie.paragraphs[0])
    sombra(pie, BANDA)
    f = t.cell(1, 0).merge(t.cell(4, 0))
    for p in f.paragraphs[1:]:
        p._p.getparent().remove(p._p)
    parrafo(f).add_run().add_picture(img, width=Mm(21))
    izq = WD_ALIGN_PARAGRAPH.LEFT
    parrafo(t.cell(1, 1), "Nombre Apellido", 11, True, alin=izq)
    parrafo(t.cell(2, 1), "Puesto", 9, False, GRIS, alin=izq)
    parrafo(t.cell(3, 1), "No. 0000 · Vigencia 12/2027", 7.5, False, GRIS, alin=izq)
    parrafo_minimo(t.cell(4, 1).paragraphs[0])


def tarjeta_hola(celda, _img):
    t = celda.add_table(rows=5, cols=1)
    sin_margenes_tabla(t)
    bordes_tabla(t)
    anchos(t, [85.6])
    for k, a in enumerate([15, 21, 7.5, 6, 3.6]):
        alto(t.rows[k], a)
        vcentro(t.rows[k].cells[0])
    parrafo(t.cell(0, 0), "HOLA, SOY", 16, True, "#FFFFFF")
    sombra(t.cell(0, 0), OSCURO)
    parrafo(t.cell(1, 0), "Tu nombre", 24, True)
    parrafo(t.cell(2, 0), "Empresa o evento", 9, False, GRIS)
    parrafo_minimo(t.cell(3, 0).paragraphs[0])
    parrafo_minimo(t.cell(4, 0).paragraphs[0])
    sombra(t.cell(4, 0), OSCURO)


TARJETAS = {
    "gafete-vertical": tarjeta_vertical,
    "gafete-horizontal": tarjeta_horizontal,
    "gafete-hola-soy": tarjeta_hola,
}


def hipervinculo(p, url, texto, size, color, negrita=False):
    parte = p.part
    rid = parte.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    h = OxmlElement("w:hyperlink")
    h.set(qn("r:id"), rid)
    r = OxmlElement("w:r")
    rPr = OxmlElement("w:rPr")
    for tag, val in (("w:rFonts", None), ("w:color", color.lstrip("#")), ("w:sz", str(int(size * 2)))):
        e = OxmlElement(tag)
        if tag == "w:rFonts":
            e.set(qn("w:ascii"), "Arial")
            e.set(qn("w:hAnsi"), "Arial")
        else:
            e.set(qn("w:val"), val)
        rPr.append(e)
    if negrita:
        rPr.append(OxmlElement("w:b"))
    r.append(rPr)
    t = OxmlElement("w:t")
    t.text = texto
    t.set(qn("xml:space"), "preserve")
    r.append(t)
    h.append(r)
    p._p.append(h)


def generar_docx(clave, f, ruta, img):
    x0, y0, gw, gh = rejilla(f)
    doc = Document()
    doc.core_properties.title = f"{f['titulo']} · formato gratis para imprimir"
    doc.core_properties.author = "LaGafetería"
    doc.core_properties.keywords = "formato de gafete, gafete en Word, plantilla de gafete, CR80"
    s = doc.sections[0]
    s.page_width, s.page_height = Mm(HOJA_W), Mm(HOJA_H)
    s.left_margin = s.right_margin = Mm(x0)
    # Un poco menos de margen que en el PDF: Word necesita un párrafo después de la tabla.
    s.top_margin = s.bottom_margin = Mm(y0 - 1.5)
    grande = y0 > 20
    s.header_distance = Mm(9 if grande else 2.5)
    s.footer_distance = Mm(9 if grande else 2.2)

    # Encabezado y pie: la marca, solo en la orilla que se recorta.
    hp = s.header.paragraphs[0]
    hp.paragraph_format.space_after = Pt(0)
    # Quitar los tabuladores del estilo Encabezado (centro y derecha) y alinear a la orilla del gafete.
    tabs = OxmlElement("w:tabs")
    for pos in ("4680", "9360"):
        t_ = OxmlElement("w:tab")
        t_.set(qn("w:val"), "clear")
        t_.set(qn("w:pos"), pos)
        tabs.append(t_)
    hp._p.get_or_add_pPr().append(tabs)  # ordenar_xml() lo acomoda en su lugar
    hp.paragraph_format.tab_stops.add_tab_stop(Mm(gw), WD_TAB_ALIGNMENT.RIGHT)
    hp.add_run().add_picture(LOGO, height=Mm(6 if grande else 4.4))
    r = hp.add_run(f"\tFormato gratis · {f['titulo']} · CR80 ({medida_texto(f)})")
    r.font.size = Pt(7 if grande else 6)
    r.font.name = "Arial"
    r.font.color.rgb = RGBColor.from_string(GRIS.lstrip("#"))

    fp = s.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    fp.paragraph_format.space_after = Pt(0)
    t = fp.add_run("Recorta por la línea punteada. Imprime al 100 % («tamaño real»). ")
    t.font.size = Pt(6.5 if grande else 5.5)
    t.font.name = "Arial"
    t.font.color.rgb = RGBColor.from_string(GRIS.lstrip("#"))
    hipervinculo(fp, URL_COTIZAR, "¿Los quieres en PVC, rígidos como tarjeta de banco? Cotízalos en línea en lagafeteria.com/cotizar",
                 6.5 if grande else 5.5, ROJO, True)

    tabla = doc.add_table(rows=f["filas"], cols=f["cols"])
    tabla.alignment = WD_TABLE_ALIGNMENT.CENTER
    sin_margenes_tabla(tabla)
    bordes_tabla(tabla, "dashed", "9AA0B4", 4)
    anchos(tabla, [f["ancho"]] * f["cols"])
    for fila in tabla.rows:
        alto(fila, f["alto"])
        # Que ninguna fila se parta entre páginas.
        trPr = fila._tr.get_or_add_trPr()
        cs = OxmlElement("w:cantSplit")
        trPr.append(cs)
        for celda in fila.cells:
            celda.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            p0 = celda.paragraphs[0]
            TARJETAS[clave](celda, img)
            # Párrafos obligatorios antes y después de la tabla anidada, lo más chicos posible.
            parrafo_minimo(p0)
            parrafo_minimo(celda.add_paragraph())
    parrafo_minimo(doc.paragraphs[-1] if doc.paragraphs else doc.add_paragraph())
    for parte in (doc.element, s.header._element, s.footer._element):
        ordenar_xml(parte)
    doc.save(ruta)


ORDEN = {
    "tblPr": ["tblStyle", "tblpPr", "tblOverlap", "bidiVisual", "tblStyleRowBandSize", "tblStyleColBandSize",
              "tblW", "jc", "tblCellSpacing", "tblInd", "tblBorders", "shd", "tblLayout", "tblCellMar", "tblLook"],
    "tcPr": ["cnfStyle", "tcW", "gridSpan", "hMerge", "vMerge", "tcBorders", "shd", "noWrap", "tcMar",
             "textDirection", "tcFitText", "vAlign", "hideMark"],
    "pPr": ["pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr",
            "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap",
            "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid",
            "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc", "textDirection",
            "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr", "sectPr", "pPrChange"],
    "rPr": ["rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline",
            "shadow", "emboss", "imprint", "noProof", "snapToGrid", "vanish", "webHidden", "color", "spacing",
            "w", "kern", "position", "sz", "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText",
            "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath"],
}


def ordenar_xml(raiz):
    """Word es estricto con el orden de las propiedades: las acomoda según el esquema."""
    W = qn("w:x")[:-1]
    for tag, orden in ORDEN.items():
        for el in raiz.iter(qn(f"w:{tag}")):
            hijos = list(el)
            pos = lambda e: orden.index(e.tag.replace(W, "")) if e.tag.replace(W, "") in orden else len(orden)
            hijos.sort(key=pos)
            for h in hijos:
                el.remove(h)
            for h in hijos:
                el.append(h)


# ---------------------------------------------------------------- vistas previas

def vista_previa(pdf, png, ancho=900):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-png", "-r", "150", "-singlefile", pdf, os.path.join(tmp, "p")], check=True)
        im = Image.open(os.path.join(tmp, "p.png")).convert("RGB")
        im.thumbnail((ancho, ancho * 2))
        im.save(png, optimize=True)


def main():
    os.makedirs(SALIDA, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        img = os.path.join(tmp, "foto.png")
        placeholder_foto(img)
        for clave, f in FORMATOS.items():
            pdf = os.path.join(SALIDA, f"formato-{clave}.pdf")
            docx = os.path.join(SALIDA, f"formato-{clave}.docx")
            generar_pdf(clave, f, pdf)
            generar_docx(clave, f, docx, img)
            ejemplo = os.path.join(tmp, f"ejemplo-{clave}.pdf")
            generar_pdf(clave, f, ejemplo, muestra=True)
            vista_previa(ejemplo, os.path.join(SALIDA, f"formato-{clave}.png"))
            if "--revisar-word" in sys.argv and shutil.which("soffice"):
                subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, docx], check=True, capture_output=True)
                vista_previa(os.path.join(tmp, f"formato-{clave}.pdf"), os.path.join(tmp, f"word-{clave}.png"))
                shutil.copy(os.path.join(tmp, f"word-{clave}.png"), os.path.join("/tmp", f"word-{clave}.png"))
            print("listo", clave)


if __name__ == "__main__":
    main()
