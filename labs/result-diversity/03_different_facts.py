"""Texts that differ in one important word or number. Would a threshold treat them as copies?"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "embeddings"))
from common import *
REST = " Please contact our support team if you have questions. The item must be unused and in its original packaging. You receive the money on the same account that you used for the payment."
P = [("another number", "Customers can return an item within 14 days." + REST, "Customers can return an item within 30 days." + REST), ("another country", "These rules apply to orders from Poland." + REST, "These rules apply to orders from Spain." + REST), ("the opposite", "Shoes can be returned after they were worn." + REST, "Shoes cannot be returned after they were worn." + REST), ("another product", "This page describes the return of the model X200." + REST, "This page describes the return of the model X300." + REST), ("same fact, other words", "Customers can return an item within 14 days." + REST, "You have two weeks to send an item back. It has to be unused and in the original box, and the refund goes to the account you paid with. Our support team answers questions.")]
v = embed("bge", [t for _, a, b in P for t in (a, b)], "doc")
for n, (label, *_ ) in enumerate(P): print(f"{label:24} {v[2 * n] @ v[2 * n + 1]:.3f}")
