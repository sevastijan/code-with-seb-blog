"""What do common libraries read from these documents?"""
import pypdf, pdfplumber, warnings
from bs4 import BeautifulSoup
for f in ("columns-a.pdf", "columns-b.pdf", "table.pdf"):
    p = pypdf.PdfReader(f"docs/{f}"); print(f"=== {f}: pypdf"); print(p.pages[0].extract_text()); print("--- pypdf, layout mode"); print(p.pages[0].extract_text(extraction_mode="layout")); print("--- pdfplumber"); print(pdfplumber.open(f"docs/{f}").pages[0].extract_text())
print("=== table.pdf: pdfplumber extract_table"); print(pdfplumber.open("docs/table.pdf").pages[0].extract_table())
h = open("docs/page.html").read(); s = BeautifulSoup(h, "html.parser"); print("=== html: get_text()"); print(repr(s.get_text())); print("--- separator"); print(repr(s.get_text(" ", strip=True))); print("--- main only"); print(repr(s.main.get_text(" ", strip=True)))
