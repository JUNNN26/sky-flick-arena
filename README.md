# Sky Flick Arena – Cloud9 x JetBrains Category 3 Event Mini‑Game (Second Entry)

Welcome to **Sky Flick Arena**, the fast‑paced 60‑second booth aim‑trainer that lets you blast clouds, rack up combos, and chase high scores on a local leaderboard. This version is a brand‑new implementation – completely different from the draft tool we used before – built with vanilla JavaScript and the HTML Canvas API.

---

## 🎮 What You’ll Do

- **Shoot cloud targets** that drift across the sky.
- **Fast violet clouds** are worth **+25 points**.
- **Gold clouds** are worth **+50 points**.
- **Bomb clouds** cost you **‑30 points** and **break your combo**.
- Every successful hit adds to a **combo counter**; the longer the streak, the bigger the bonus.
- The game **speeds up every 12 seconds**, making it harder to keep the combo alive.
- After 60 seconds the round ends and your score is saved to a **local leaderboard** (top 10, stored in `localStorage`).

---

## ⌨️ Controls

| Action | Mouse / Touch | Keyboard |
|--------|---------------|----------|
| Fire / Click a cloud | Click / Tap | `Space` or `R` (reset) |
| Pause / Resume | Click the pause button (or tap the screen) | `Space` (toggles pause) |
| Reset the game | Click the reset button | `R` |

The game works on both desktop and mobile browsers.

---

## 🚀 How to Run

1. **Clone or download** the repository.  
2. Open `index.html` in any modern browser **or** visit the live demo on GitHub Pages (the repo’s `gh‑pages` branch).  
3. Press **Space** to start, then let the clouds fly!

No build step is required – everything runs straight from the static files.

---

## 🛠️ Tech Stack

- **HTML5 Canvas** – rendering the sky, clouds, and UI.
- **Vanilla JavaScript (ES2022)** – all game logic lives in `logic.js`.
- **CSS** – minimal styling for the UI and leaderboard.
- **Node.js** – used only for running the test suite (`node --test`).

---

## ✅ Testing

The project ships with **12 unit tests** that cover:

- Cloud spawning and movement
- Scoring and combo calculations
- Bomb penalty handling
- Speed‑up timing
- Leaderboard persistence
- Pause / reset behavior
- Touch vs. mouse input handling

Run them with:

```bash
node --test
```

All tests pass in a headless Chromium environment as well.

---

## 📚 Methodology

1. **Design first** – we sketched the game flow on paper, defined the scoring rules, and mapped out the UI layout.  
2. **Iterative development** – each feature (spawning, scoring, combo, speed‑up) was added in its own commit, with tests written before the code (TDD).  
3. **Separation of concerns** – rendering lives in `render.js`, pure game state lives in `logic.js`, and UI glue in `main.js`. This makes the core logic easily testable.  
4. **Performance checks** – we profiled the canvas loop to keep the frame rate above 60 fps even at the highest speed.  
5. **Accessibility** – all actions are also keyboard‑driven, and the UI scales for touch devices.

---

## 🧰 JetBrains Tooling (Junie CLI)

We used the **Junie CLI** (`@jetbrains/junie`) to automate builds, static analysis, and code reviews.

- **Model profiles** are stored under `.junie/models/`:
  - `deepseek-v4.1-flash.json` – DeepSeek via FreePi (primary generator)
  - `glm-openrouter.json` – GLM via OpenRouter (fallback)
  - `gpt-oss-groq.json` – GPT‑OSS via Groq (last‑resort)

During the event (2026‑12‑24) Junie hit a network/template error, so we verified the build and review steps locally with `node --test` and a headless Chromium run. The fixes were committed and the CI now runs without external calls.

---

## 🤖 AI Workflow (Honest Disclosure)

1. **Initial scaffolding** – DeepSeek (FreePi) generated the folder layout, basic HTML, and starter CSS.  
2. **Logic generation** – The same model produced a first draft of `logic.js`.  
3. **Capacity error** – FreePi returned a 409 (capacity) for the final iteration, so we switched to Groq’s `gpt‑oss‑120b` model as a fallback.  
4. **Human review** – All AI‑generated code was manually inspected, refactored for readability, and covered with unit tests.  
5. **Final polish** – Junie runs failed with a network/template error (see below), so final checks were node --test + headless Chromium.

All assets (cloud sprites, UI icons) are original creations; no Riot Games IP is used.

---

## 📄 License

This project is released under the **MIT License**. See the `LICENSE` file for details.
