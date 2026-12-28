# Lines on Water

**Lines on Water** is a quiet place to sit, to read or to work. Draw a line on the water, and stay as long as the line is. Silence or the sea keeps you company, and a soft bell ends it. The water is a river: it carries your line past you while you stay, the bell rings when all of it has gone by, and the river runs into your sea, where the line is kept. It grew out of **in flow**, a timer for writing and study, which was here until December 2026 and is still in the history of this repository.

[Use the public app](https://linesonwater.com/)

## The first page

- Draw a line to choose your time, up to an hour across the screen, or past its edge to stay as long as you like. Buttons and the keyboard do the same
- Silence or the sound of the sea, and a soft bell or none. The words that say so are the settings
- While you stay, the river carries your line past and the line settles. When you begin, the water comes closer until the line reaches across the whole river, so what you still see of it is the share of the time that is left. A touch on the water shows how long is left, with a pause beside it
- Afterwards one question: how long did that feel? Only once you have answered, or skipped it, comes the time it was
- Your sea: the river runs into it. Every stay of a minute or more leaves a line, with no totals or streaks. Touch a line to remember it, let it go, or keep a picture of the sea
- The colours follow the hour. The sun rises and sets with the real one, and the moon has tonight's shape
- In the hour before the sun comes up, Sit together becomes Sit together at dawn, and leads straight to a sit for this morning
- It opens without the internet after the first visit, and keeps everything in the browser, just for you

## Sit together

`dist/sit/` is a page for meditating with others, each in their own home. The first page leads to it under Sit together, with the two ways of doing so: at the same time, or each at sunrise. It is published at https://linesonwater.com/sit/. It lies on the same water, under the same sky: you draw how long the sit will be, the sun goes down when the bell rings and comes back when the sit is over, and afterwards everyone's lines lie side by side with what they wrote on them. In a sit at dawn the sun rises slowly over everyone's lines.

While someone makes a sit, a second, faint line lies beside theirs, until this browser knows people who really sat with them. Choosing sunrise lets the sun come up on the page, and the light goes back when they choose otherwise or leave. They choose a length and a start and share the link, which holds the whole sit. Each person is one line on the water and one bronze bowl in the bell that begins it, struck softly within about a second of the others. The page says in words how many are there, before the bell and, after a touch, during the sit, so that nobody has to wonder. The light fades slowly, over two minutes, while the river carries everyone's line past, and never so far that the lines are lost. A touch, or waking the phone, brings the light back for a moment, and then it fades slowly again. It is the same on every device. A quiet sea stands for everyone present, and the silence after it is the end. In Chrome on Android and in Safari on an iPhone the phone itself may go to sleep once the sit has begun, and the others still sense whoever is behind it; elsewhere, and in a sit at dawn, the page keeps the screen on. Anyone who prefers silence can choose only the bell, before the sit or by touching the dark screen during it; the same bell then comes back softly to end their sit. Then the river brings everyone's lines together again, and the page says how many sat. Each person may leave a few words on their line, up to 40 characters, and can keep the lines and words as a picture. Whoever wonders can draw how long it felt and see what it was for the others who answered.

A sit can also be for someone. Their name travels in the link that the others receive. Afterwards any of the sitters can give them a second link, which opens to their own bright line with everyone who sat around it, the words that were left for them, and the bell those people make. It opens in the light of the hour in which they sat. That link holds everything it shows, but no name and nothing about how long the sit felt to anyone.

The link stays open afterwards. Someone who comes later finds the lines of everyone who sat there, fainter and a little further down the river the longer ago it was, and can sit the same length with them, with their tones in the bell and the sea. Once they have sat they also find what the others wrote. Then their own line stays for whoever comes next. Each line stays for 30 days.

A sit can also follow the dawn. Its link then holds a morning rather than a time, and everyone sits at their own sunrise, so the sit travels around the world with the light. When it reaches you, the lines of those it reached before you are already on the water. The page works out the sunrise itself, first from the browser's time zone and, if you ask, from your exact location. The location is used once, on the page, and is never sent or kept; the browser only remembers the time of that sunrise. Where the sun does not rise that day the sit begins when it comes closest, and where it never sets, when it is lowest. The relay cannot tell such a sit from any other.

People sense each other through a small relay in `relay/`, a Cloudflare Worker with one Durable Object per sit. It knows which seats are taken, how long the sit felt from each and the few words left on each line, with no names, start times or lengths, and it never learns whom a sit is for. While someone's phone sleeps it holds their place for up to three hours, so that nobody seems to leave because their screen went dark. About two hours after the last person leaves, everything is forgotten but the lines themselves: for each, its place on the water, how long the sit felt, the day, and the words on it. Each line is forgotten after 30 days, and its words with it. The page shows the words only to people who have sat, but anyone who has the link could find them. If the relay cannot be reached, the sit still begins and ends on time. Only this page uses the relay; the first page never does.

To try it locally, run the site as below and the relay beside it:

```sh
cd relay && npx wrangler dev --var ALLOWED_ORIGINS:http://localhost:8765
```

Then open http://localhost:8765/sit/. To check it:

```sh
node tests/bell.test.mjs
node tests/link.test.mjs
node tests/dawn.test.mjs
node tests/relay.test.mjs
node relay/check.mjs
```

The two relay checks need Node.js 22.13 or later, and the last one needs the relay running. The relay is published separately from the site, with `npx wrangler deploy` in `relay/`.

## Run locally

The app uses plain HTML, CSS, and JavaScript modules. No package installation or build step is needed.

With Python 3 installed, run this command from the repository root:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8765 in a browser. Use an HTTP server rather than opening the HTML file directly, so JavaScript modules load correctly.

## Check the app

With Node.js 18 or later:

```sh
node tests/timer.test.mjs
node tests/sea.test.mjs
node tests/water.test.mjs
node tests/app.test.mjs
node --check dist/timer.mjs
node --check dist/water/water.mjs
node --check dist/sw.js
```

The checks cover the length and end of a stay, pause and resume, felt time, coming back to a stay after the page was closed, the lines in the sea, and that every page finds all its parts and leads nowhere that is not there. Device and visual testing are separate.

## Project layout

- `dist/index.html`: the first page, whose parts are in `dist/water/` (see below)
- `dist/sw.js`, `dist/manifest.webmanifest`: let the first page open without the internet and be added to a home screen
- `dist/timer.mjs`: how a stay begins, rests and ends, and how long it was
- `dist/app.mjs`: empty. The publishing workflow still checks this file, and it can go together with that check
- `dist/sea/lines.mjs`: the lines in the sea, where each one lies and what it remembers
- `dist/sit/`: the sit page. `sit.mjs` leads through every moment of a sit, `gift.mjs` shows one that was for you, `water.mjs` draws the people as lines, `sky.mjs` moves the light, and `look.css` adds to the first page's `water.css`
- `dist/sit/words.mjs`: the few words people leave, and how they are written on the lines
- `dist/sit/bell.mjs`: the bell. Everyone brings a small bronze bowl, whose tones the browser makes itself; the first page rings five of them
- `dist/sit/hall.mjs`: works out the whole bell, with the hall around it, before it rings, so that a phone doesn't fall behind and crackle
- `dist/sit/hum.mjs`: a tone too low and quiet to hear, played while a bell is still to come on the first page or in a sit, because phones put silent pages to sleep when the screen is dark
- `tests/timer.test.mjs`: checks of a stay, from beginning to end
- `tests/sea.test.mjs`: checks of the lines in the sea and their words
- `tests/water.test.mjs`: checks of the first page: its hours, measures, words, and what it keeps for use without the internet; and that every page finds all its parts
- `tests/app.test.mjs`: checks that there are two pages, that all their links and parts are in place, and that nothing lies around unused
- `.github/workflows/pages.yml`: checks and publishes the app on GitHub Pages

`dist/` is the editable source as well as the published static site; it is intentionally committed.

## The parts of the first page

They are in `dist/water/`.

- `water.mjs`: every moment of a stay, its words, and what a touch does
- `scene.mjs`: the sky, the water and the lines. The sun and the moon breathe slowly. The moon lies in the water in slices that part and close with its ripples. While you stay the water settles, and when the bell rings the moon is whole. A touch on the water moves it for a moment. A touch on them brings the night or the day; during a stay that happens without words and lasts until the stay is over.
- `hours.mjs`: the colours of the day. The sun rises and sets with the real one, worked out from the browser's time zone, and the moon has tonight's shape. Location is never asked for.
- `river.mjs`: the current, how a line is carried past, and the far bank, which opens where the river meets the sea. After dark there are homes on it with a light on: one on the first page, and in a sit one for each of the others who are there. Nobody is told.
- `measure.mjs`: how long a drawn line is, and how lengths are said
- `sound.mjs`: the bell and the sea
- `index.html`, `sw.js`: what is left of the page's trial address. They send visitors to the first page and take back what the trial kept for opening without the internet.
- `letters-*.woff2`: the Commissioner typeface, under the SIL Open Font License in `letters-license.txt`

The first page uses the sit's bell and sea, and its lines lie in the same sea as the sits. Its own choices are kept in this browser under `in-flow-water`. `dist/sw.js` keeps the page's own files, asks for the newest version first, and leaves the other pages alone.

## Publishing

The `Publish GitHub Pages` workflow checks the app and publishes `dist/` to https://linesonwater.com/ whenever changes are pushed to `main`. It can also be run manually from the repository's Actions tab. No build step is needed.

## Local data and sound

Choices and the stay you are in are kept in each browser's local storage. They are not shared with anyone. Each stay of a minute or more also leaves a line there: when it began, how long it was, where it paused, where your chosen time ended if you went on, and how long it felt if you answered. Your sea shows these lines beside the sits you have sat in the same browser, keeps the latest thousand, and lets you let go of any of them. The bell rang after 35 minutes on an Android phone and on an iPhone that were left alone; other browsers and devices may still delay it while they sleep.
