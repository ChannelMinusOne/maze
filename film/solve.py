"""Gives a maze to the network of Elsayed, Heakl, Shaker, Khan and Khan (LoopedWSP, https://arxiv.org/abs/2612.41432) and writes down what it answers after every loop.

    python solve.py maze.npz maze.txt out

The arithmetic is theirs (weights/run_grid.py, MIT license): the same block again and again, every cell looks at the
5 x 5 cells around it, until a loop changes nothing. New here: the answer is read after every loop, not only at the end,
and a cell is worked out again only if one of its 25 changed in the last loop. (If none did, the same sum would come out.)
out.txt  the last answer.   out.npz  for every cell: since (the loop that gave its final answer), first and last (the first and the last loop that changed anything in it)."""
import math
import sys
import time

import numpy as np

SIGNS = "# SGo"


def load(path):
    z, w = np.load(path), {}
    for k in sorted({f.rsplit(".", 1)[0] for f in z.files}):
        shape = tuple(int(s) for s in z[k + ".shape"])
        a = np.zeros(math.prod(shape))
        a[z[k + ".idx"].astype(np.int64)] = z[k + ".val"]
        w[k] = a.reshape(shape)
    return w


def main():
    w, rows = load(sys.argv[1]), open(sys.argv[2]).read().rstrip("\n").split("\n")
    n = len(rows)
    r, c = np.divmod(np.arange(n * n), n)
    cell = np.array([SIGNS.index(x) for row in rows for x in row])
    h = w["emb.row"][r] + w["emb.col"][c] + w["emb.char"][cell]
    dr, dc = (x.ravel() for x in np.meshgrid(np.arange(-2, 3), np.arange(-2, 3), indexing="ij"))
    rr, cc = r[:, None] + dr[None], c[:, None] + dc[None]
    outside = (rr < 0) | (rr >= n) | (cc < 0) | (cc >= n)
    near = np.where(outside, 0, rr * n + cc)
    answer = (h @ w["out.W"] + w["out.b"]).argmax(1)
    last = np.zeros(n * n, int)
    since, first, begin = np.zeros(n * n, int), np.full(n * n, -1), time.time()
    todo, work = np.arange(n * n), 0
    for loop in range(1, 2 * n * n + 1):
        work += len(todo)
        q, seen, heads = h[todo] @ w["L0.Wq"], h[near[todo]], []
        k, v = seen @ w["L0.Wk"], seen @ w["L0.Wv"]
        for a in range(0, 32, 8):
            s = np.einsum("id,ijd->ij", q[:, a:a + 8], k[:, :, a:a + 8]) / math.sqrt(8)
            s[outside[todo]] = -np.inf
            e = np.exp(s - s.max(1, keepdims=True))
            heads.append(np.einsum("ij,ijd->id", e / e.sum(1, keepdims=True), v[:, :, a:a + 8]))
        new = h[todo] + np.hstack(heads) @ w["L0.Wo"]
        new = new + np.maximum(new @ w["L0.W1"] + w["L0.b1"], 0.0) @ w["L0.W2"] + w["L0.b2"]
        changed = (new != h[todo]).any(1)
        if not changed.any():
            break
        h[todo] = new
        now = (new @ w["out.W"] + w["out.b"]).argmax(1)
        since[todo[now != answer[todo]]] = loop
        answer[todo] = now
        first[todo[changed & (first[todo] < 0)]] = loop
        last[todo[changed]] = loop
        moved = np.zeros(n * n, bool)
        moved[todo[changed]] = True
        todo = np.flatnonzero((moved[near] & ~outside).any(1))
        if loop % 250 == 0:
            print(loop, "loops,", int((answer == 4).sum()), "cells marked,", round(time.time() - begin), "s", flush=True)
    text = "".join(SIGNS[i] for i in answer)
    out = [text[i * n:(i + 1) * n] for i in range(n)]
    open(sys.argv[3] + ".txt", "w", newline="\n").write("\n".join(out) + "\n")
    np.savez_compressed(sys.argv[3] + ".npz", since=since.reshape(n, n), first=first.reshape(n, n), last=last.reshape(n, n), loops=loop)
    print(loop, "loops,", text.count("o"), "cells marked,", round(time.time() - begin), "s,", round(work / loop), "cells worked out per loop")


if __name__ == "__main__":
    main()
