# Text Cleanup

A simple text cleanup tool that runs entirely in your browser. Paste text to strip its formatting, change its case, remove extra spaces, blank lines or line breaks (keeping paragraphs), find and replace, see word and character counts, and copy the result.

Below it, **Job File Name** turns a job name like `HEW-875: Holiday Mocktail Video` into a file name like `HEW-875_HolidayMocktail_Video`. Tap words to remove them, tap gaps to add underscores, or edit the result by hand.

**Private by design:** there is no server and no storage. Your text never leaves the page, and the page's security settings block it from sending anything anywhere.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page: text box and buttons |
| `style.css` | How it looks |
| `settings.js` | **Your custom words** and Title Case small words. Edit this one |
| `script.js` | How the Text Cleanup buttons work |
| `job-file-name.js` | How the Job File Name tool works |
| `favicon.svg` | Browser tab icon |
| `favicon-32x32.png`, `favicon-16x16.png` | Tab icons for browsers that can't use the SVG |
| `apple-touch-icon.png` | iPhone home screen icon |

## Adding a custom word

Open `settings.js` and add a line to `CUSTOM_WORDS`, for example:

```js
const CUSTOM_WORDS = [
  "Morgan Creative",
  "Dudes & Dads",
  "iPhone",
];
```
