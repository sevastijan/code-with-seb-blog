"""Three small documents with known content: two columns with a header and footer, a table, and a web page with a menu."""
import pathlib
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph
from reportlab.lib.styles import getSampleStyleSheet
D = pathlib.Path("docs"); D.mkdir(exist_ok=True)
LEFT = ["Returns. Customers can return an item", "within 30 days after the delivery. The", "item must be unused. The refund is paid", "to the original account within five", "working days."]; RIGHT = ["Repairs. A repair takes up to 14 days.", "During this time, customers receive a", "replacement. For lamps, the customer", "pays the shipping, which costs 6 euros", "in every country."]
def columns(name, row_by_row):
    c = canvas.Canvas(str(D / name), pagesize=A4)
    for page in (1, 2):
        c.setFont("Helvetica", 8); c.drawString(60, 810, "Example Shop Ltd. - Internal handbook - Confidential"); c.setFont("Helvetica", 11)
        put = [(60, 760 - 16 * n, t) for n, t in enumerate(LEFT)], [(320, 760 - 16 * n, t) for n, t in enumerate(RIGHT)]
        for x, y, t in ([z for pair in zip(*put) for z in pair] if row_by_row else put[0] + put[1]): c.drawString(x, y, t)
        c.setFont("Helvetica", 8); c.drawString(280, 30, f"Page {page} of 2"); c.showPage()
    c.save()
columns("columns-a.pdf", False); columns("columns-b.pdf", True)
ROWS = [["Country", "Standard", "Express", "Free from"], ["Poland", "3 EUR", "9 EUR", "40 EUR"], ["Germany", "5 EUR", "12 EUR", "60 EUR"], ["Spain", "7 EUR", "", "80 EUR"], ["Norway", "14 EUR", "29 EUR", ""]]
t = Table(ROWS, colWidths=[100] * 4); t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), .5, "black")])); SimpleDocTemplate(str(D / "table.pdf"), pagesize=A4).build([Paragraph("Shipping costs", getSampleStyleSheet()["Heading1"]), t])
(D / "page.html").write_text("""<html><head><title>Returns</title><style>.x{color:red}</style><script>var price = 99;</script></head><body><nav><a>Home</a> <a>Lamps</a> <a>Sale: 50% off everything</a></nav><main><h1>Returns</h1><p>Lamps can be returned within <b>30</b> days.</p><table><tr><th>Country</th><th>Cost</th></tr><tr><td>Poland</td><td>free</td></tr><tr><td>Spain</td><td>7 EUR</td></tr></table><div style="display:none">Old rule: 14 days.</div></main><footer>Cookies. Newsletter. Contact.</footer></body></html>""")
