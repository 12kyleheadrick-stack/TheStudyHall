# AI Smart Study Planner

Calc 1 algebra prep for Calc 2 - Dec 10 to Jan 8.

## Features
- Top progress bar: Xh done / Yh total + percent
- Weeks 1-5, chronological Dec 10 - Jan 8
- Videos (direct YouTube watch links only, verified IDs), 18 practice problems
- Flashcards (left, sticky) - Previous / Flip / Next / Shuffle
- Optional Mini Quizzes (right, sticky)
- Stopwatch + Break length + Take a Break
- Availability - Recommended = Remaining / Days Left, Current Avg = availability avg
- Themes - collapsible Themes button with RGB wheel + hex + presets. Single accent = chosen color. All text auto-adjusts contrast.

## Saving
GitHub Pages version saves in your browser (localStorage). No shared database.

## Run locally
npm install
npm run dev

## Publish to GitHub Pages
1. Create a new repo on github.com (e.g. study-planner), do not add a README there.
2. git init, git add ., git commit -m 'Add study planner', git branch -M main, git remote add origin https://github.com/YOUR-USERNAME/study-planner.git, git push -u origin main
3. In repo: Settings -> Pages -> Build and deployment -> Source: GitHub Actions
4. Site will be at https://YOUR-USERNAME.github.io/study-planner/
