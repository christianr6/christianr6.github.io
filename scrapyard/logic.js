// Scrapyard game rules. Pure functions over a plain state object; no DOM here.
// All times are in seconds.

export const HOUR = 3600;
export const OFFLINE_CAP = 8 * HOUR;
export const RAID_INTERVAL = 15 * 60;
export const MAX_SLOTS = 8;
export const MAX_GUARDS = 3;
export const MAX_INC_SLOTS = 4;
export const MAX_FENCE = 8;

export const RES = ['tin', 'copper', 'titanium', 'plasma'];
export const RES_NAME = { tin: 'Tin', copper: 'Copper', titanium: 'Titanium', plasma: 'Plasma' };

export const TYPE_NAME = { spark: 'Spark', hydro: 'Hydraulic', thermal: 'Thermal', none: 'Neutral' };
export const BEATS = { spark: 'hydro', hydro: 'thermal', thermal: 'spark' };

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_POWER = [1, 1.8, 3.2, 5.5, 9];

export const ZONES = [
  { id: 0, name: 'Tin Flats', res: 'tin', yield: 1, level: 1 },
  { id: 1, name: 'Copper Pit', res: 'copper', yield: 0.3, level: 3 },
  { id: 2, name: 'Titanium Wreck', res: 'titanium', yield: 0.1, level: 7 },
  { id: 3, name: 'Plasma Graveyard', res: 'plasma', yield: 0.03, level: 12 },
];

const sp = (id, name, type, rarity) => ({ id, name, type, rarity });
export const SPECIES = [
  sp('fizzlet', 'Fizzlet', 'spark', 0), sp('wirewisp', 'Wirewisp', 'spark', 0),
  sp('voltkin', 'Voltkin', 'spark', 1), sp('ampsy', 'Ampsy', 'spark', 1),
  sp('coilhound', 'Coilhound', 'spark', 2), sp('staticlaw', 'Staticlaw', 'spark', 2),
  sp('teslarch', 'Teslarch', 'spark', 3), sp('arcwarden', 'Arcwarden', 'spark', 3),
  sp('stormcore', 'Stormcore Rex', 'spark', 4), sp('zenith', 'Zenith Dynamo', 'spark', 4),
  sp('dripbit', 'Drip-Bit', 'hydro', 0), sp('pumplet', 'Pumplet', 'hydro', 0),
  sp('valvor', 'Valvor', 'hydro', 1), sp('pistonpup', 'Pistonpup', 'hydro', 1),
  sp('torquejaw', 'Torquejaw', 'hydro', 2), sp('sluicer', 'Sluicer', 'hydro', 2),
  sp('pressurion', 'Pressurion', 'hydro', 3), sp('hydrolith', 'Hydrolith', 'hydro', 3),
  sp('leviathan', 'Leviathan Mk-0', 'hydro', 4), sp('abyss', 'Abyss Engine', 'hydro', 4),
  sp('cinderbit', 'Cinderbit', 'thermal', 0), sp('toastling', 'Toastling', 'thermal', 0),
  sp('kilnkid', 'Kilnkid', 'thermal', 1), sp('smeltpaw', 'Smeltpaw', 'thermal', 1),
  sp('furnox', 'Furnox', 'thermal', 2), sp('blazewrench', 'Blazewrench', 'thermal', 2),
  sp('magmarch', 'Magmarch', 'thermal', 3), sp('crucibeast', 'Crucibeast', 'thermal', 3),
  sp('forgeking', 'Solar Forgeking', 'thermal', 4), sp('novakiln', 'Nova Kiln', 'thermal', 4),
];
export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export const MOVES = {
  arcjab: { name: 'Arc Jab', type: 'spark', power: 1, cd: 0, basic: true },
  pistonpunch: { name: 'Piston Punch', type: 'hydro', power: 1, cd: 0, basic: true },
  emberswipe: { name: 'Ember Swipe', type: 'thermal', power: 1, cd: 0, basic: true },
  stormhalo: { name: 'Storm Halo', type: 'spark', power: 1.6, cd: 2 },
  tidalcrusher: { name: 'Tidal Crusher', type: 'hydro', power: 1.6, cd: 2 },
  magmawheel: { name: 'Magma Wheel', type: 'thermal', power: 1.6, cd: 2 },
  nanomend: { name: 'Nano Mend', type: 'none', heal: 0.35, cd: 4 },
  voltlance: { name: 'Thousand-Volt Lance', type: 'spark', power: 2.4, cd: 4 },
  meteorpiston: { name: 'Meteor Piston', type: 'hydro', power: 2.4, cd: 4 },
  solardrive: { name: 'Solar Flare Drive', type: 'thermal', power: 2.4, cd: 4 },
  finalprotocol: { name: 'Final Protocol: Zero', type: 'none', power: 3, cd: 6 },
};
const BASIC = { spark: 'arcjab', hydro: 'pistonpunch', thermal: 'emberswipe' };
const MID = { spark: 'stormhalo', hydro: 'tidalcrusher', thermal: 'magmawheel' };
const BIG = { spark: 'voltlance', hydro: 'meteorpiston', thermal: 'solardrive' };
const CHIP_POOLS = [
  ['stormhalo', 'tidalcrusher', 'magmawheel'],
  ['stormhalo', 'tidalcrusher', 'magmawheel', 'nanomend'],
  ['nanomend', 'voltlance', 'meteorpiston', 'solardrive'],
  ['voltlance', 'meteorpiston', 'solardrive', 'finalprotocol'],
];

