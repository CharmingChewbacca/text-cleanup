/* Text Cleanup — all the logic. Your editable lists live in settings.js.
   Nothing here sends or stores your text: it only lives in the text box. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const textBox    = $("text");
  const wordCount  = $("word-count");
  const charCount  = $("char-count");
  const keepBreaks = $("keep-breaks");
  const undoBtn    = $("undo-btn");
  const copyBtn    = $("copy-btn");
  const statusEl   = $("status");

  // A "word" is letters/numbers, optionally joined by apostrophes (don't, O'Neil).
  const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const SMALL_WORDS = new Set(TITLE_CASE_SMALL_WORDS.map((w) => w.toLowerCase()));

  /* ---------------- Custom words ---------------- */
  const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const customPatterns = CUSTOM_WORDS
    .map((w) => w.trim())
    .filter(Boolean)
    .map((word) => ({
      word,
      // Whole-word match, any capitalization, any spacing between the words.
      re: new RegExp(
        "(?<![\\p{L}\\p{N}])" +
          escapeRegExp(word).replace(/\s+/g, "[ \\t]+") +
          "(?![\\p{L}\\p{N}])",
        "giu"
      ),
    }));

  function applyCustomWords(text) {
    for (const { word, re } of customPatterns) text = text.replace(re, () => word);
    return text;
  }

  /* ---------------- Case changes ---------------- */
  const capitalize = (w) => w.charAt(0).toUpperCase() + w.slice(1);

  function toTitleCase(text) {
    // Each line is treated as its own title.
    return text.split("\n").map((line) => {
      const lower = line.toLowerCase();
      const words = [...lower.matchAll(WORD)];
      let out = "";
      let pos = 0;
      words.forEach((m, i) => {
        const before = lower.slice(pos, m.index);
        const isFirstOrLast = i === 0 || i === words.length - 1;
        // Also capitalize right after a colon or end of a sentence ("Part 2: The End").
        const startsPhrase = /[:.!?]["'”’)]*\s+["'“‘(]*$/.test(before);
        const keepSmall = SMALL_WORDS.has(m[0]) && !isFirstOrLast && !startsPhrase;
        out += before + (keepSmall ? m[0] : capitalize(m[0]));
        pos = m.index + m[0].length;
      });
      return out + lower.slice(pos);
    }).join("\n");
  }

  function toSentenceCase(text) {
    return text
      .toLowerCase()
      // First letter of the text, of each line, and after . ! or ?
      .replace(/(^\s*|[.!?]["'”’)\]]*\s+|\n[ \t]*)(["'“‘(\[]*)(\p{L})/gu,
        (_, gap, open, letter) => gap + open + letter.toUpperCase())
      // A lone "i" (also i'm, i'll, i've, i'd)
      .replace(/(?<![\p{L}\p{N}'’])i(?![\p{L}\p{N}])/gu, "I");
  }

  const caseChangers = {
    upper:    (t) => (CUSTOM_WORDS_IN_UPPERCASE ? applyCustomWords(t.toUpperCase()) : t.toUpperCase()),
    lower:    (t) => applyCustomWords(t.toLowerCase()),
    title:    (t) => applyCustomWords(toTitleCase(t)),
    sentence: (t) => applyCustomWords(toSentenceCase(t)),
  };

  /* ---------------- Cleanup helpers ---------------- */
  function cleanPasted(text) {
    return text
      .replace(/\r\n?|[\u2028\u2029]/g, "\n")           // Windows/odd line endings -> normal
      .replace(/[\u00A0\u202F\u2007]/g, " ")            // non-breaking spaces -> normal spaces
      .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, ""); // invisible characters
  }

  // Joins lines that were broken mid-paragraph, but keeps paragraphs apart:
  // a blank line between paragraphs stays (as exactly one blank line).
  const removeLineBreaks = (text) =>
    text
      .split(/\n[ \t]*\n\s*/)                          // split into paragraphs
      .map((para) => para.replace(/[ \t]*\n[ \t]*/g, " "))  // join lines inside each
      .join("\n\n");

  const removeExtraSpaces = (text) =>
    text
      .replace(/[ \t]+/g, " ")    // runs of spaces/tabs → one space
      .replace(/ ?\n ?/g, "\n")   // no stray spaces at line starts/ends
      .replace(/\n{3,}/g, "\n\n") // several blank lines in a row → one
      .trim();


  /* ---------------- Auto-growing text box (phones only) ---------------- */
  // Same breakpoint as style.css. On desktop the box keeps its own height.
  const smallScreen = window.matchMedia("(max-width: 899px)");
  const startHeight = () => parseFloat(getComputedStyle(textBox).lineHeight) * 5 + 39;
  function autoGrow() {
    if (!smallScreen.matches) return;
    const scrollY = window.scrollY;      // stop the page jumping while we measure
    textBox.style.height = "auto";
    const border = textBox.offsetHeight - textBox.clientHeight;
    const needed = textBox.scrollHeight + border;
    textBox.style.height = Math.max(needed, startHeight()) + "px"; // CSS max-height caps it
    window.scrollTo(0, scrollY);
  }
  smallScreen.addEventListener("change", () => {
    textBox.style.height = "";           // start fresh when the layout switches
    autoGrow();
  });

  /* ---------------- Text box as tall as the tools (desktop only) ---------------- */
  // Measures from the top of the tools column to the bottom of the Copy Text row,
  // again each time the column changes (like when Find and replace opens).
  // style.css uses the number on desktop only.
  const tools = document.querySelector(".controls");
  const lastRow = tools.querySelector(".actions");
  new ResizeObserver(() => {
    const height = lastRow.getBoundingClientRect().bottom - tools.getBoundingClientRect().top;
    textBox.style.setProperty("--tools-height", height + "px");
  }).observe(tools);

  /* ---------------- Counts ---------------- */
  function updateCounts() {
    autoGrow();
    const text = textBox.value;
    const words = (text.match(/\S+/g) || []).length;
    const chars = Array.from(text).length; // counts emoji as 1
    wordCount.textContent = words.toLocaleString();
    charCount.textContent = chars.toLocaleString();
    wordCount.parentElement.lastChild.textContent = words === 1 ? " word" : " words";
    charCount.parentElement.lastChild.textContent = chars === 1 ? " character" : " characters";
  }

  /* ---------------- Status message ---------------- */
  let statusTimer;
  function say(message) {
    statusEl.textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (statusEl.textContent = ""), 2500);
  }

  /* ---------------- Undo ---------------- */
  const history = [];
  function setText(newText, doneMessage) {
    if (newText === textBox.value) {
      say(textBox.value ? "Nothing to change." : "Paste some text first.");
      return false;
    }
    history.push(textBox.value);
    if (history.length > 100) history.shift();
    undoBtn.disabled = false;
    textBox.value = newText;
    updateCounts();
    if (doneMessage) say(doneMessage);
    return true;
  }

  undoBtn.addEventListener("click", () => {
    if (!history.length) return;
    textBox.value = history.pop();
    undoBtn.disabled = history.length === 0;
    updateCounts();
    say("Undone.");
  });

  /* ---------------- Paste: always plain text ---------------- */
  textBox.addEventListener("paste", (event) => {
    if (!event.clipboardData) return; // let the browser handle it
    event.preventDefault();
    let text = cleanPasted(event.clipboardData.getData("text/plain"));
    if (!keepBreaks.checked) text = removeLineBreaks(text);
    textBox.focus();
    // insertText keeps the browser's own Ctrl/Cmd+Z working after a paste.
    const inserted = document.execCommand && document.execCommand("insertText", false, text);
    if (!inserted) {
      textBox.setRangeText(text, textBox.selectionStart, textBox.selectionEnd, "end");
      updateCounts();
    }
  });

  textBox.addEventListener("input", updateCounts);

  /* ---------------- Buttons ---------------- */
  const caseNames = { upper: "UPPERCASE", lower: "lowercase", title: "Title Case", sentence: "Sentence case" };
  document.querySelectorAll("[data-case]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.case;
      setText(caseChangers[kind](textBox.value), `Changed to ${caseNames[kind]}.`);
    });
  });

  $("spaces-btn").addEventListener("click", () => {
    setText(removeExtraSpaces(textBox.value), "Extra spaces and blank lines removed.");
  });


  // Open/close the Find and replace section (closed when the page loads).
  $("find-toggle").addEventListener("click", (event) => {
    const btn = event.currentTarget;
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    $("find-form").hidden = !open;
  });

  // Find and replace (press Enter in either box, or click Replace all).
  $("find-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const find = $("find-input").value;
    const replacement = $("replace-input").value;
    if (!find) return say("Type what to find first.");
    if (!textBox.value) return say("Paste some text first.");
    const re = new RegExp(escapeRegExp(find), $("match-case").checked ? "g" : "gi");
    const count = (textBox.value.match(re) || []).length;
    if (!count) return say(`“${find}” wasn't found.`);
    setText(textBox.value.replace(re, () => replacement),
      `Replaced ${count} ${count === 1 ? "match" : "matches"}.`);
  });


  $("clear-btn").addEventListener("click", () => {
    setText("", "Cleared. Click Undo to bring it back.");
    textBox.focus();
  });

  // Line-break switch. Turning it off removes breaks now and from future pastes.
  // Turning it back on restores them, as long as you haven't edited in between.
  let beforeBreaksRemoved = null;
  let afterBreaksRemoved = null;
  keepBreaks.addEventListener("change", () => {
    if (!keepBreaks.checked) {
      const before = textBox.value;
      if (/\n/.test(before) && setText(removeLineBreaks(before), "Line breaks removed. Paragraphs kept.")) {
        beforeBreaksRemoved = before;
        afterBreaksRemoved = textBox.value;
      } else {
        say("Line breaks will be removed from pasted text.");
      }
    } else {
      if (beforeBreaksRemoved !== null && textBox.value === afterBreaksRemoved) {
        setText(beforeBreaksRemoved, "Line breaks restored.");
      } else {
        say("Line breaks will be kept from now on.");
      }
      beforeBreaksRemoved = afterBreaksRemoved = null;
    }
  });

  /* ---------------- Copy ---------------- */
  let copyTimer;
  async function copyText() {
    const text = textBox.value;
    if (!text) return say("Nothing to copy yet.");
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Older-browser fallback: select the text and copy it.
      textBox.select();
      ok = document.execCommand("copy");
      textBox.setSelectionRange(textBox.value.length, textBox.value.length);
    }
    if (!ok) return say("Couldn't copy. Select the text and press Ctrl/Cmd+C.");
    copyBtn.textContent = "Copied!";
    copyBtn.classList.add("copied");
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.textContent = "Copy Text";
      copyBtn.classList.remove("copied");
    }, 1600);
  }
  copyBtn.addEventListener("click", copyText);

  updateCounts();
})();
