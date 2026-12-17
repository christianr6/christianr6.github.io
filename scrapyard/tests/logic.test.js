import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../logic.js';

const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

test('yard level rises with xp', () => {
  assert.equal(L.yardLevel(0).level, 1);
  assert.equal(L.yardLevel(L.xpToNext(1)).level, 2);
  assert.equal(L.yardLevel(L.xpToNext(1) + L.xpToNext(2) - 1).level, 2);
});

test('starter robot mines tin at half its power per second', () => {
  const s = L.newState(0);
  assert.equal(L.mineRates(s).tin, 0.5);
  const out = L.advance(s, 10, () => 0.5);
  assert.equal(s.res.tin, 5);
  assert.equal(out.gains.tin, 5);
});

test('offline mining stops at the battery cap', () => {
  const s = L.newState(0);
  L.advance(s, 24 * L.HOUR, () => 0.5);
  assert.equal(s.res.tin, 0.5 * L.OFFLINE_CAP);
});

test('a zone needs its boss, drill tier and yard level', () => {
  const s = L.newState(0);
  assert.equal(L.zoneUnlocked(s, 1), false);
  s.bosses[0] = true;
  s.drill = 1;
  assert.equal(L.zoneUnlocked(s, 1), false);
  s.xp = 10000;
  assert.equal(L.zoneUnlocked(s, 1), true);
  assert.equal(L.zoneUnlocked(s, 2), false);
  assert.equal(L.maxZone(s), 1);
  assert.equal(L.setJob(s, 'fizzlet', 'mine', 2), false);
  assert.equal(L.setJob(s, 'fizzlet', 'mine', 1), true);
  assert.ok(L.mineRates(s).copper > 0);
});

test('pen and guard post have limited room', () => {
  const s = L.newState(0);
  for (const id of ['wirewisp', 'dripbit', 'pumplet', 'cinderbit']) {
    s.bots[id] = { level: 1, job: 'idle', zone: 0, moves: [null, null] };
  }
  assert.equal(L.setJob(s, 'wirewisp', 'mine', 0), true);
  assert.equal(L.setJob(s, 'dripbit', 'mine', 0), true);
  assert.equal(L.setJob(s, 'pumplet', 'mine', 0), false); // 3 slots, all used
  assert.equal(L.setJob(s, 'pumplet', 'guard'), true);
  assert.equal(L.guardPower(s), 1);
});

test('buying checks and spends the right resource', () => {
  const s = L.newState(0);
  assert.equal(L.buyEgg(s, 0), false);
  s.res.tin = 100;
  assert.equal(L.buyEgg(s, 0), true);
  assert.equal(s.res.tin, 60);
  assert.equal(s.eggs[0], 2);
  assert.ok(L.eggCost(s, 0).tin > 40);
  assert.equal(L.buyEgg(s, 1), false); // copper zone locked
});

test('eggs hatch after their timer; duplicates level up', () => {
  const s = L.newState(0);
  assert.equal(L.incubate(s, 0, 0), true);
  assert.equal(L.hatch(s, 0, 5), null);
  // rng 0 -> Common, first of the pool (fizzlet, already owned)
  const dup = L.hatch(s, 0, 20, () => 0);
  assert.equal(dup.species.id, 'fizzlet');
  assert.equal(dup.isNew, false);
  assert.equal(s.bots.fizzlet.level, 2);
  s.eggs[0] = 1;
  L.incubate(s, 0, 0);
  const fresh = L.hatch(s, 0, 20, seq(0, 0.99));
  assert.equal(fresh.isNew, true);
  assert.equal(s.bots[fresh.species.id].job, 'mine'); // pen had room
});

test('egg odds add up and higher tiers drop rarer robots', () => {
  for (const odds of L.EGG_ODDS) assert.equal(odds.reduce((a, b) => a + b, 0), 100);
  assert.equal(L.rollRarity(0, () => 0.999), 2);
  assert.equal(L.rollRarity(3, () => 0), 2);
  assert.equal(L.rollRarity(3, () => 0.999), 4);
});

test('type triangle', () => {
  assert.equal(L.typeMult('spark', 'hydro'), 1.5);
  assert.equal(L.typeMult('hydro', 'spark'), 0.67);
  assert.equal(L.typeMult('spark', 'spark'), 1);
  assert.equal(L.typeMult('none', 'thermal'), 1);
});