export const PITY = 10;
export const EGG_NAME = ['Rusty Egg', 'Copper Egg', 'Titanium Egg', 'Plasma Egg'];
export const HATCH_TIME = [20, 120, 600, 1800];
// Chance of each rarity (Common..Legendary) per egg tier, in percent.
export const EGG_ODDS = [
  [70, 25, 5, 0, 0],
  [40, 40, 17, 3, 0],
  [0, 40, 40, 17, 3],
  [0, 0, 40, 45, 15],
];

const RIVALS = [
  ["Rusty Pete's Lot", 'Gasket Gang', 'The Bolt Brothers', 'Scrap Baron Grudge'],
  ['Copperhead Crew', 'Wirestrippers', 'Old Verdigris', 'Madame Patina'],
  ['Hullbreakers', 'Rivet Wraiths', 'The Titan Salvagers', 'Admiral Ironwake'],
  ['Glowjackers', 'Coolant Cult', 'Reactor Rats', 'The Core Tyrant'],
];
export const BOSS = 3;

export function newState(now) {
  return {
    v: 1,
    res: { tin: 0, copper: 0, titanium: 0, plasma: 0 },
    xp: 0,
    bots: { fizzlet: { level: 1, job: 'mine', zone: 0, moves: [null, null] } },
    slots: 3,
    drill: 0,
    fence: 0,
    incSlots: 2,
    incubator: [],
    eggs: [1, 0, 0, 0],
    eggsBought: [0, 0, 0, 0],
    chips: {},
    bosses: [false, false, false, false],
    rivalCd: {},
    revenge: null,
    last: now,
    lastRaid: now,
    streak: { day: null, count: 0 },
    stats: { hatched: 0, raidsWon: 0, taps: 0, incubated: 0, taught: 0, crates: 0 },
    quest: 0,
    pity: 0,
    rewardedLevel: 1,
    crateAt: now + 40,
    boostUntil: 0,
    daily: null,
    combo: 0,
    lastTap: 0,
    muted: false,
  };
}

// ---------- levels and zones ----------

export function xpToNext(level) {
  return Math.round(30 * Math.pow(level, 1.6));
}

export function yardLevel(xp) {
  let level = 1;
  let rem = xp;
  while (rem >= xpToNext(level)) {
    rem -= xpToNext(level);
    level++;
  }
  return { level, into: rem, need: xpToNext(level) };
}

export function zoneUnlocked(state, z) {
  if (z === 0) return true;
  return state.bosses[z - 1] && state.drill >= z && yardLevel(state.xp).level >= ZONES[z].level;
}

export function maxZone(state) {
  let z = 0;
  while (z < ZONES.length - 1 && zoneUnlocked(state, z + 1)) z++;
  return z;
}

// ---------- robots ----------

export function botPower(speciesId, level) {
  return RARITY_POWER[SPECIES_BY_ID[speciesId].rarity] * (1 + 0.2 * (level - 1));
}

export function botsWithJob(state, job) {
  return Object.keys(state.bots).filter((id) => state.bots[id].job === job);
}

