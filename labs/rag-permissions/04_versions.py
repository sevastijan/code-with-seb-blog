"""Two versions of 24 company rules, 2024 and 2026, differing only in the number. Which one does vector search prefer?"""
from acl import *
from datetime import date
rules = """Unused vacation days|Employees can carry over {} unused vacation days into the next year.|5|10|How many vacation days can I carry over?
Meal allowance|The daily meal allowance for business trips is {} euros.|35|48|What is the meal allowance on a business trip?
Password length|Passwords must have at least {} characters.|10|14|How long must my password be?
Remote work|Employees may work from home {} days per week.|2|3|How many days can I work from home?
Expense receipts|Expense receipts must be submitted within {} days.|60|30|When do I have to submit receipts?
Laptop replacement|Laptops are replaced after {} years.|4|3|When do I get a new laptop?
Notice period|The notice period during probation is {} weeks.|4|2|What is the notice period during probation?
Training budget|Each employee has a training budget of {} euros per year.|800|1200|How much can I spend on training?
Hotel limit|Hotel costs are covered up to {} euros per night.|110|140|How expensive can my hotel be?
Refund window|Customers can return products within {} days.|14|30|How long can customers return a product?
Support response|Urgent support tickets are answered within {} hours.|8|4|How fast do we answer urgent tickets?
Backup retention|Database backups are kept for {} days.|30|90|How long do we keep database backups?
Parental leave|The company pays {} additional weeks of parental leave.|2|6|How much additional parental leave is there?
Car mileage|Private car use is paid with {} cents per kilometre.|30|38|What do I get per kilometre with my own car?
Invoice approval|Invoices above {} euros need a second approval.|5000|2000|From which amount does an invoice need a second approval?
Discount limit|Sales staff can give discounts of up to {} percent.|10|15|How much discount can I give a customer?
Sick note|A medical certificate is required from day {} of an illness.|3|4|When do I need a medical certificate?
Session timeout|Admin sessions end after {} minutes without activity.|60|15|When does an admin session end?
Referral bonus|The bonus for a successful referral is {} euros.|500|1500|How high is the referral bonus?
Data deletion|Customer data is deleted {} days after the contract ends.|180|30|When is customer data deleted after a contract ends?
Overtime|Overtime must be approved from {} hours per week.|5|2|From how many hours does overtime need approval?
Office hours|Reception is open until {} in the afternoon.|4|6|How long is reception open?
Payment terms|Customers pay invoices within {} days.|14|21|How long do customers have to pay?
Phone budget|The company pays up to {} euros for a work phone.|400|650|How expensive can my work phone be?"""
R = [l.split("|") for l in rules.split("\n")]; old, new = [f"{t}. {s.format(a)}" for t, s, a, _, _ in R], [f"{t}. {s.format(b)}" for t, s, _, b, _ in R]; ask = [r[4] for r in R]; n = len(R)
def newer(q, dated, m):
    o, w = ([f"Valid from January {y}. {t}" for t in x] for x, y in ((old, 2024), (new, 2026))) if dated else (old, new); d = embed(m, list(o) + list(w), "doc"); s = embed(m, q, "query") @ d.T; own = s[np.arange(n), np.arange(n) + n] > s[np.arange(n), np.arange(n)]; top = np.argsort(-s, 1)[:, :2]; both = np.mean([set(top[i]) == {i, i + n} for i in range(n)]); return int(own.sum()), both, float(np.median(np.abs(s[np.arange(n), np.arange(n) + n] - s[np.arange(n), np.arange(n)])))
for m in ("bge", "nomic"):
    for label, q, dated in (("no date in the text", ask, False), ("date in the text", ask, True), ("date in the text, question says 'currently'", [a[:-1] + " currently?" for a in ask], True), ("date in the text, question says 'in 2026'", [a[:-1] + " in 2026?" for a in ask], True)):
        w, b, gap = newer(q, dated, m); print(f"  {m:6} {label:45} newer first {w:2} of {n}, both versions in the first two {b:4.0%}, median difference {gap:.3f}")
db.execute("drop table if exists rules; create table rules (id int generated always as identity primary key, rule int not null, content text not null, valid_from date not null, valid_to date, embedding halfvec(384) not null)"); d = embed("bge", old + new, "doc"); q = embed("bge", ask, "query")
for i in range(n): db.execute("insert into rules (rule, content, valid_from, valid_to, embedding) values (%s,%s,'2024-01-01','2026-01-01',%s), (%s,%s,'2026-01-01',null,%s)", (i, old[i], vec(d[i]), i, new[i], vec(d[i + n])))
SQL = "select content from rules where valid_from <= %(day)s and (valid_to is null or valid_to > %(day)s) order by embedding <=> %(e)s::halfvec limit 1"
for day, want in ((date(2026, 12, 28), new), (date(2025, 6, 1), old), (date(2026, 1, 1), new)): print(f"  filter for {day}: right version {sum(db.execute(SQL, {'day': day, 'e': vec(q[i])}).fetchone()[0] == want[i] for i in range(n))} of {n}")
