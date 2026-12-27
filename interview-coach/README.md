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

## Use it with Google Meet (experimental)

Hidden by default because it has many moving parts. Open `http://localhost:4321/?meet` to see the button.

One-time setup in Chrome:

1. Open `chrome://extensions` and turn on Developer mode.
2. Choose Load unpacked and pick this `interview-coach` folder.
3. Open Details on "Interview coach for Google Meet" and turn on Allow in Incognito.

Each time: start your meeting, choose Use Google Meet in the coach, paste the link, then admit "Nora (AI)".
The interviewer says hello by themselves once they are in. Ask them things while you present, and say "I'm done" when you want their questions.

- Nora hears you through this computer's mic in the coach tab, not through Meet. Muting yourself in Meet does not mute you to her.
- Keep the coach tab and her window open. Headphones stop her hearing the room.
- Her video always carries an "AI interviewer" label. If anyone else is in the call, tell them.
- The extension only changes the camera and mic in the window it opens for Nora.

## Interviewers

- Pick the country (India or US), gender, temperament (Calm, Joyful, Impatient, Rude, High pressure) and assessment style (Critical, Relaxed, Forgiving).
- Temperament changes the questions, how soon they cut in, speaking pace and expression. Assessment style changes the questions and how feedback is worded. The score scale never changes, so runs stay comparable.
- Roast mode is a five-minute, no-mercy round for fun. Say "mercy" to stop it. It never counts towards progress.
- Everything they are told is at the top of `prompts.js`.
- To use a photo, pick the interviewer, choose "Change her photo" or "Change his photo", then tap the eyes and mouth corners. Each interviewer keeps their own.

## Voice

The first start downloads a natural voice (Kokoro, open source, about 350 MB) and a listening model (Parakeet, about 480 MB) into `voice/`. They then run on this computer: no account, cost or cloud. Until the voice is ready, or if it can't load, the computer's built-in voice is used. The listening model is used in Google Meet mode.
In Meet, the label on the interviewer's video shows whether they are listening, thinking or speaking, and turns red if their window needs a click or an unmute.
Pick a voice per interviewer and press Listen to try it. The voices marked "Hindi speaker" are Hindi voices speaking English, so the accent is approximate.

## Case studies

Add a public link, a PDF, notes, or any mix. A link is opened in a hidden, signed-out Chrome on this computer; Claude gets its text and up to 12 pictures of it. Password-protected pages won't work, so use a PDF for those.

## As a Claude skill

`skill/interview-coach` runs the same interview and scoring inside Claude, with no app, face or voice of its own. Zip that folder and upload it as a skill to use or share it.