export function setJob(state, id, job, zone = 0) {
  const bot = state.bots[id];
  if (!bot) return false;
  if (job === 'mine') {
    if (!zoneUnlocked(state, zone)) return false;
    if (bot.job !== 'mine' && botsWithJob(state, 'mine').length >= state.slots) return false;
    bot.zone = zone;
  } else if (job === 'guard') {
    if (bot.job !== 'guard' && botsWithJob(state, 'guard').length >= MAX_GUARDS) return false;
  } else if (job !== 'idle') {
    return false;
  }
  bot.job = job;
  return true;
}

export function mineRate(state, id) {
  const bot = state.bots[id];
  return botPower(id, bot.level) * 0.5 * ZONES[bot.zone].yield;
}

export function mineRates(state) {
  const rates = { tin: 0, copper: 0, titanium: 0, plasma: 0 };
  for (const id of botsWithJob(state, 'mine')) {
    const bot = state.bots[id];
    if (zoneUnlocked(state, bot.zone)) rates[ZONES[bot.zone].res] += mineRate(state, id);
  }
  return rates;
}

export function guardPower(state) {
  let sum = 0;
  for (const id of botsWithJob(state, 'guard')) sum += botPower(id, state.bots[id].level);
  return sum * (1 + 0.25 * state.fence);
}

// Fast taps build a combo (up to 3x); a few taps hit a jackpot worth ten.
export function salvage(state, now = 0, rng = Math.random) {
  state.combo = now - state.lastTap <= 1.5 ? Math.min(50, state.combo + 1) : 1;
  state.lastTap = now;
  const lucky = rng() < 0.04;
  const mult = 1 + (state.combo - 1) / 24.5;
  const gain = Math.round((1 + yardLevel(state.xp).level) * mult * (lucky ? 10 : 1));
  state.res.tin += gain;
  state.stats.taps++;
  return { gain, combo: state.combo, mult, lucky };
}

// ---------- costs ----------

export function canPay(state, cost) {
  return Object.keys(cost).every((r) => state.res[r] >= cost[r]);
}

export function pay(state, cost) {
  if (!canPay(state, cost)) return false;
  for (const r of Object.keys(cost)) state.res[r] -= cost[r];
  return true;
}

export function slotCost(state) {
  if (state.slots >= MAX_SLOTS) return null;
  return [{ tin: 200 }, { copper: 150 }, { copper: 400 }, { titanium: 200 }, { plasma: 150 }][state.slots - 3];
}

export function drillCost(state) {
  return [{ tin: 300 }, { copper: 400 }, { titanium: 400 }][state.drill] || null;
}

export function fenceCost(state) {
  if (state.fence >= MAX_FENCE) return null;
  const band = Math.min(3, Math.floor(state.fence / 2));
  const amount = Math.round([80, 60, 50, 40][band] * Math.pow(1.6, state.fence % 2));
  return { [RES[band]]: amount };
}

export function incSlotCost(state) {
  if (state.incSlots >= MAX_INC_SLOTS) return null;
  return [{ tin: 500 }, { copper: 500 }][state.incSlots - 2];
}

export function tuneCost(state, id) {
  const bot = state.bots[id];
  const band = Math.min(3, Math.floor((bot.level - 1) / 4));
  const rarity = SPECIES_BY_ID[id].rarity;
  const amount = Math.round(20 * Math.pow(1.5, bot.level - 1) * (rarity + 1) * [1, 0.4, 0.2, 0.1][band]);
  return { [RES[band]]: Math.max(1, amount) };
}

export function eggCost(state, tier) {
  const base = [40, 60, 60, 50][tier];
  return { [RES[tier]]: Math.round(base * Math.pow(1.15, state.eggsBought[tier])) };
}

function buy(state, cost, apply) {
  if (!cost || !pay(state, cost)) return false;
  apply();
  return true;
}

export const buySlot = (state) => buy(state, slotCost(state), () => state.slots++);
export const buyDrill = (state) => buy(state, drillCost(state), () => state.drill++);
export const buyFence = (state) => buy(state, fenceCost(state), () => state.fence++);
export const buyIncSlot = (state) => buy(state, incSlotCost(state), () => state.incSlots++);

export function tuneUp(state, id) {
  if (!state.bots[id]) return false;
  return buy(state, tuneCost(state, id), () => {
    state.bots[id].level++;
    state.xp += 5;
  });
}

