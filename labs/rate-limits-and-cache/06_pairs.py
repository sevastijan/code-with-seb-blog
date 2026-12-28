"""Pairs a semantic cache must keep apart, next to pairs it should join."""
from embed import embed
PAIRS = [("different", "How do I enable two-factor authentication?", "How do I disable two-factor authentication?"), ("different", "Can I get a refund within 14 days?", "Can I get a refund after 14 days?"),
 ("different", "What does the Pro plan cost in 2025?", "What does the Pro plan cost in 2026?"), ("different", "How do I transfer money from savings to checking?", "How do I transfer money from checking to savings?"),
 ("different", "Is this medicine safe for adults?", "Is this medicine safe for children?"), ("different", "Show me the orders I placed in March", "Show me the orders I placed in May"),
 ("same", "How do I enable two-factor authentication?", "Where can I turn on 2FA?"), ("same", "Can I get a refund within 14 days?", "I bought it last week, can I have my money back?"),
 ("same", "What does the Pro plan cost in 2026?", "Current price of Pro?"), ("same", "How do I transfer money from savings to checking?", "Move cash out of my savings account into checking")]
v = embed([t for p in PAIRS for t in p[1:]])
for i, (kind, a, b) in enumerate(PAIRS): print(f"{v[2 * i] @ v[2 * i + 1]:.3f} {kind:9} {a} | {b}")
