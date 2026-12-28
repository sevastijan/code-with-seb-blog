from lab import *
for size in (128, 256):
    for name, chunks in ((f"fixed {size}", fixed(size)), (f"recursive {size}", recursive(size)), (f"by section {size}", by_section(size)),
                         (f"semantic p80 max {size}", semantic(size, 80)), (f"semantic p95 max {size}", semantic(size, 95))):
        chunks = list(chunks); run(name, chunks); run(name, chunks, keyword=True) if "semantic" not in name else None
