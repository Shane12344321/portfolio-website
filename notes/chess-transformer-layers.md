# What a chess transformer knows, layer by layer

DeepMind's Searchless Chess transformer plays at grandmaster level without searching ahead: it looks at a position once and scores the moves. I wanted to know what each of its layers understands. Does it learn material balance? Tactical threats? King safety? At which depth does each concept emerge, and does it persist?

## How I probed it

I used **linear probes**, the standard tool from mechanistic interpretability. For each of 8 chess concepts, across all 17 layers (the embedding plus 16 transformer blocks):

1. **Extract activations.** Run 5,488 positions through the model and capture the hidden state at every layer.
2. **Mean-pool.** Compress each position's 77 board tokens into one 1,024-dimensional vector per layer.
3. **Train a linear probe.** Logistic regression for yes/no concepts, ridge regression for numeric ones.
4. **Measure.** If the probe succeeds, the concept is linearly encoded in that layer.

That makes 136 probes, each trained on an 80/20 split with no leakage between the halves.

## What the layers know

| Concept | Metric | Best score | Best layer |
|---|---|---|---|
| Material balance | R² | 0.999 | 1 |
| Is in check | AUC | 0.991 | 3 |
| Has castling rights | AUC | 1.000 | 2 |
| Number of legal moves | R² | 0.768 | 3 |
| Is endgame | AUC | 1.000 | 0 |
| Center control | R² | 0.989 | 1 |
| King safety | R² | 0.859 | 6 |
| Piece development | R² | 0.920 | 1 |

Most concepts **peak in layers 1 to 3 and decline in deeper layers**. The model front-loads its conceptual understanding: later layers (8 to 16) seem to turn human-readable features into the action-value representation it actually plays with. Complex spatial concepts like king safety emerge later and persist longer than simple counting concepts like material balance.

Projected to two dimensions, layer 8's activations cluster by material balance, even though the model was never trained to count pieces.

The **Probe Explorer**, in the Projects menu, shows every concept at every layer.

## Limits

- Linear probes only test **linearly accessible** information; the model may encode concepts nonlinearly.
- The positions come from random play, not grandmaster games.
- Some concepts (is endgame, castling rights) are present in the board tokens themselves, so they are sanity checks rather than findings.
- One 80/20 split, without cross-validation or confidence intervals.
- Activations grow large in deeper layers (a standard deviation above 1,000 at layer 16), which may partly explain the decline.

## References

- Ruoss et al., Grandmaster-Level Chess Without Search (DeepMind, 2024)
- Conneau et al., What you can cram into a single vector (2018)
- Alain and Bengio, Understanding intermediate layers using linear classifier probes (2017)
- McGrath et al., Acquisition of Chess Knowledge in AlphaZero (DeepMind, 2022)

[The research code on GitHub](https://github.com/Shane12344321/searchless_chess/tree/main/src/interpretability)
