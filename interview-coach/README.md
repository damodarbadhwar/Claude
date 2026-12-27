# Interview coach

A mock portfolio interview with Nora, who plays the hiring manager and then coaches you.

Needs Node 18+, Claude Code signed in, and Chrome or Edge.

```bash
node server.mjs
```

It opens http://localhost:4321.

- Nora's questions and scores use your own Claude Code login and its usage limits.
- Case notes, scores and decks stay in this browser. Clearing site data removes them.
- Chrome sends microphone audio to Google to turn it into text.
- `prompts.js` holds how she interviews and the scoring weights.
