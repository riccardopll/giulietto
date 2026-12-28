# Bot

A small neural network trained in PyTorch by playing against itself (PPO). The
server and the app run it in TypeScript from `public/bot/weights.json`.

What the experiments showed:

- Batches of 1,024 matches and hidden width 256 beat the first defaults. Width
  384 and entropy 0.02 made no clear difference.
- Learning rate 0.0001, entropy 0.003, and decaying the learning rate to zero were
  worse.
- The released weights average three runs of about 30 million decisions each,
  fine-tuned from the same policy.
- They won 52.48% against the previous bot (95% interval 52.09–52.86%, 75,024
  games with 2–6 players and 1, 3, or 5 lives; equal strength is 50%). A new bot
  must beat this one in the same comparison.
