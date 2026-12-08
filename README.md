# Decodify: Decode December Online Preliminary Starter

Decodify is a 2D Phaser 3 + TypeScript platformer starter kit for the **Decode December: Online Preliminary Hackathon** (5 hours, top 50 teams qualify for the Onsite Final).

**Signal Lost** is a four-level campaign: follow the Keepers, restore the tower uplink, and outrun your own echo to reach the core.

## Prerequisites and quickstart

Install **Node 22.12+ LTS** before the hackathon starts (`node -v` to verify).

```bash
npm install
npm run dev
```

On Windows PowerShell, if `npm` fails with a script execution policy error, run `npm.cmd` (or use Command Prompt or Git Bash). Open the printed URL, press Enter twice, and play.

## Keep the name

The game must remain named **Decodify** across the title screen, browser tab (`index.html`), this README heading, and `package.json`. Change the levels, hero, story, mechanics, art, and audio, but keep the name so judging compares every team against the same baseline.

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or Left / Right |
| Jump | `Space`, `W`, `Z`, or Up |
| Drop through one-way platforms | `Down` or `S` |
| Pause | `Esc` or `P` |
| Restart level | `R` |
| Unlock all levels (Level Select) | `U` |
| Tuning panel | `~` (backtick) |
| Erase saved progress | `R` twice on the title screen |

Touch devices get on-screen controls automatically. Signal Lost generates its sound effects in the browser after the first input; no audio files or network access are required.

## Hackathon rules and judging

- **Time and cutoff:** 5 hours. The top 50 teams qualify for the Onsite Final.
- **AI coding assistants:** Cursor, Copilot, Claude, Codex, and similar tools are allowed. Test and understand every change you submit.
- **Originality rule:** Copying tutorial examples from [docs/CHALLENGES.md](docs/CHALLENGES.md) (`Bouncer`, `Gem`, `npc.keeper`) unchanged only meets the minimum `R3`/`R4` baseline. High Creativity scores require original mechanics, enemies, level design, or visual identity.
- **Deliverables:** Your GitHub repository (or project folder), a **2 to 5 minute demo or explanatory video** showing your changes and gameplay, and a short change summary in your README (plus offline AI proof if you implement the AI track; a live URL is optional).

### Scoring rubric (100% Base + Up to 15% Bonus)

| Criterion | Weight | What judges look for |
| :--- | :---: | :--- |
| Gameplay and Fun | 30% | Playable, readable, fair progression, enjoyable for a first-time player |
| Technical Execution | 25% | Clean data-driven code, zero console errors, passes `npm run check` |
| Creativity and Identity | 25% | Original mechanics, enemies, level ideas, art, or theme |
| Craft and Polish | 20% | Controls, visual readability, juice, feedback, audio |
| AI Integration (Optional Bonus) | Up to +15% | Runtime AI feature (dialogue, levels, cast) with graceful offline fallback |

A strong non-AI game competes at full 100% weight. If you add AI, the game must still boot and finish with the AI gateway switched off.

## Levels

- **1-1 “First Steps”** introduces movement and sentries; **1-2 “The Toolkit”** adds a moving lift, a spring, and drop-through rails.
- **1-3 “Relay Tower”**: touch a relay to swap blue-cross and red-stripe bridges. Practice on the runway, then hit relays in midair to make your next landing solid.
- **1-4 “Corrupted Core”**: the Echo Glitch appears after a three-second countdown and replays your own path. Keep moving across the relay bridges and timed Glitch Blocks; lime is the warning that a block is about to turn off.

## Mechanics

- **Signal Relay:** Touch or jump into a switch to flip which color is solid. Crosses mark blue bridges; stripes mark red. A short cooldown prevents repeated toggles.
- **Glitch Blocks:** Timed platforms cycle from solid to lime warning to ghosted. Use the warning to plan your next jump.
- **Echo Glitch:** A hostile replay retraces your movements three seconds after you make them. Restarting clears the trail.

## Oracle and offline play

The game runs fully offline by default, with all levels, authored dialogue, and retry hints available. Speaking to Keeper or Oracle immediately shows authored dialogue; a valid model reply can update their next lines using the level, theme, deaths, and score. Losing three lives in the same obstacle zone shows an authored hint immediately and again on your next attempt. If enabled, the Oracle can rephrase it with one request per zone per browser session, including retries. Requests never block play, and invalid replies, outages, or the 25-second timeout leave the authored text in place.

The HUD says **ORACLE: ONLINE** after a valid response and **ORACLE: OFFLINE** before the first valid response or after a failed request. The model supplies text only; it never changes physics, unlocks, levels, or scores.

### Enable the Oracle with Groq

