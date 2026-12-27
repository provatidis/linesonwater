# Lines on Water

**Lines on Water** is a quiet place to sit, to read or to work. Draw a line on the water, and stay as long as the line is. Silence or the sea keeps you company, and a soft bell ends it. The water is a river: it carries your line past you while you stay, the bell rings when all of it has gone by, and the river runs into your sea, where the line is kept. It grew out of **in flow**, a timer for solo writing and study, which is still here.

[Use the public app](https://linesonwater.com/)

## The first page

- Draw a line to choose your time, up to an hour across the screen, or past its edge to stay as long as you like. Buttons and the keyboard do the same
- Silence or the sound of the sea, and a soft bell or none. The words that say so are the settings
- While you stay, the river carries your line past and the line settles. When you begin, the water comes closer until the line reaches across the whole river, so what you still see of it is the share of the time that is left. A touch on the water shows how long is left, with a pause beside it
- Afterwards one question: how long did that feel? Only once you have answered, or skipped it, comes the time it was
- Your sea: the river runs into it. Every stay of a minute or more leaves a line, with no totals or streaks. Touch a line to remember it, let it go, or keep a picture of the sea
- The colours follow the hour. The sun rises and sets with the real one, and the moon has tonight's shape
- It opens without the internet after the first visit, and keeps everything in the browser, just for you

## Sit together

`dist/sit/` is a page for meditating with others, each in their own home. The first page leads to it under Together, and it is published at https://linesonwater.com/sit/. It lies on the same water, under the same sky: you draw how long the sit will be, the sun goes down when the bell rings and comes back when the sit is over, and afterwards you draw how long it felt. In a sit at dawn the sun rises slowly over everyone's lines.

Someone chooses a length and a start and shares the link, which holds the whole sit. Each person is one line on the water and one tone in the bell that begins it. The screen goes dark while the river carries everyone's line past, and a touch shows how far they have gone. A quiet sea stands for everyone present, and the silence after it is the end. In Chrome on Android and in Safari on an iPhone the phone itself may go to sleep once the sit has begun, and the others still sense whoever is behind it; elsewhere, and in a sit at dawn, the page keeps the screen on. Anyone who prefers silence can choose only the bell, before the sit or by touching the dark screen during it; the same bell then comes back softly to end their sit. Then each person says how long it felt, may leave one word, and can keep the sit as a picture.

A sit can also be for someone. Their name travels in the link that the others receive. Afterwards any of the sitters can give them a second link, which opens to their own bright line with everyone who sat around it, the words that were left for them, and the bell those people make. It opens in the light of the hour in which they sat. That link holds everything it shows, but no name and nothing about how long the sit felt to anyone.

The link stays open afterwards. Someone who comes later finds the lines of everyone who sat there, fainter and a little further down the river the longer ago it was, and can sit the same length with them, with their tones in the bell and the sea. Then their own line stays for whoever comes next. Each line stays for 30 days.

A sit can also follow the dawn. Its link then holds a morning rather than a time, and everyone sits at their own sunrise, so the sit travels around the world with the light. When it reaches you, the lines of those it reached before you are already on the water. The page works out the sunrise itself, first from the browser's time zone and, if you ask, from your exact location. The location is used once, on the page, and is never sent or kept; the browser only remembers the time of that sunrise. Where the sun does not rise that day the sit begins when it comes closest, and where it never sets, when it is lowest. The relay cannot tell such a sit from any other.

People sense each other through a small relay in `relay/`, a Cloudflare Worker with one Durable Object per sit. It knows which seats are taken and how long the sit felt from each, with no names, start times or lengths, and it never learns whom a sit is for. Words pass through without being kept. While someone's phone sleeps it holds their place for up to three hours, so that nobody seems to leave because their screen went dark. About two hours after the last person leaves, everything is forgotten but the lines themselves: for each, its place on the water, how long the sit felt, and the day. Each line is forgotten after 30 days. If the relay cannot be reached, the sit still begins and ends on time. Only this page uses the relay; the first page and the timer never do.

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

## Check the timer

With Node.js 18 or later:

```sh
node tests/timer.test.mjs
node tests/waves.test.mjs
node tests/sea.test.mjs
node tests/water.test.mjs
node tests/app.test.mjs
node --check dist/app.mjs
node --check dist/timer.mjs
node --check dist/waves.mjs
node --check dist/sea/sea.mjs
node --check dist/water/water.mjs
node --check dist/sw.js
```

The checks cover duration validation, timed and open-ended sessions, gentle and firm endings, felt time, precise pause/resume, alarm scheduling, next-time notes, session restoration, and migration from earlier versions. App checks use a small DOM harness against the timer's shipped HTML and event handlers; device and visual testing are separate.

## Project layout

- `dist/index.html`: the first page, whose parts are in `dist/water/` (see below)
- `dist/sw.js`, `dist/manifest.webmanifest`: let the first page open without the internet and be added to a home screen
- `dist/timer.mjs`: timer state and duration logic, used by the first page and by the timer
- `dist/timer/index.html`: the timer, in flow
- `dist/styles.css`: responsive layouts and themes of the timer and its sea page
- `dist/app.mjs`: the timer's interactions, persistence, and optional bell
- `dist/waves.mjs`: the water that keeps the time while the clock is hidden
- `dist/sea/`: the timer's page with a line for every past session. It also uses `dist/sit/sit.css`, the look the sit page had before
- `dist/sit/`: the sit page. `sit.mjs` leads through every moment of a sit, `gift.mjs` shows one that was for you, `water.mjs` draws the people as lines, `sky.mjs` moves the light, and `look.css` adds to the first page's `water.css`
- `dist/sit/hum.mjs`: a tone too low and quiet to hear, played while a bell is still to come in the timer, on the first page or in a sit, because phones put silent pages to sleep when the screen is dark
- `tests/timer.test.mjs`: timer behavior checks
- `tests/waves.test.mjs`: checks of the water's shape
- `tests/sea.test.mjs`: checks of the lines in the sea and their words
- `tests/water.test.mjs`: checks of the first page: its hours, measures, words, and what it keeps for use without the internet; and that every page finds all its parts
- `tests/app.test.mjs`: app interaction and persistence checks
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

The first page uses the timer's logic, the sit's bell and sea, and leaves its lines in the same sea as every other session. Its own choices are kept in this browser under `in-flow-water`. `dist/sw.js` keeps the page's own files, asks for the newest version first, and leaves the other pages alone.

## The timer

**in flow** is at https://linesonwater.com/timer/. It was the first page until December 2026. People who have notes or a session there find the way to it at the foot of the first page.

- Optional intention and help choosing a starting point
- 15, 25, and 45 minute presets, one and two hours, custom durations, and open-ended sessions
- A gentle time marker that keeps your session open, with an optional firm ending
- A quiet session view with pause, resume, and a hideable clock. With the clock hidden, two restless lines slowly settle, until at your chosen time they lie together as in flow's mark, and afterwards comes the question of how long it felt
- An optional bell that sounds once at your chosen time, the same bell that begins a sit
- An optional next-time note, brought back as your starting point for the same activity
- Light and dark themes, saving in the browser, and confirmations inside the page
- Its own page for the sea, where one or all of the lines can be let go

## Publishing

The `Publish GitHub Pages` workflow checks the timer and publishes `dist/` to https://linesonwater.com/ whenever changes are pushed to `main`. It can also be run manually from the repository's Actions tab. No build step is needed.

## Local data and sound

Intentions, preferences, and session state stay in each browser's local storage. They are not committed to this repository or shared with other visitors. Each session of a minute or more also leaves a line there: when it began, how long it was, where it paused, where your chosen time ended if you went on, and how long it felt if you answered. What the session was for is not kept with it. Your sea shows these lines beside the sits you have sat in the same browser, keeps the latest thousand, and lets you remove one or all of them. The bell rang on an Android phone after ten minutes with the screen off; other browsers and devices may still delay it while they sleep.

Choose **Open ended** to count active time without an alarm. For a timed session, **When time is up** contains the bell and ending options. **Keep going when time is up** is on by default for new sessions; the clock shows additional time without moving you to another screen. Switch it off for a firm ending.

When finishing, you can leave an optional starting point. Saving it brings that note back on your next visit for the same activity. Finishing without a note clears the previous starting point. Existing sessions from earlier app versions are migrated with their original timing behavior.
