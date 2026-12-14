/* Job File Name: the second tool on the page.
   Turns "HEW-875: Holiday Mocktail Video" into "HEW-875_HolidayMocktail_Video".
   Separate from script.js, and like it, sends and stores nothing. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const jobInput  = $("job-input");
  const wordsEl   = $("job-words");
  const hintEl    = $("job-hint");
  const nameField = $("job-result");
  const resetBtn  = $("job-reset");
  const copyBtn   = $("job-copy");
  const noteEl    = $("job-note");

  // Removed from each word: characters unsafe in file names, periods,
  // curly versions of the quotes, and invisible characters.
  const UNSAFE = /[:\/\\"'*?<>|.“”„‘’′″\p{Cc}\p{Cf}]/gu;

  let jobNumber = "";
  let words = [];       // { text, clean, kept, underscoreAfter, chip, gap }
  let edited = false;   // true once the file name has been changed by hand
  let previousJob = "";

  /* ---------------- Reading the job name ---------------- */
  // Capitalizes the first letter only, so "HMO" stays "HMO".
  const cleanWord = (text) =>
    text.replace(UNSAFE, "")
      .replace(/^([^\p{L}\p{N}]*)(\p{L})/u, (_, before, letter) => before + letter.toUpperCase());

  function readJob(line, keepChoices) {
    const colon = line.indexOf(":");
    jobNumber = colon > 0 ? line.slice(0, colon).trim() : "";
    const old = words;
    words = line.slice(colon + 1).split(/\s+/)
      .map((text) => ({ text, clean: cleanWord(text), kept: true, underscoreAfter: false }))
      .filter((w) => w.clean);

    if (keepChoices) {
      // Small typed fix: carry over taps for the unchanged words at each end.
      const carry = (from, to) => {
        if (!from || !to || from.text !== to.text) return false;
        to.kept = from.kept;
        to.underscoreAfter = from.underscoreAfter;
        return true;
      };
      const shorter = Math.min(old.length, words.length);
      let start = 0;
      while (start < shorter && carry(old[start], words[start])) start++;
      let end = 1;
      while (end <= shorter - start && carry(old[old.length - end], words[words.length - end])) end++;
    }
  }

  function buildName() {
    let name = jobNumber;
    let started = false;
    let underscore = Boolean(jobNumber);
    for (const w of words) {
      if (w.kept) {
        name += (underscore ? "_" : "") + w.clean;
        started = true;
        underscore = false;
      }
      if (started && w.underscoreAfter) underscore = true;
    }
    return name;
  }

  /* ---------------- Words and gaps ---------------- */
  function drawWords() {
    wordsEl.replaceChildren(...words.map((w, i) => {
      const unit = document.createElement("span");
      unit.className = "job-unit";

      w.chip = document.createElement("button");
      w.chip.type = "button";
      w.chip.className = "chip";
      w.chip.textContent = w.text;
      w.chip.addEventListener("click", () => { w.kept = !w.kept; update(); });
      unit.append(w.chip);

      if (i < words.length - 1) {
        w.gap = document.createElement("button");
        w.gap.type = "button";
        w.gap.className = "gap";
        w.gap.setAttribute("aria-label", `Underscore between ${w.text} and ${words[i + 1].text}`);
        w.gap.addEventListener("click", () => { w.underscoreAfter = !w.underscoreAfter; update(); });
        unit.append(w.gap);
      }
      return unit;
    }));
  }

  /* ---------------- Keeping the screen up to date ---------------- */
  let noteTimer;
  function showNote(message) {
    clearTimeout(noteTimer);
    const standing = edited
      ? "Edited by hand. Tapping words won't change it until you tap Reset."
      : "";
    noteEl.textContent = message || standing;
    if (message) noteTimer = setTimeout(() => showNote(), 2500);
  }

  // The file name box grows so a long name is always fully visible.
  function fitNameField() {
    nameField.style.height = "auto";
    nameField.style.height =
      nameField.scrollHeight + nameField.offsetHeight - nameField.clientHeight + "px";
  }

  function update() {
    const firstKept = words.findIndex((w) => w.kept);
    const lastKept = words.map((w) => w.kept).lastIndexOf(true);
    words.forEach((w, i) => {
      w.chip.setAttribute("aria-pressed", String(w.kept));
      if (!w.gap) return;
      w.gap.setAttribute("aria-pressed", String(w.underscoreAfter));
      // A gap only matters when there's a word left on both sides of it.
      w.gap.disabled = firstKept === -1 || i < firstKept || i >= lastKept;
    });

    const job = jobInput.value.trim();
    hintEl.textContent = !job
      ? "Your words will appear here."
      : !job.includes(":")
        ? "No colon found, so there's no job number. Tap a word to remove it, or a gap to add an underscore."
        : "Tap a word to remove it, or a gap to add an underscore. Tap again to undo.";

    if (!edited) nameField.value = buildName();
    resetBtn.hidden = !edited;
    fitNameField();
    showNote();
  }

  /* ---------------- The job name box ---------------- */
  let justPasted = false;

  function jobChanged(isNewJob) {
    if (isNewJob) edited = false;
    readJob(jobInput.value, !isNewJob);
    previousJob = jobInput.value;
    drawWords();
    update();
  }

  jobInput.addEventListener("paste", (event) => {
    if (!event.clipboardData) return;
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain")
      .replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
    if (!text) return;
    // A whole job name (it has a colon) replaces whatever was in the box.
    if (text.includes(":")) jobInput.select();
    justPasted = true;
    if (!document.execCommand("insertText", false, text)) {
      jobInput.setRangeText(text, jobInput.selectionStart, jobInput.selectionEnd, "end");
      jobChanged(true);
    }
    justPasted = false;
  });

  jobInput.addEventListener("input", (event) => {
    const pasted = justPasted
      || /^insertFrom(Paste|Drop)/.test(event.inputType || "")
      // Some phone keyboards paste without saying so: many characters at once.
      || (previousJob === "" && jobInput.value.length > 1);
    jobChanged(pasted);
  });

  /* ---------------- The file name box ---------------- */
  nameField.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.isComposing) event.preventDefault();
  });

  nameField.addEventListener("input", () => {
    if (/[\r\n]/.test(nameField.value)) nameField.value = nameField.value.replace(/[\r\n]+/g, "");
    edited = nameField.value !== buildName();
    update();
  });

  // Reset drops the hand edit and goes back to the name built from the words.
  resetBtn.addEventListener("click", (event) => {
    edited = false;
    update();
    if (event.detail === 0) nameField.focus(); // keyboard users keep their place
  });

  window.addEventListener("resize", fitNameField);

  /* ---------------- Copy ---------------- */
  let copyTimer;
  copyBtn.addEventListener("click", async () => {
    const name = nameField.value.trim();
    if (!name) return showNote("Paste a job name first.");
    let ok = false;
    try {
      await navigator.clipboard.writeText(name);
      ok = true;
    } catch {
      nameField.select();
      ok = document.execCommand("copy");
    }
    if (!ok) return showNote("Couldn't copy. Select the file name and press Ctrl/Cmd+C.");
    copyBtn.textContent = "Copied!";
    copyBtn.classList.add("copied");
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.textContent = "Copy File Name";
      copyBtn.classList.remove("copied");
    }, 1600);
  });

  jobChanged(true);
})();