1. Copy `.env.example` to `.env.local`.
2. Set the following values and put your Groq key in the server-only `FREELLMAPI_KEY` field:

   ```dotenv
   VITE_AI_ENABLED=true
   VITE_AI_BASE_URL=/llm/v1
   VITE_AI_MODEL=openai/gpt-oss-20b
   VITE_AI_REASONING_EFFORT=low
   FREELLMAPI_URL=https://api.groq.com/openai
   FREELLMAPI_KEY=
   ```

3. Restart `npm run dev`, start 1-1, and walk into Keeper. To try adaptive hints, lose three lives at the same obstacle and select **Try again**.

Vite adds the key when proxying the request upstream; the browser never receives it. Keep the dev server local and never commit `.env.local` or put a key in a `VITE_` variable. To demo fallback, set `VITE_AI_ENABLED=false` (or remove `.env.local`) and restart Vite. Static builds work offline; live Oracle access on a hosted build requires a server-side proxy that you operate. See [docs/AI.md](docs/AI.md) for other OpenAI-compatible gateways.

## Credits

- **Forkship / Decode December:** [Decodify Starter](https://github.com/Forkship/Decodify_Starter), base game and workshop materials.
- **Game and tooling:** [Phaser](https://phaser.io/) and Arcade Physics, [TypeScript](https://www.typescriptlang.org/), [Vite](https://vite.dev/), [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/), and [Prettier](https://prettier.io/).
- **Art and audio:** Signal Lost's art and sound effects are generated in-game with Canvas and Web Audio. No external game artwork or audio is required.
- **Optional runtime AI:** [Groq](https://groq.com/) serves OpenAI's gpt-oss-20b via its OpenAI-compatible API. A compatible local gateway such as [FreeLLMAPI](https://freellmapi.co/) can be used instead.

## Project map

```text
src/
  main.ts                 Phaser config + scene list
  types.ts                shared, Phaser-free data types
  ai/                     OpenAI-compatible client and optional Oracle
  config/                 game size, depth, physics tuning, themes
  core/                   event bus, entity registry, procedural art, animations
  content/                hero spec + custom entity registrations
  data/legend.ts          map character -> tile kind rules
  entities/               Player, Enemy, Walker, Coin, Npc, Goal, MovingPlatform
  levels/                 worlds.ts + world1/*.json
  scenes/                 Boot, Title, LevelSelect, Game, HUD, Pause, Result
  systems/                input, save, run state, level builder
  ui/                     Button, TuningPanel, TouchControls
  utils/                  math, level validation
public/
  assets/                 custom character PNGs
  audio/                  optional sound files (Challenge 11)
scripts/
  validate-levels.ts      level JSON validator
  verify-submission.ts    one-command pre-submission check (npm run check)
docs/                     CHALLENGES.md, CHARACTERS.md, AI.md, EXTENDING.md, LEVEL_FORMAT.md, TUNING.md, ASSETS.md, Decodify_Problem_Statement.pdf
```

## Common tasks

| I want to... | Do this |
| :--- | :--- |
| Draw a character | Put art in `public/assets/`, load in `PreloadScene`, point a texture key at it |
| Change the hero's look | Draw a 256x32 sheet and point `PLAYER_SPEC.texture` at it |
| Change how the hero moves | Subclass `Player` and return it from `createPlayer` |
| Add an NPC | Add `"type": "npc.keeper"` in level JSON, or register a type in `src/content/index.ts` |
| Add an enemy | Copy `Walker`, change `tick()`, register in `src/content/index.ts` |
| Add a level | Copy `_template.json`, import and add it in `src/levels/worlds.ts` |
| Change physics feel | Press `~` and tune live, then copy values into `src/config/physics.ts` |
| Add sound | Follow [CHALLENGES.md](docs/CHALLENGES.md#challenge-11--give-it-a-voice) |
| Enable the Oracle | Follow [the Groq setup](#enable-the-oracle-with-groq) or [docs/AI.md](docs/AI.md) |

## Scripts and submission check

Run `npm run check` before submitting. It verifies that the `Decodify` name is intact, checks `src/` for hardcoded API keys, and runs `validate`, `typecheck`, `test`, and `build`.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with hot reload |
| `npm run check` | Run Decodify identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run build` | Type-check and build static files into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright smoke test (`npx playwright install chromium` once) |
| `npm run validate` | Validate every level JSON |
| `npm run format` | Run Prettier across the project |

## Deploying (optional)

`vite.config.ts` sets `base: './'`, so `dist/` works on Vercel, Netlify, or GitHub Pages. Never commit `.env.local` or put real provider keys in `VITE_` variables.

## Note for organizers and judges

Read [docs/Decodify_Problem_Statement.pdf](docs/Decodify_Problem_Statement.pdf) and [docs/CHALLENGES.md](docs/CHALLENGES.md) before kickoff. On Level Select, press **`U`** to unlock every level in a team's build immediately so you can reach custom levels in seconds.
