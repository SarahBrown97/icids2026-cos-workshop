# Coming Out Simulator 2014: ICIDS 2026 workshop build

This is an unmodified copy of *Coming Out Simulator 2014* by Nicky Case, with one added file:
`js/workshop/workshop_logger.js`. The game and its source are public domain (code: Unlicense,
assets: CC0), so hosting this copy is permitted. Original: https://ncase.itch.io/coming-out-simulator-2014 ·
source: https://github.com/ncase/coming-out-simulator-2014

## What the build adds

- A session-code prompt before the game starts (e.g. `G3-I2` = group 3, interactor 2). The game
  waits until a code is entered, so no lines are missed. Never type names.
- Logging of every dialogue line (speaker and text), every set of options shown, the option chosen,
  the scene it leads to, the time taken to choose, chapter changes and the game's own state
  variables at the end of the run.
- A small panel (bottom right) with **Export log** and **New run**. Export downloads a JSON file
  and a CSV file containing every run stored in that browser.
- `analysis.html`: a log viewer. Open it from the same address as the game and click **Use logs stored in this browser**, or load exported JSON files. It shows run durations, time per chapter, the longest deliberations, which option positions were chosen, the path variables, and where runs diverged. It can also download a one-row-per-run summary CSV.
- The social-media share bar is hidden. Nothing else is changed, and nothing is sent over the network.

Logs live in the browser's localStorage, so export them before closing a private/incognito window.
Each new run in the same browser is numbered (`run_in_browser`), which makes replays visible.

## Hosting (pick one)

1. **GitHub Pages:** create a repository, upload the contents of this folder, enable Pages.
2. **itch.io:** zip the folder, upload as an HTML game, set "This file will be played in the browser".
3. **Offline fallback:** on any laptop with Python, run `python3 -m http.server` inside this folder
   and open `http://localhost:8000`. (Opening `index.html` directly from disk may stall on the
   loading screen because the sounds cannot load from `file://`.)

Pin the version you use (e.g. a Git tag) and cite it, so the session can be replicated exactly.

## CSV columns

`session_code, session_id, run_in_browser, type, t_ms, iso, chapter, speaker, text, options,
chosen, chosen_index, n_options, leads_to, latency_ms`

- `type` is one of `line`, `choices_shown`, `choice`, `chapter`, `skip` (a click on the scene to jump ahead while no options are shown), `scene_clear`, `end`.
- `t_ms` is milliseconds since the session code was entered.
- `latency_ms` (choice rows) is the time from options appearing to the click.
- `leads_to` is the name of the scene the choice leads to, or the option text when the branch is
  inline. The JSON export also holds `final_state`: the game's variables at the end of the run
  (e.g. `told_jack`, `blame`, `punched`), a compact record of the path.

Note: the game auto-advances dialogue at its own reading pace, and a click on the scene skips ahead.
So `t_ms` between lines (and the count of `skip` rows) reflects the game's pacing and the player's skipping, not reading time alone.
