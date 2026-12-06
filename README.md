# QuitQuest

A gamified web app demo that helps people quit vaping. Users earn **Quit Coins** for staying vape-free, completing quests, and using cravings helpers.

Built with plain HTML, CSS and JavaScript (no libraries).

## Features

- **Home**: daily and required quests, a Quit Coins tracker, and a vape-free timer with a START button (tap the timer to reset)
- **Milestones**: rewards from 8 hours to 90 days (50 coins, rising by 50, capped at 500)
- **Cravings helpers**:
  - Breath: 4-7-8 breathing exercise
  - Gaming: 3x3 tile-swap puzzle
  - Move: walking tips with optional GPS tracking (10 coins per 0.2 km)
  - Grounding: 5-senses exercise
- **Store**: spend coins on an extra quest slot and timer color skins
- Progress is saved in the browser with `localStorage`

## Running it

1. Open the folder in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.

GPS tracking only works on `localhost` or `https`.

## Demo tools

The **DEMO** button in the bottom-right corner skips time forward (+1 hour, +8 hours, +1 day) and can wipe all saved data, so milestones can be shown during a presentation.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page layout |
| `style.css` | Colors and layout |
| `script.js` | App logic |