export function buyEgg(state, tier) {
  if (!zoneUnlocked(state, tier)) return false;
  return buy(state, eggCost(state, tier), () => {
    state.eggs[tier]++;
    state.eggsBought[tier]++;
  });
}

// ---------- eggs ----------

export function incubate(state, tier, now) {
  if (state.eggs[tier] < 1 || state.incubator.length >= state.incSlots) return false;
  state.eggs[tier]--;
  state.incubator.push({ tier, doneAt: now + HATCH_TIME[tier] });
  state.stats.incubated++;
  return true;
}

export function rollRarity(tier, rng = Math.random) {
  let roll = rng() * 100;
  const odds = EGG_ODDS[tier];
  for (let r = 0; r < odds.length; r++) {
    if (roll < odds[r]) return r;
    roll -= odds[r];
  }
  return odds.lastIndexOf(Math.max(...odds));
}

export function hatch(state, index, now, rng = Math.random) {
  const slot = state.incubator[index];
  if (!slot || now < slot.doneAt) return null;
  state.incubator.splice(index, 1);
  let rarity = rollRarity(slot.tier, rng);
  // Lucky hatch: after a dry run, the next egg is Rare or better.
  const lucky = state.pity >= PITY - 1 && rarity < 2;
  if (lucky) rarity = 2;
  state.pity = rarity >= 2 ? 0 : state.pity + 1;
  const pool = SPECIES.filter((s) => s.rarity === rarity);
  const species = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
  let isNew = false;
  if (state.bots[species.id]) {
    state.bots[species.id].level++;
  } else {
    isNew = true;
    state.bots[species.id] = { level: 1, job: 'idle', zone: 0, moves: [null, null] };
    // A new robot starts digging straight away if the pen has room.
    setJob(state, species.id, 'mine', maxZone(state));
  }
  state.xp += 10 * (slot.tier + 1);
  state.stats.hatched++;
  return { species, isNew, level: state.bots[species.id].level, lucky };
}

// ---------- moves ----------

export function teachMove(state, id, slot, moveId) {
  const bot = state.bots[id];
  if (!bot || slot < 0 || slot > 1 || !MOVES[moveId] || MOVES[moveId].basic) return false;
  if (!(state.chips[moveId] > 0) || bot.moves.includes(moveId)) return false;
  state.chips[moveId]--;
  bot.moves[slot] = moveId;
  state.stats.taught++;
  return true;
}

// ---------- battles ----------

export function typeMult(moveType, defenderType) {
  if (moveType === 'none') return 1;
  if (BEATS[moveType] === defenderType) return 1.5;
  if (BEATS[defenderType] === moveType) return 0.67;
  return 1;
}

export function makeFighter(speciesId, level, moves = []) {
  const s = SPECIES_BY_ID[speciesId];
  const power = botPower(speciesId, level);
  const maxHp = Math.round(30 * power);
  return {
    species: speciesId, name: s.name, type: s.type, level,
    maxHp, hp: maxHp, atk: 6 * power,
    moves: [BASIC[s.type], ...moves.filter(Boolean)],
    cds: {},
  };
}

export function rivalInfo(z, i) {
  const boss = i === BOSS;
  const size = z === 0 ? [1, 2, 3, 3][i] : 3;
  const level = 1 + z * 4 + i + (boss ? 1 : 0);
  const team = [];
  for (let k = 0; k < size; k++) {
    let rarity = Math.min(4, z + (i >= 2 ? 1 : 0));
    if (boss && k === size - 1) rarity = Math.min(4, z + 2);
    const pool = SPECIES.filter((s) => s.rarity === rarity);
    const species = pool[(z * 7 + i * 3 + k * 5) % pool.length];
    const moves = [];
    if (z >= 1 || boss) moves.push(MID[species.type]);
    if (z >= 2 || (boss && z >= 1)) moves.push(BIG[species.type]);
    if (boss && z === 3 && k === size - 1) moves[1] = 'finalprotocol';
    team.push({ species: species.id, level, moves });
  }
  return { z, i, boss, name: RIVALS[z][i], team };
}

export function createBattle(playerTeam, enemyTeam) {
  const build = (t) => t.map((f) => makeFighter(f.species, f.level, f.moves));
  return { p: build(playerTeam), e: build(enemyTeam), pi: 0, ei: 0, over: null, turn: 0 };
}

export function availableMoves(fighter) {
  return fighter.moves.filter((m) => !(fighter.cds[m] > 0));
}

