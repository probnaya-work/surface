"""Rebuild the two offline guide assets with ReportLab 4.4.10.
Run only after editing this artwork. Serving the site needs no Python tooling.
"""
import base64
import math
from io import BytesIO
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parents[1]
W, H = A4
X, END = 43, W - 43
INK, BLUE, RED = '#101115', '#123AEA', '#FE3519'
PAPER, MID, RULE = '#F7F3E9', '#494B50', '#B4B5B8'


def diagram(c, pair):
    """Schematic of the trim edges and of the continuous colour thread."""
    sheets = 2 if pair else 3
    w = 115 if pair else 82
    h = w * 1.4
    top = 255 + h / 2
    left = X + (246 - sheets * w) / 2
    for i in range(sheets):
        x = left + i * w
        negative = not pair and i == 1
        c.saveState()
        box = c.beginPath()
        box.rect(x, top - h, w, h)
        c.setFillColor(HexColor(BLUE if negative else PAPER))
        c.drawPath(box, fill=1, stroke=0)
        c.clipPath(box, fill=0, stroke=0)
        c.setLineWidth(.44 if pair else .33)
        c.setStrokeColor(HexColor(PAPER if negative else (BLUE if pair and i else INK)))
        for row in range(25):
            p = c.beginPath()
            v = row / 24 - .5
            for sample in range(101):
                u = sample / 100
                t = u + i
                y = 255 + h * (.125 * math.sin(t * math.tau) +
                               .405 * v * math.cos(t * math.pi) +
                               .085 * (v * v - .5) * math.sin(t * math.pi))
                (p.lineTo if sample else p.moveTo)(x + u * w, y)
            c.drawPath(p)
        c.setStrokeColor(HexColor(RED))
        c.setLineWidth(h * .051)
        def thread(t):
            return 255 - h * .21 * math.sin(math.pi * t)
        p = c.beginPath()
        for sample in range(101):
            u = sample / 100
            (p.lineTo if sample else p.moveTo)(x + u * w, thread(i + u))
        c.drawPath(p)
        c.setFillColor(HexColor(PAPER if negative else INK))
        c.setFont('Courier-Bold', 7)
        c.drawString(x + 7, top - 13, f'0{i + 1}')
        c.restoreState()
        c.setStrokeColor(HexColor(RULE))
        c.setLineWidth(.4)
        c.rect(x, top - h, w, h)


def guide(pair):
    destination = BytesIO()
    mode = 'Together' if pair else 'Solo'
    count = 'two' if pair else 'three'
    c = canvas.Canvas(destination, pagesize=A4, invariant=1, pageCompression=1)
    c.setTitle(f'Frame 37 / {mode} / Printing guide')
    c.setAuthor('PROBNAYA')

    def line(y, colour=RULE):
        c.setStrokeColor(HexColor(colour))
        c.setLineWidth(.55)
        c.line(X, H - y, END, H - y)

    def label(x, y, text, size=11, font='Helvetica', colour=INK, right=False):
        c.setFont(font, size)
        c.setFillColor(HexColor(colour))
        if not right:
            assert x + c.stringWidth(text, font, size) <= END + .2, text
        (c.drawRightString if right else c.drawString)(x, H - y, text)

    def section(y, number, heading, body):
        line(y)
        label(X, y + 23, number, 9.5, 'Courier', BLUE)
        label(X + 31, y + 23, heading, 12, 'Helvetica-Bold')
        for n, text in enumerate(body):
            label(X + 164, y + 23 + 16 * n, text, 11.5)

    label(X, 46, 'PROBNAYA', 14, 'Helvetica-Bold')
    label(END, 46, 'FRAME 37    /    ' + mode.upper(), 10, 'Courier', right=True)
    line(61, INK)
    label(X, 112, 'Printing guide', 41, 'Times-Italic')
    label(END, 111, '50 × 70 cm per print', 12, 'Helvetica', right=True)
    label(X, 141, f'Give the print shop the {count} numbered files in the Print PDFs folder.', 14)
    label(X, 160, 'Use Preview.png to check the arrangement and Frame 37.html to explore the work.', 11, colour=MID)

    c.saveState()
    c.translate(0, H - 530)
    diagram(c, pair)
    c.restoreState()

    rx = X + 272
    label(rx, 218, 'HANGING ORDER   /   LEFT TO RIGHT', 9.5, 'Courier', BLUE)
    label(rx, 244, '01  Left     02  Right' if pair else '01  Trace     02  Crossing     03  Return', 12, 'Helvetica-Bold')
    lines = ([
        'Align the top edges and bring the trimmed',
        'inner edges together. The coloured thread',
        'should meet at the centre of the pair.',
        'Allow 100 × 70 cm before framing.'
    ] if pair else [
        'Hang all three prints at the same height.',
        'Keep the gaps narrow and equal so the',
        'eye can follow the thread across the set.',
        'Allow 150 × 70 cm plus the gaps.'
    ])
    for n, text in enumerate(lines):
        label(rx, 273 + 16 * n, text, 11.5)
    label(X + 8, 382, 'HANGING DIAGRAM', 8, 'Courier', MID)

    section(404, '01', 'Size and trim', [
        'Print at actual size (100%) with page fitting off.',
        'Each PDF measures 506 × 706 mm including 3 mm bleed',
        'on every edge. Trim to the 500 × 700 mm TrimBox.',
        'Cut 3 mm from each side. Do not add a white border.'
    ])
    section(507, '02', 'Paper', [
        'We suggest smooth, matte white paper, 200 to 250 g/m².',
        'A fine surface keeps the smallest silhouettes clear.',
        'Use the same stock for the whole set.'
    ])
    section(595, '03', 'Colour and detail', [
        'Keep the vector artwork and honour the embedded sRGB',
        'profile. Turn off automatic sharpening and colour correction.',
        'Ask for a small proof at 100% to check the fine lines and',
        'the coloured thread before printing the full set.'
    ])
    section(698, '04', 'Framing', [
        'Keep the full printed area visible. A wide mount or frame lip',
        'can hide the edge of the thread. Check the alignment with',
        'the prints side by side before mounting.'
    ])
    line(786, INK)
    label(X, 809, 'probnaya.work', 10)
    label(END, 809, mode.upper() + '    /    PRINTING GUIDE     1 / 1', 9, 'Courier', right=True)
    c.showPage()
    c.save()
    return base64.b64encode(destination.getvalue()).decode('ascii')


if __name__ == '__main__':
    source = """// Generated by scripts/frame-37-guides.py. Both PDFs travel with the offline studio.
function frame37PrintingGuide(pair) {
  const encoded = pair
    ? '%s'
    : '%s';
  const data = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
  return new Blob([data], {type: 'application/pdf'});
}
""" % (guide(True), guide(False))
    (ROOT / 'frame-37' / 'printing-guides.js').write_text(source, encoding='ascii')
