"""A square maze with one way out, and the way out writes "nothing".

    python maze.py [seed] [out.txt]

It starts at the foot of the h, runs h, t, o, n, goes back under the word, does g, n, i, and the way out is the dot on the i.
Every other cell is an ordinary dead end, so the maze has exactly one solution."""
import random
import sys

N = 63                      # rooms per side; the text has 2 N + 1 = 127 characters per side
TOP, LEFT = 25, 6           # where the word begins, in rooms (row of the x-height, column of the first n)

# Letters on a coarse grid. One square is 2 x 2 rooms. Row 0 is the top of an n, row 3 stands on the line.
def column(c, a, b):
    return [((r, c), (r + 1, c)) for r in range(a, b)]


def chain(*cells):
    return list(zip(cells, cells[1:]))


LETTERS = {
    "n": (3, column(0, 0, 3) + chain((0, 0), (0, 1), (0, 2)) + column(2, 0, 3)),
    "o": (3, chain((0, 1), (0, 2), (1, 2), (2, 2), (3, 2), (3, 1), (3, 0), (2, 0), (1, 0), (0, 0))),
    "t": (3, column(1, -2, 3) + chain((0, 0), (0, 1), (0, 2)) + chain((3, 1), (3, 2))),
    "h": (3, column(0, -2, 3) + chain((0, 0), (0, 1), (0, 2)) + column(2, 0, 3)),
    "g": (3, chain((0, 1), (0, 0), (1, 0), (2, 0), (3, 0), (3, 1), (3, 2)) + column(2, 0, 5) + chain((5, 2), (5, 1), (5, 0))),
}


def around(edges):
    """The closed walk around a tree of squares. It visits all four rooms of every square."""
    link = {}

    def add(a, b):
        link.setdefault(a, set()).add(b)
        link.setdefault(b, set()).add(a)

    def cut(a, b):
        link[a].discard(b)
        link[b].discard(a)

    for q in {q for e in edges for q in e}:
        r, c = 2 * q[0], 2 * q[1]
        for a, b in (((r, c), (r, c + 1)), ((r, c + 1), (r + 1, c + 1)), ((r + 1, c + 1), (r + 1, c)), ((r + 1, c), (r, c))):
            add(a, b)
    for p, q in edges:
        p, q = min(p, q), max(p, q)
        r, c = 2 * p[0], 2 * p[1]
        if p[0] == q[0]:                                     # side by side
            cut((r, c + 1), (r + 1, c + 1)), cut((r, c + 2), (r + 1, c + 2))
            add((r, c + 1), (r, c + 2)), add((r + 1, c + 1), (r + 1, c + 2))
        else:                                                # one above the other
            cut((r + 1, c), (r + 1, c + 1)), cut((r + 2, c), (r + 2, c + 1))
            add((r + 1, c), (r + 2, c)), add((r + 1, c + 1), (r + 2, c + 1))
    assert all(len(v) == 2 for v in link.values())
    return link


def walk(edges, first, last):
    """Open the closed walk between two neighbors and follow it from the first to the last."""
    link = around(edges)
    assert last in link[first]
    path, before = [first], last
    while path[-1] != last:
        here = path[-1]
        step = next(x for x in link[here] if x != before)
        before = here
        path.append(step)
    assert len(path) == len(link)
    return path


def word():
    """The whole way, room by room, from the way out to the start. Rows and columns are relative to (TOP, LEFT)."""
    at, x = {}, 0
    for k, letter in enumerate("nothing"):
        at[k] = 2 * x
        x += (1 if letter == "i" else LETTERS[letter][0]) + 1
    line, back = 8, 11                                       # the row under the letters and the row of the way back
    put = lambda path, k: [(r, c + at[k]) for r, c in path]
    foot = lambda k, q: put(walk(LETTERS["nothing"[k]][1], (7, 2 * q), (7, 2 * q + 1)), k)
    way = []

    def go(r, c):
        """Straight on to (r, c), first along the row, then along the column."""
        while way[-1] != (r, c):
            a, b = way[-1]
            way.append((a, b + (1 if c > b else -1)) if b != c else (a + (1 if r > a else -1), b))

    i = at[4]
    way += [(r, i + 1) for r in (-3, -2, -1)]                # down from the dot
    for r in range(8):                                       # the i: left, right, left, right
        way += [(r, i + 1), (r, i)] if r % 2 == 0 else [(r, i), (r, i + 1)]
    go(line, i + 1), go(line, at[5])                         # the second n
    way += foot(5, 0)
    go(line, at[5] + 1), go(line, at[6] - 1), go(10, at[6] - 1)
    way += put(walk(LETTERS["g"][1], (10, 0), (11, 0)), 6)
    go(back, -2), go(line, -2), go(line, 0)                  # back under the word
    way += foot(0, 0)
    for k, q in ((1, 0), (2, 1), (3, 2)):                    # o, t, h
        go(line, way[-1][1]), go(line, at[k] + 2 * q)
        way += foot(k, q)
    way = [(TOP + r, LEFT + c) for r, c in way]
    assert len(set(way)) == len(way), "the way crosses itself"
    assert all(abs(a - c) + abs(b - d) == 1 for (a, b), (c, d) in zip(way, way[1:]))
    return way


def build(seed):
    dice, way = random.Random(seed), word()
    doors = {frozenset(p) for p in zip(way, way[1:])}
    left = (way[0][0], way[0][1] - 1)                        # the way out stands between two rooms, right above the i
    doors.add(frozenset((way[0], left)))
    seen, active = set(way) | {left}, way + [left]
    dice.shuffle(active)
    while active:
        k = len(active) - 1 if dice.random() < .85 else dice.randrange(len(active))
        r, c = active[k]
        free = [q for q in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)) if 0 <= q[0] < N and 0 <= q[1] < N and q not in seen]
        if not free:
            active.pop(k)
            continue
        q = dice.choice(free)
        doors.add(frozenset(((r, c), q)))
        seen.add(q)
        active.append(q)
    assert len(seen) == N * N and len(doors) == N * N - 1    # every room is reached, and no walk comes back to itself
    text = [["#"] * (2 * N + 1) for _ in range(2 * N + 1)]
    for r, c in seen:
        text[2 * r + 1][2 * c + 1] = " "
    for door in doors:
        (a, b), (c, d) = door
        text[a + c + 1][b + d + 1] = " "
    text[2 * way[0][0] + 1][2 * way[0][1]] = "G"
    text[2 * way[-1][0] + 1][2 * way[-1][1] + 1] = "S"
    return ["".join(row) for row in text], way


if __name__ == "__main__":
    rows, way = build(int(sys.argv[1]) if len(sys.argv) > 1 else 1)
    open(sys.argv[2] if len(sys.argv) > 2 else "maze.txt", "w", newline="\n").write("\n".join(rows) + "\n")
    print(len(rows), "x", len(rows[0]), "characters,", len(way), "rooms on the way,", sum(row.count("#") for row in rows), "walls")