export function autoPick(fighter) {
  const avail = availableMoves(fighter);
  const heal = avail.find((m) => MOVES[m].heal);
  if (heal && fighter.hp < fighter.maxHp * 0.4) return heal;
  return avail.filter((m) => !MOVES[m].heal).sort((a, b) => MOVES[b].power - MOVES[a].power)[0];
}

function act(b, side, moveId, rng, events) {
  const mine = side === 'p';
  const me = mine ? b.p[b.pi] : b.e[b.ei];
  const foeIdx = mine ? b.ei : b.pi;
  const foe = mine ? b.e[foeIdx] : b.p[foeIdx];
  const mv = MOVES[moveId];
  for (const k of Object.keys(me.cds)) if (me.cds[k] > 0) me.cds[k]--;
  if (mv.cd) me.cds[moveId] = mv.cd;
  if (mv.heal) {
    const amt = Math.min(me.maxHp - me.hp, Math.round(me.maxHp * mv.heal));
    me.hp += amt;
    events.push({ side, move: moveId, heal: amt, idx: mine ? b.pi : b.ei, hpAfter: me.hp });
    return;
  }
  const mult = typeMult(mv.type, foe.type);
  const dmg = Math.max(1, Math.round(me.atk * mv.power * mult * (0.85 + 0.15 * rng())));
  foe.hp = Math.max(0, foe.hp - dmg);
  events.push({ side, move: moveId, dmg, mult, idx: foeIdx, hpAfter: foe.hp });
  if (foe.hp === 0) {
    events.push({ faint: mine ? 'e' : 'p', idx: foeIdx });
    if (mine) {
      b.ei++;
      if (b.ei >= b.e.length) b.over = 'win';
    } else {
      b.pi++;
      if (b.pi >= b.p.length) b.over = 'lose';
    }
  }
}

// One round: the player's move, then the rival's reply. Returns events for the interface to replay.
export function playerTurn(b, moveId, rng = Math.random) {
  const events = [];
  if (b.over || !availableMoves(b.p[b.pi]).includes(moveId)) return events;
  act(b, 'p', moveId, rng, events);
  if (!b.over) act(b, 'e', autoPick(b.e[b.ei]), rng, events);
  b.turn++;
  return events;
}

export function rivalReady(state, z, i, now) {
  return !(state.rivalCd[`${z}-${i}`] > now);
}

export function finishRaid(state, z, i, won, now, rng = Math.random) {
  const key = `${z}-${i}`;
  if (!won) {
    state.rivalCd[key] = now + 15;
    return { won: false };
  }
  const boss = i === BOSS;
  const revenge = !!state.revenge && state.revenge.z === z && state.revenge.i === i;
  const mult = revenge ? 1.5 : 1;
  const res = ZONES[z].res;
  const amount = Math.round([60, 30, 15, 8][z] * (1 + i * 0.5) * (boss ? 2 : 1) * mult);
  state.res[res] += amount;
  const eggs = [0, 0, 0, 0];
  eggs[z]++;
  if (boss) eggs[Math.min(3, z + 1)]++;
  if (revenge) eggs[z]++;
  eggs.forEach((n, t) => { state.eggs[t] += n; });
  let chip = null;
  if (boss || rng() < 0.3) {
    const pool = CHIP_POOLS[z];
    chip = boss && z === 3 ? 'finalprotocol' : pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    state.chips[chip] = (state.chips[chip] || 0) + 1;
  }
  const xp = boss ? 80 * (z + 1) : Math.round(15 * (z + 1) * (1 + i * 0.3));
  state.xp += xp;
  const firstBoss = boss && !state.bosses[z];
  if (boss) state.bosses[z] = true;
  if (revenge) state.revenge = null;
  state.rivalCd[key] = now + (boss ? 600 : 60 + 60 * i) * (z + 1);
  state.stats.raidsWon++;
  return { won: true, res, amount, eggs, chip, xp, revenge, firstBoss };
}

// ---------- being raided ----------

