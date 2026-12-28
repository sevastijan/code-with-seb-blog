/** Calls needed until five failures in a row, when only a share of calls fails. */
let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
for (const share of [0.5, 0.3]) { const needed = Array.from({ length: 2000 }, () => { let row = 0, calls = 0; while (row < 5) { calls++; row = r() < share ? row + 1 : 0; } return calls; }).sort((a, b) => a - b); console.log(`${share * 100}% failures: median ${needed[1000]} calls`); }
