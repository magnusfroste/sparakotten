# Spåra med Kotten – siffror och bokstäver

A Skolappar app for förskolan (3–5 years): trace with a finger (or a mouse) together with Kotten.
Plain HTML, CSS and JavaScript, no build step, no packages. Built on Skolappar's "grund" starter.

## What the child does
Four big pictures on the start screen, nothing to read:

- **Linjer** – rain straight down from a cloud, waves, mountains, a bouncing ball, a sun (a circle)
  and a snail's shell (a spiral). A finished line comes alive: a flower grows in the rain, a boat
  sails the waves, the ball bounces along the line, the sun smiles, the snail crawls out.
- **Siffror** – 0–10. A finished number comes alive (0 hatches a chick, 1 a candle, 2 a swan,
  3 a butterfly, 4 a sailing boat, 5 a face with a hat, 6 a snail, 7 a flag, 8 a snowman, 9 a balloon,
  10 a party), Kotten says it, and it is counted with pictures one at a time ("ett, två, tre").
- **Bokstäver** – the capital letters A–Ö, Å, Ä and Ö included, in Swedish handwriting order. A finished
  letter is said with a word that starts with it and its picture ("A – som i apa").
- **Mitt namn** – the child's own name, letter by letter. An adult types it under "För vuxna"; it is
  kept only on the device (localStorage) and never sent anywhere.

How tracing works: a green dot shows where to start, arrows show the way, a star marks the end. The
ink follows the finger along the path within a generous tolerance (about a road's width); lifting the
finger keeps what is drawn, and the dot waits where the child stopped. A tap far from the dot, or a
finger that leaves the road, is a gentle "try again" (Kotten says where to go on, the dot wiggles);
after two, Kotten shows the way (a dot travels the stroke) and the road gets wider; after two more,
Kotten finishes the figure so nobody gets stuck. Rounds of five figures, then Kotten cheers, the
traced figures are shown as a small collection, and "En gång till". No timer, no score to lose.
Difficulty rises per activity: numbers 0–5, then 0–7, then 0–10; straight letters, then round ones,
then Å Ä Ö Q W.

## Lpfö 18 (förskolan)
Förskolan ska ge varje barn förutsättningar att utveckla
- intresse för skriftspråk och förståelse för symboler och deras kommunikativa funktioner,
- förståelse för tal, antal och ordning (siffrorna räknas med bilder),
- sin motorik – här finmotoriken och samspelet mellan öga och hand.

`curriculum.json` is `[]` (förskolan has no centralt innehåll).

## Files
- `index.html`, `style.css` – the screens; the top-left 80 × 80 px stay empty for Skolappar's Kotten.
- `app.js` – the engine: rounds, the tracing board (pointer events, so touch and mouse both work),
  sound, recorded speech, Kotten's moods, rising difficulty, progress and "i dag" on the device,
  play data through `window.skolappar?.event(...)` (`round_start`, `level`, `hint`, `round_done`, `sound_off`).
- `tasks.js` – the content: every figure's strokes (paths of M/L/C in writing order), what comes
  alive, the letters' words, what Kotten says.
- `ljud/` – 59 recorded lines (Shipholm `speak`, voice omni; the list in `ljud/lines.json`).
- `bilder/` – pictures: 8 drawn for this app with Shipholm `draw` (apa, dinosaurie, orm, uggla, val,
  xylofon, yxa, zebra), the rest reused from Skolappar's other preschool apps.
- `kotten/` – Kotten, the official pictures from skolappar.org/kotten/.

Voice: OmniVoice (k2-fsa, CC BY-NC); the full attribution is in the app's "För vuxna".