export function resolveDefense(state, rng = Math.random) {
  const { level } = yardLevel(state.xp);
  const attack = (1.5 + 0.8 * level) * (0.7 + 0.6 * rng());
  const defense = guardPower(state);
  const z = maxZone(state);
  const i = Math.min(2, Math.floor(rng() * 3));
  const rival = RIVALS[z][i];
  if (defense >= attack) {
    const bonus = 10 * level;
    state.res.tin += bonus;
    return { rival, repelled: true, bonus };
  }
  const frac = 0.15 * (1 - defense / attack);
  const lost = {};
  for (const r of RES) {
    const n = Math.floor(state.res[r] * frac);
    if (n > 0) {
      state.res[r] -= n;
      lost[r] = n;
    }
  }
  state.revenge = { z, i };
  return { rival, repelled: false, lost };
}

export function runDefenseRaids(state, now, rng = Math.random) {
  if (yardLevel(state.xp).level < 2) {
    state.lastRaid = now; // new yards are left alone
    return [];
  }
  const due = Math.floor((now - state.lastRaid) / RAID_INTERVAL);
  if (due <= 0) return [];
  state.lastRaid = now;
  const results = [];
  for (let k = 0; k < Math.min(due, 3); k++) results.push(resolveDefense(state, rng));
  return results;
}

// ---------- time ----------

// Moves the yard forward to `now`: mining (capped by the battery) and any raids that came due.
export function advance(state, now, rng = Math.random) {
  const dt = Math.max(0, now - state.last);
  // A dig boost counts its seconds twice.
  const boosted = Math.max(0, Math.min(now, state.boostUntil) - state.last);
  const mined = Math.min(dt, OFFLINE_CAP) + Math.min(boosted, dt);
  const rates = mineRates(state);
  const gains = {};
  for (const r of RES) {
    gains[r] = rates[r] * mined;
    state.res[r] += gains[r];
  }
  state.last = now;
  const raids = runDefenseRaids(state, now, rng);
  return { dt, gains, raids };
}

export function claimDaily(state, today, yesterday) {
  if (state.streak.day === today) return null;
  state.streak.count = state.streak.day === yesterday ? state.streak.count + 1 : 1;
  state.streak.day = today;
  state.daily = { day: today, base: { hatched: state.stats.hatched, raidsWon: state.stats.raidsWon, taps: state.stats.taps }, claimed: {} };
  const tier = Math.min(3, maxZone(state) + (state.streak.count >= 3 ? 1 : 0));
  state.eggs[tier]++;
  return { tier, count: state.streak.count };
}

// ---------- goals, missions and surprises ----------

const owned = (s) => Object.keys(s.bots).length;
const topLevel = (s) => Math.max(...Object.values(s.bots).map((b) => b.level));
const bestRarity = (s) => Math.max(...Object.keys(s.bots).map((id) => SPECIES_BY_ID[id].rarity));
const flag = (v) => (v ? 1 : 0);

// One goal at a time, in order. `at` returns progress so far; `goal` is the target.
export const QUESTS = [
  { text: 'Put an egg in the incubator', goal: 1, at: (s) => s.stats.incubated, reward: { res: { tin: 30 } } },
  { text: 'Hatch a robot', goal: 1, at: (s) => s.stats.hatched, reward: { egg: 0 } },
  { text: 'Salvage scrap 25 times', goal: 25, at: (s) => s.stats.taps, reward: { res: { tin: 60 } } },
  { text: 'Win a raid', goal: 1, at: (s) => s.stats.raidsWon, reward: { egg: 0 } },
  { text: 'Post a guard at the gate', goal: 1, at: (s) => botsWithJob(s, 'guard').length, reward: { res: { tin: 80 } } },
  { text: 'Tune a robot up to level 3', goal: 3, at: topLevel, reward: { egg: 0 } },
  { text: 'Own 4 robots', goal: 4, at: owned, reward: { res: { tin: 150 } } },
  { text: 'Build your first fence level', goal: 1, at: (s) => s.fence, reward: { egg: 0 } },
  { text: 'Teach a robot a move', goal: 1, at: (s) => s.stats.taught, reward: { res: { tin: 200 } } },
  { text: 'Beat Scrap Baron Grudge', goal: 1, at: (s) => flag(s.bosses[0]), reward: { egg: 1 } },
  { text: 'Fit the copper drill', goal: 1, at: (s) => s.drill, reward: { res: { tin: 300 } } },
  { text: 'Open the Copper Pit', goal: 1, at: (s) => flag(zoneUnlocked(s, 1)), reward: { egg: 1 } },
  { text: 'Own 8 robots', goal: 8, at: owned, reward: { res: { copper: 100 } } },
  { text: 'Win 15 raids', goal: 15, at: (s) => s.stats.raidsWon, reward: { egg: 1 } },
  { text: 'Own a Rare robot or better', goal: 2, at: bestRarity, reward: { res: { copper: 150 } } },
  { text: 'Beat Madame Patina', goal: 1, at: (s) => flag(s.bosses[1]), reward: { egg: 2 } },
  { text: 'Open the Titanium Wreck', goal: 1, at: (s) => flag(zoneUnlocked(s, 2)), reward: { egg: 2 } },
  { text: 'Own 15 robots', goal: 15, at: owned, reward: { res: { titanium: 100 } } },
  { text: 'Beat Admiral Ironwake', goal: 1, at: (s) => flag(s.bosses[2]), reward: { egg: 3 } },
  { text: 'Open the Plasma Graveyard', goal: 1, at: (s) => flag(zoneUnlocked(s, 3)), reward: { egg: 3 } },
  { text: 'Own a Legendary robot', goal: 4, at: bestRarity, reward: { res: { plasma: 100 } } },
  { text: 'Beat The Core Tyrant', goal: 1, at: (s) => flag(s.bosses[3]), reward: { egg: 3 } },
  { text: 'Complete the catalog', goal: SPECIES.length, at: owned, reward: { egg: 3 } },
];

