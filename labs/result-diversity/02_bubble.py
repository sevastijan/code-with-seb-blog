"""A simulation: 500 readers, 20 topics, 60 visits with ten articles each. Readers like three topics; the system sees only clicks.
After visit 30, every reader swaps one liked topic for a new one. No real people and no model are involved."""
import numpy as np
T, U, V, K = 20, 500, 60, 10
def run(explore, cap, seed, prior=0.0):
    r = np.random.default_rng(seed); like = np.array([r.permutation(T)[:3] for _ in range(U)]); p = np.full((U, T), .05); p[np.arange(U)[:, None], like] = .5; shown = np.zeros((U, T)); hit = np.zeros((U, T)); clicks = np.zeros(V); found = np.zeros(V); topics = np.zeros(V)
    for v in range(V):
        if v == 30: new = np.array([r.choice(np.setdiff1d(np.arange(T), l)) for l in like]); p[np.arange(U), like[:, 0]] = .05; like[:, 0] = new; p[np.arange(U), new] = .5
        for u in range(U):
            rate = (hit[u] + .1) / (shown[u] + 1); order = np.argsort(-(rate + r.random(T) * 1e-6)); fixed = K - explore; slots = np.repeat(order, cap)[:fixed]; slots = np.concatenate([slots, r.choice(T, explore, replace=False)]).astype(int); c = r.random(K) < p[u, slots]; np.add.at(shown[u], slots, 1); np.add.at(hit[u], slots, c); clicks[v] += c.sum() / U; topics[v] += len(set(slots)) / U; found[v] += np.isin(like[u], order[:3]).sum() / U
        shown *= .95; hit *= .95
    return clicks, found, topics
if __name__ == "__main__":
    for cap in (10, 4, 2):
        for e in (0, 1, 2, 4):
            x = [run(e, cap, s) for s in range(3)]; c, f, t = (np.mean([y[i] for y in x], 0) for i in range(3)); print(f"at most {cap:2} per topic, {e} of 10 random: clicks per visit 1-10 {c[:10].mean():.2f}, 21-30 {c[20:30].mean():.2f}, after the change 31-40 {c[30:40].mean():.2f}, 51-60 {c[50:].mean():.2f} | liked topics known at 30: {f[29]:.2f}, at 60: {f[-1]:.2f} | topics per visit {t.mean():.1f}", flush=True)
