# Random Selector Wheel

This project is a simple random selection wheel implemented in HTML5 and JavaScript.
It allows you to define your own options, store them in the browser's local storage,
and spin a wheel to randomly choose one.

## Features

- Four ways to pick, on tabs under the title: a wheel, a card draw, a slot machine and a
  capsule machine whose knob can be turned by hand, each with one obvious button to start it
- Four themes: Cute, Glassmorphism, Casino Royale and Cyberpunk. First-time visitors get
  Cute; anyone who already has data saved keeps the theme they had
- Sound effects for spinning and celebrating
- Options can be toggled on/off without deletion
- Each option gets its own emoji, changeable through a searchable picker
- Results are shown in a pop-up modal
- Save sets of options into named groups for later loading, shown in full rather than
  cut off after a character or two (and with the whole name in a tooltip when it is
  long enough to need clamping), each with its option count and a corner ✕ to remove it
- Required fields say so in the page, in the current theme, instead of leaning on the
  browser's own grey validation bubble
- One-click sharing: copy a link that carries your options to anyone else
- Destructive actions (reset, delete a group, overwrite a saved name) ask first
- Keyboard and screen-reader friendly: every mode can be played without a mouse
- Made for phones: the wheel and its button share the first screen, side by side when the
  phone is turned, and saved groups fold away
- Installs as an app and works offline
- Honours the system's reduced-motion setting
- Uses `window.crypto.getRandomValues` for stronger randomness

Open `index.html` in a browser or deploy it via GitHub Pages to use it.

## Sharing

Options normally live only in your own browser's local storage, so other people
cannot see them. Press **Share** (or the 🔗 button next to a saved group) to get a
link with the options encoded in its `#s=` fragment, already copied to your
clipboard. On phones the native share sheet is offered too.

When someone opens that link the app asks before replacing their current options;
after loading, a shared group is also stored under its name so they can reload it
later. The fragment stays in the browser and is never sent to a server, so this
works on GitHub Pages with no backend. Very long lists make long links — some chat
apps truncate them, and a warning appears past ~4000 characters.

A share link can also be pasted into the **Add option** field.

## Installing

In Chrome and Edge an **Install app** button appears at the top. On an iPhone or iPad use
Safari's **Share → Add to Home Screen**. After the first visit the page opens without a
connection, installed or not.

On iPhones the installed app keeps its own data, separate from Safari's. To bring options
over, press **Share** in Safari and paste the link into the app's **Add option** field.

## Icons

Every option carries an emoji, drawn from a pool of ~190 grouped into **Faces,
Animals, Food, Play, Places, Nature** and **Things**. New options take an icon
nothing else is using, so a list only starts repeating past the size of the pool.

Click the emoji button on any row to open the picker: search by keyword
(`noodle`, `luck`, `cat`) or by group name, hit **Random** for an unused one,
**None** for no icon at all, or type/paste your own in the field at the bottom —
handy for flags, letters, or anything the pool doesn't cover. The grid takes
arrow keys, Enter picks the first search match, and Escape closes.

To change the pool itself, edit `ICON_GROUP_SOURCE` in `wheel.js`. Each entry is
`"emoji keyword keyword…"`, where the keywords are what the search box matches.
Stick to single code point emoji: icons travel inside share links, which cap each
one at four UTF-16 units.

## Development

The site has no build step: what is in the repository is what GitHub Pages serves.

| File | What it holds |
| --- | --- |
| `index.html` | Markup and share-preview tags |
| `styles.css` | All styling; each theme is a `[data-theme="…"]` block |
| `theme.js` | Picks the theme before the first paint |
| `gacha.js` | The capsule machine |
| `wheel.js` | Everything else |
| `sw.js` | The offline copy; online, the network always comes first |
| `manifest.webmanifest`, `icon-*.png` | How the installed app looks |
| `scripts/stamp.js` | Marks files with their version, see below |
| `tests/` | Playwright tests, run on every push |

Run `npm run stamp` before committing any change to the site. It updates the `?v=` marks in
`index.html` and the file list in `sw.js`, so nobody gets a new page with an old cached
script. The tests fail if it was forgotten.

The tests need Node 20 or newer:

```bash
npm ci
npx playwright install chromium webkit
npm test
```

`npm start` serves the site locally. `tests/share.spec.js` holds a share link made by
an earlier version; it must keep opening, so never regenerate it to make a test pass.