export function grant(state, reward) {
  if (reward.res) for (const r of Object.keys(reward.res)) state.res[r] += reward.res[r];
  if (reward.egg !== undefined) state.eggs[reward.egg]++;
}

export function questStatus(state) {
  const q = QUESTS[state.quest];
  if (!q) return null;
  const at = Math.min(q.goal, q.at(state));
  return { text: q.text, at, goal: q.goal, done: at >= q.goal, reward: q.reward, index: state.quest };
}

export function claimQuest(state) {
  const q = questStatus(state);
  if (!q || !q.done) return null;
  grant(state, q.reward);
  state.xp += 10;
  state.quest++;
  return q.reward;
}

export const MISSIONS = [
  { id: 'hatch', text: 'Hatch 3 eggs', goal: 3, stat: 'hatched' },
  { id: 'raid', text: 'Win 3 raids', goal: 3, stat: 'raidsWon' },
  { id: 'tap', text: 'Salvage 100 times', goal: 100, stat: 'taps' },
];

export function missionStatus(state) {
  if (!state.daily) return [];
  return MISSIONS.map((m) => {
    const at = Math.min(m.goal, state.stats[m.stat] - (state.daily.base[m.stat] || 0));
    return { ...m, at, done: at >= m.goal, claimed: !!state.daily.claimed[m.id] };
  });
}

// Each daily mission pays an egg from the best open zone.
export function claimMission(state, id) {
  const m = missionStatus(state).find((x) => x.id === id);
  if (!m || !m.done || m.claimed) return null;
  state.daily.claimed[id] = true;
  const reward = { egg: maxZone(state) };
  grant(state, reward);
  return reward;
}

// One egg for every yard level gained.
export function levelRewards(state) {
  const { level } = yardLevel(state.xp);
  const out = [];
  while (state.rewardedLevel < level) {
    state.rewardedLevel++;
    const reward = { egg: maxZone(state) };
    grant(state, reward);
    out.push({ level: state.rewardedLevel, reward });
  }
  return out;
}

export function crateDue(state, now) {
  return now >= state.crateAt;
}

export function skipCrate(state, now, rng = Math.random) {
  state.crateAt = now + 120 + rng() * 120;
}

// A supply crate: a burst of scrap, a dig boost, or an egg.
export function openCrate(state, now, rng = Math.random) {
  skipCrate(state, now, rng);
  state.stats.crates++;
  const roll = rng();
  if (roll < 0.15) {
    const tier = maxZone(state);
    state.eggs[tier]++;
    return { kind: 'egg', tier };
  }
  if (roll < 0.4) {
    state.boostUntil = Math.max(now, state.boostUntil) + 60;
    return { kind: 'boost', seconds: 60 };
  }
  const rates = mineRates(state);
  const res = {};
  for (const r of RES) {
    const n = Math.round(rates[r] * 90);
    if (n > 0) res[r] = n;
  }
  res.tin = Math.max(res.tin || 0, 20 * yardLevel(state.xp).level);
  grant(state, { res });
  return { kind: 'res', res };
}
