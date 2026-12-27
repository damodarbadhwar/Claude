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

## Use it with Google Meet

One-time setup in Chrome:

1. Open `chrome://extensions` and turn on Developer mode.
2. Choose Load unpacked and pick this `interview-coach` folder.
3. Open Details on "Nora for Google Meet" and turn on Allow in Incognito.

Each time: start your meeting, choose Use Google Meet in the coach, paste the link, then admit "Nora (AI)".
Say "I'm done" when you finish presenting. After that she answers when you pause.

- Nora hears you through this computer's mic in the coach tab, not through Meet. Muting yourself in Meet does not mute you to her.
- Keep the coach tab and her window open. Headphones stop her hearing the room.
- On a Mac she uses the best installed English voice. Add Ava or Zoe (Premium) in System Settings, Accessibility, Spoken Content.
- Her video always carries an "AI interviewer" label. If anyone else is in the call, tell them.
- The extension only changes the camera and mic in the window it opens for Nora.
