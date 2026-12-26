# There's a word in this maze

**https://channelminusone.github.io/maze/** Type a word. It becomes a maze, and the only way out writes your word. Send it to somebody, or let a network that nobody ever trained find the way.

![A maze of 127 by 127 cells. The way out, in yellow, writes "nothing".](film/nothing.png)

## The network

It isn't ours. It comes from [Looped Weight-Space Programming](https://arxiv.org/abs/2612.41432) by Abdelrahman Elsayed, Ahmed Heakl, Abdelrahman Shaker, Fahad Khan and Salman Khan. They asked a language model, Claude Opus 5.5, to write down the weights of a small transformer that solves mazes. It had all 19,936 of them after 39 minutes. No training, no examples. When the authors started the same network from random weights and trained it on 1,000 mazes, it solved none of the test mazes. YannisDC [reports](https://github.com/mbzuai-oryx/LoopedWSP/pull/1) that training does get there with four changes.

Their weights are in [`net.js`](net.js), unchanged ([MIT license](LICENSE-LoopedWSP), from [their repository](https://github.com/mbzuai-oryx/LoopedWSP)). 922 of the 19,936 aren't zero, so the file only lists those.

The network is one block that runs again and again. Something like a wave starts at the way out and moves one step per loop, down every corridor at once. When it reaches the start, the way is marked step by step, back to the exit. The blue and the yellow in the film are that: read from the network after every loop, nothing drawn in between.

## The mazes

They are ours. Every letter is a small drawing made of squares, and every square is 2 x 2 rooms. The way walks once around each letter, through every room of it, and then on to the next one. All other rooms are filled with dead ends, grown at random. No corridor leads in a circle, so there is exactly one way out, and it can only write that word.

The network reads mazes of up to 128 cells per side. That's enough for about 25 letters.

Your word stays in the link, in the part after the `#`, which browsers don't send to any server.

## The film

`film/` has everything for the film with the word "nothing".

| File | What it is |
|---|---|
| `maze.py` | makes the maze (`python maze.py 1 maze.txt`) |
| `solve.py` | gives it to the network and writes down the answer after every loop. Needs numpy and `weights/networks/maze.npz` from the authors |
| `out.txt`, `out.npz` | the network's answer, and for every cell the loop in which it first changed and the one that settled it |
| `film.py` | draws the film from those two |

The maze has 127 x 127 cells. From the foot of the h to the dot on the i it's 717 steps. The network needed 1,435 loops and marked the 716 cells in between, no more and no less.

Three programs agree on that answer, cell by cell: ours in Python, the one in the page, and [the authors' own](.github/workflows/check.yml), which we run on their weights, not ours.

We tried the page's maze maker on 1,530 words, most of them random letters. Every maze it made had one way out, and that way wrote the word.

MIT license.
