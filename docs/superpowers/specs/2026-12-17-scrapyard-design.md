# Scrapyard — design note

**What:** an idle collector browser game on the site at `/scrapyard/`. Original theme (junkyard robots); genre mechanics only.

**Why:** a small game people return to. Benchmarks say day-7 retention is where most games fail, so progression and reasons to check in come first.

## Loop
- **Mine:** robots placed in a fenced pen dig resources every second, including while away (8 hour battery cap).
- **Raid:** pick up to three robots and fight a rival yard's guards, turn by turn. Wins give eggs, resources, move chips and XP.
- **Hatch:** eggs incubate on a timer and hatch a robot by rarity odds. A duplicate levels up the robot you own.
- **Defend:** rivals raid the player on a timer. Robots on guard plus fence level decide what is lost.

## Progression
- Four zones: Tin Flats, Copper Pit, Titanium Wreck, Plasma Graveyard. Each needs a yard level, a drill tier and the previous zone's boss beaten.
- Three robot types in a triangle: Spark beats Hydraulic beats Thermal beats Spark.
- Robots hold a basic attack plus two learned moves, taught from chips.
- Daily streak gives a free egg.

## Reasons to keep playing
- A goal bar always shows the next step and its reward (23 goals in order).
- Three daily missions, an egg per yard level, and a daily streak egg.
- Salvage combo and jackpots; a supply crate drifts past every 2 to 4 minutes.
- Lucky hatch meter: a Rare or better is guaranteed within 10 hatches.
- Sound, vibration and a suspense reveal on hatching. No purchases, ads or timers that punish leaving.

## Approaches considered
1. **Static page, computer-run rivals (chosen):** works on GitHub Pages today, no accounts.
2. **Real players via a hosted backend:** needed for true PvP, trading and leaderboards; deferred.
3. **Game engine (Phaser etc.):** unnecessary for a menu-driven idle game; adds load time.

## Build
Plain HTML, CSS and JavaScript modules, no libraries. Rules live in `scrapyard/logic.js` (pure, tested with `node --test`); `scrapyard/game.js` is the interface. Progress is saved in the browser.

## Not in this version
Real multiplayer, fusion, chrome variants, weekly boss, rebuild/prestige.