test('battle: strong side wins, cooldowns hold, and it always ends', () => {
  const b = L.createBattle(
    [{ species: 'stormcore', level: 5, moves: ['stormhalo', null] }],
    [{ species: 'dripbit', level: 1, moves: [] }, { species: 'pumplet', level: 1, moves: [] }],
  );
  const ev = L.playerTurn(b, 'stormhalo', () => 0.5);
  assert.ok(ev[0].dmg > 0 && ev[0].mult === 1.5);
  assert.equal(L.availableMoves(b.p[0]).includes('stormhalo'), false);
  assert.deepEqual(L.playerTurn(b, 'stormhalo', () => 0.5), []); // on cooldown
  let guard = 0;
  while (!b.over && guard++ < 200) L.playerTurn(b, L.autoPick(b.p[b.pi]), () => 0.5);
  assert.equal(b.over, 'win');

  const lose = L.createBattle([{ species: 'fizzlet', level: 1, moves: [] }], L.rivalInfo(3, 3).team);
  guard = 0;
  while (!lose.over && guard++ < 200) L.playerTurn(lose, L.autoPick(lose.p[lose.pi]), () => 0.5);
  assert.equal(lose.over, 'lose');
});

test('nano mend heals without overfilling', () => {
  const b = L.createBattle(
    [{ species: 'fizzlet', level: 1, moves: ['nanomend', null] }],
    [{ species: 'fizzlet', level: 1, moves: [] }],
  );
  b.p[0].hp = b.p[0].maxHp - 2;
  const ev = L.playerTurn(b, 'nanomend', () => 0.5);
  assert.equal(ev[0].heal, 2);
});

test('winning a raid pays out, beats the boss flag and starts a cooldown', () => {
  const s = L.newState(0);
  const loot = L.finishRaid(s, 0, L.BOSS, true, 100, () => 0.99);
  assert.equal(loot.won, true);
  assert.equal(s.bosses[0], true);
  assert.equal(loot.firstBoss, true);
  assert.ok(s.res.tin > 0);
  assert.equal(s.eggs[0], 2);
  assert.equal(s.eggs[1], 1);
  assert.ok(loot.chip && s.chips[loot.chip] === 1);
  assert.equal(L.rivalReady(s, 0, L.BOSS, 101), false);
  assert.equal(L.rivalReady(s, 0, L.BOSS, 100 + 601), true);
});

test('every rival has a legal team', () => {
  for (let z = 0; z < 4; z++) {
    for (let i = 0; i < 4; i++) {
      const r = L.rivalInfo(z, i);
      assert.ok(r.team.length >= 1 && r.team.length <= 3);
      for (const f of r.team) {
        assert.ok(L.SPECIES_BY_ID[f.species]);
        for (const m of f.moves) assert.ok(L.MOVES[m]);
      }
    }
  }
});

test('moves are taught from chips', () => {
  const s = L.newState(0);
  assert.equal(L.teachMove(s, 'fizzlet', 0, 'stormhalo'), false);
  s.chips.stormhalo = 1;
  assert.equal(L.teachMove(s, 'fizzlet', 0, 'stormhalo'), true);
  assert.deepEqual(s.bots.fizzlet.moves, ['stormhalo', null]);
  assert.equal(s.chips.stormhalo, 0);
});

test('guards repel raids; an unguarded yard loses a share', () => {
  const s = L.newState(0);
  s.xp = L.xpToNext(1); // level 2
  s.res.tin = 1000;
  const hit = L.resolveDefense(s, () => 0.5);
  assert.equal(hit.repelled, false);
  assert.equal(hit.lost.tin, 150);
  assert.ok(s.revenge);
  s.bots.stormcore = { level: 5, job: 'guard', zone: 0, moves: [null, null] };
  assert.equal(L.resolveDefense(s, () => 0.5).repelled, true);
});

test('raids come on a timer, never on a brand new yard, at most three at once', () => {
  const s = L.newState(0);
  assert.deepEqual(L.runDefenseRaids(s, 10 * L.HOUR, () => 0.5), []);
  s.xp = L.xpToNext(1);
  assert.equal(L.runDefenseRaids(s, 10 * L.HOUR + L.RAID_INTERVAL - 1, () => 0.5).length, 0);
  assert.equal(L.runDefenseRaids(s, 20 * L.HOUR, () => 0.5).length, 3);
});

test('daily streak gives one egg per day', () => {
  const s = L.newState(0);
  assert.deepEqual(L.claimDaily(s, 'd2', 'd1'), { tier: 0, count: 1 });
  assert.equal(L.claimDaily(s, 'd2', 'd1'), null);
  assert.equal(L.claimDaily(s, 'd3', 'd2').count, 2);
  assert.equal(L.claimDaily(s, 'd9', 'd8').count, 1);
});
