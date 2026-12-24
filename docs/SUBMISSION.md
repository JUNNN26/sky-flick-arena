# Sky Flick Arena

Tagline: A 60-second booth aim trainer — pop the clouds, build the combo, beat the board.

## Inspiration
Cloud9 booths are about quick hands and friendly rivalry. I wanted a mini game anyone could walk up to, understand in five seconds, and finish in one minute, with a score worth arguing about.

## What it does
You get 60 seconds. Clouds drift across the sky and you click or tap them: normal clouds score, fast violet clouds are worth +25, gold clouds +50, and bomb clouds cost -30 and break your combo. Consecutive hits build a combo bonus. Every 12 seconds the game speeds up. When time runs out your score, accuracy and best combo are shown and saved to a local top-10 leaderboard, then the board resets clean for the next player. Mouse, touch, Space and R all work.

## How we built it
Plain HTML, CSS and vanilla JavaScript on Canvas — no build step, so it runs anywhere a browser does. Game rules live in logic.js as pure functions (spawning, scoring, combo, speed-up, leaderboard) and game.js handles rendering and input. That split let me test the rules headlessly: node --test passes 12/12, and a headless Chromium playthrough ran a full round start to score screen.

## JetBrains tooling
JetBrains Junie CLI (@jetbrains/junie) is set up in this repo with custom model profiles in .junie/models/ (DeepSeek via FreePi, Groq GPT-OSS, GLM). Honest note: Junie runs on 2026-12-24 failed with a network/template error ("Failed to build 'issue.md.junie_standalone'"), including a retry before submission, so the final review pass was done with node --test and headless Chromium instead. The Junie setup and profiles are committed so the workflow is reproducible.

## AI workflow
DeepSeek deepseek-v4.1-flash via FreePi generated logic.js, index.html and style.css first. FreePi hit capacity limits (409) on later files, so Groq gpt-oss-120b generated game.js, the tests and the docs. Everything was then checked by running the tests and playing the game headlessly; claims in this write-up only cover what actually runs.

## Challenges
Keeping the round fair at booth speed: targets speed up every 12 seconds without becoming unclickable, bombs punish spray-clicking, and pause/reset had to leave no leftover state between players. The Junie network error was the other blocker; I documented it instead of pretending it worked.

## Accomplishments
A complete, playable 60-second game in three static files, 12/12 unit tests, a verified full playthrough, and a live demo on GitHub Pages.

## What we learned
Separating pure game logic from rendering pays off immediately — the whole scoring system is testable without a browser. And when a tool fails, writing down exactly how it failed is more useful than a polished story.

## What's next
Themed target packs, a shared leaderboard across booths, and touch-first controls for phones.

Demo: https://junnn26.github.io/sky-flick-arena/
Repo: https://github.com/JUNNN26/sky-flick-arena
Category: Category 3 Event Mini Game. This is a second, substantially different entry from my DraftDesk Category 2 submission, per the multiple-submissions rule.
