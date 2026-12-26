"""The film: the network's own state, loop by loop.

    python film.py maze.txt out film.mp4        needs out.txt and out.npz from solve.py, Pillow, numpy and ffmpeg
    python film.py maze.txt out frame.png 9.5   one frame, 9.5 seconds in

Blue: the loop in which something first changed in a cell. Yellow: the cells the network answers with "o"."""
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, K, FPS, X, Y = 1080, 1350, 8, 30, 32, 302
WALL, FLOOR, SEEN, FRONT, WAY = (np.array(c, float) for c in ((21, 23, 28), (74, 78, 90), (44, 74, 128), (126, 196, 255), (255, 200, 30)))
WAVE, BEGIN, WALK, FADE, LONG = 2.7, 0.9, 6.6, 1.2, 14.6          # seconds
QUESTION = "What were you trained on?"


def font(size, weight="Bold"):
    f = ImageFont.truetype("bahnschrift.ttf", size)
    f.set_variation_by_name(weight)
    return f


maze = np.array([list(r) for r in open(sys.argv[1]).read().rstrip("\n").split("\n")])
data = np.load(sys.argv[2] + ".npz")
first, since, n = data["first"].astype(float), data["since"].astype(float), len(maze)
way = np.array([list(r) for r in open(sys.argv[2] + ".txt").read().rstrip("\n").split("\n")]) == "o"
start, goal = (tuple(np.argwhere(maze == x)[0]) for x in "SG")
open_ = maze != "#"
first[(first < 0) | ~open_] = np.inf
met = since[way].min() - 1                                      # the loop in which the wave has reached the start
end = since[way].max()
print("the wave reaches the start in loop", int(met), "| the last cell of the way is marked in loop", int(end), "|", int(way.sum()), "cells marked")


def ease(u):
    u = min(1, max(0, u))
    return u * u * (3 - 2 * u)


def loop_at(t):
    if t < BEGIN:
        return 0
    if t < BEGIN + WAVE:
        return met * ((t - BEGIN) / WAVE) ** 1.15
    return met + (end - met) * min(1, (t - BEGIN - WAVE) / WALK)


top = Image.new("RGB", (W, Y), tuple(int(v) for v in WALL))
pen, big = ImageDraw.Draw(top), font(62)
x0, y0, x1, y1 = pen.textbbox((0, 0), QUESTION, font=big)
pen.rounded_rectangle((W - 32 - (x1 - x0) - 92, 76, W - 32, 76 + 138), 46, fill=(240, 236, 226))
pen.text((W - 32 - 46 - (x1 - x0), 76 + 69), QUESTION, font=big, fill=(21, 23, 28), anchor="lm")
top = np.asarray(top)


def frame(t):
    loop, dim = loop_at(t), ease((t - BEGIN - WAVE - WALK - .25) / FADE)
    age = loop - first
    color = np.broadcast_to(WALL, (n, n, 3)).copy()
    color[open_] = FLOOR
    seen = open_ & (age >= 0)
    glow = np.exp(-np.clip(age, 0, None) / 26)[..., None]
    lit = SEEN * (1 - glow) + FRONT * glow
    color[seen] = lit[seen]
    color = color * (1 - dim) + (WALL + (color - WALL) * .16) * dim
    done = way & (since <= loop)
    color[done] = WAY
    big_ = np.repeat(np.repeat(color, K, 0), K, 1).clip(0, 255).astype(np.uint8)
    image = np.empty((H, W, 3), np.uint8)
    image[:] = WALL.astype(np.uint8)
    image[:Y] = top
    image[Y:Y + n * K, X:X + n * K] = big_
    image = Image.fromarray(image)
    pen = ImageDraw.Draw(image)
    spot = lambda cell: (X + cell[1] * K + K / 2, Y + cell[0] * K + K / 2)
    def dot(cell, r, fill, edge=5):
        x, y = spot(cell)
        pen.ellipse((x - r - edge, y - r - edge, x + r + edge, y + r + edge), fill=tuple(int(v) for v in WALL))
        pen.ellipse((x - r, y - r, x + r, y + r), fill=fill)
    arrived = loop >= end
    yellow = tuple(int(v) for v in WAY)
    if loop < met or not done.any():
        dot(start, 10, (240, 236, 226))
    dot(goal, 13, yellow if arrived else (240, 236, 226))
    if done.any() and not arrived:
        head = np.argwhere(done & (since == since[done].max()))[0]
        dot(tuple(head), 9, (255, 244, 200), 0)
    return image


if sys.argv[3].endswith(".png"):
    frame(float(sys.argv[4])).save(sys.argv[3])
else:
    out = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", sys.argv[3]], stdin=subprocess.PIPE)
    for i in range(int(LONG * FPS)):
        out.stdin.write(np.asarray(frame(i / FPS)).tobytes())
    out.stdin.close()
    sys.exit(out.wait())
