// Scrapyard interface: draws the state from logic.js and turns taps into rule calls.
import * as L from './logic.js';

const KEY = 'scrapyard-save-v1';
const now = () => Date.now() / 1000;
const $ = (id) => document.getElementById(id);

let S = load();
let tab = 'yard';
let sheet = null; // open bottom sheet, e.g. { type: 'bot', id }
let B = null; // battle in progress
const last = { main: '', sheet: '', top: '', nav: '', goal: '' };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const fresh = L.newState(now());
      const saved = JSON.parse(raw);
      const state = Object.assign(fresh, saved);
      state.stats = Object.assign(L.newState(0).stats, saved.stats);
      if (saved.rewardedLevel === undefined) state.rewardedLevel = L.yardLevel(state.xp).level;
      return state;
    }
  } catch (e) { /* a broken save starts a new yard */ }
  return L.newState(now());
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ }
}
function dayStr(offset = 0) {
  const d = new Date(Date.now() + offset * 86400000);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// ---------- sound and vibration ----------

let ac = null;
function beep(freqs, dur = 0.08, type = 'square', vol = 0.05) {
  if (S.muted) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    let t = ac.currentTime;
    for (const f of freqs) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + dur);
      t += dur * 0.8;
    }
  } catch (e) { /* no audio available */ }
}
const sfx = {
  tap: () => beep([380 + S.combo * 9], 0.05),
  jackpot: () => beep([523, 659, 784, 1047], 0.09, 'triangle', 0.08),
  buy: () => beep([330, 440], 0.06),
  claim: () => beep([660, 880, 1320], 0.08, 'triangle', 0.07),
  shake: () => beep([180, 200, 180, 220], 0.09, 'sine', 0.06),
  hatch: (rarity) => beep([523, 659, 784, 988, 1175, 1568].slice(0, 2 + rarity), 0.1, 'triangle', 0.08),
  hit: () => beep([150], 0.08, 'sawtooth', 0.06),
  ult: () => beep([220, 330, 440, 660, 110], 0.09, 'sawtooth', 0.07),
  win: () => beep([523, 659, 784, 1047, 1319], 0.11, 'triangle', 0.08),
  lose: () => beep([330, 262, 196], 0.16, 'sine', 0.07),
  crate: () => beep([880, 1175], 0.07, 'triangle', 0.06),
};
const buzz = (pattern) => { if (!S.muted && navigator.vibrate) navigator.vibrate(pattern); };

// ---------- formatting ----------

function fmt(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.floor(n));
}
const fmtRate = (n) => (n >= 10 ? n.toFixed(1) : n.toFixed(2));
function clock(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
const timer = (until) => `<span data-until="${until}"></span>`;
function costHtml(cost) {
  return Object.keys(cost).map((r) => `<span class="cost"><i class="dot ${r}"></i>${fmt(cost[r])}</span>`).join(' ');
}
function buyBtn(act, cost, label, extra = '') {
  if (!cost) return '<span class="muted">Max</span>';
  return `<button class="btn small" data-act="${act}" ${extra} ${L.canPay(S, cost) ? '' : 'disabled'}>${label} ${costHtml(cost)}</button>`;
}
function rewardText(reward) {
  if (reward.egg !== undefined) return L.EGG_NAME[reward.egg];
  return Object.keys(reward.res).map((r) => `${fmt(reward.res[r])} ${r}`).join(', ');
}
const weakTo = (type) => Object.keys(L.BEATS).find((t) => L.BEATS[t] === type);

// ---------- robot drawings ----------

const TYPE_COL = { spark: ['#f6c945', '#9c7510'], hydro: ['#45b9cf', '#1b6676'], thermal: ['#f0683c', '#8e3218'] };
const TRIM = ['#8a8178', '#7ddc8a', '#6db3ff', '#c98bff', '#ffcf4a'];

function botSvg(id) {
  const s = L.SPECIES_BY_ID[id];
  const idx = L.SPECIES.indexOf(s);
  const [c, d] = TYPE_COL[s.type];
  const t = TRIM[s.rarity];
  const head = idx % 3, eyes = (idx * 7 + 1) % 3, legs = (idx * 5 + 2) % 3, ant = (idx * 3) % 4;
  let o = '';
  // legs
  if (legs === 0) o += `<rect x="34" y="82" width="11" height="18" rx="3" fill="${d}"/><rect x="55" y="82" width="11" height="18" rx="3" fill="${d}"/><rect x="29" y="97" width="19" height="7" rx="3" fill="#2b2420"/><rect x="52" y="97" width="19" height="7" rx="3" fill="#2b2420"/>`;
  if (legs === 1) o += `<rect x="20" y="84" width="60" height="20" rx="10" fill="#2b2420"/><circle cx="32" cy="94" r="5" fill="${d}"/><circle cx="50" cy="94" r="5" fill="${d}"/><circle cx="68" cy="94" r="5" fill="${d}"/>`;
  if (legs === 2) o += `<path d="M40 84h20l-4 10h-12z" fill="${d}"/><ellipse cx="50" cy="100" rx="22" ry="5" fill="${t}" opacity=".55"/>`;
  // arms and body
  o += `<rect x="12" y="54" width="11" height="26" rx="5" fill="${d}"/><rect x="77" y="54" width="11" height="26" rx="5" fill="${d}"/>`;
  o += `<rect x="24" y="48" width="52" height="38" rx="8" fill="${c}"/><rect x="36" y="57" width="28" height="16" rx="3" fill="${d}"/><circle cx="50" cy="65" r="5" fill="${t}"/>`;
  if (s.rarity >= 2) o += `<rect x="24" y="48" width="52" height="5" rx="2" fill="${t}"/>`;
  if (s.rarity >= 3) o += `<path d="M24 52l-12-8 10 14zM76 52l12-8-10 14z" fill="${t}"/>`;
  // antenna
  if (ant === 0) o += `<rect x="48.5" y="4" width="3" height="14" fill="${d}"/><circle cx="50" cy="5" r="4" fill="${t}"/>`;
  if (ant === 1) o += `<rect x="36" y="8" width="3" height="10" fill="${d}"/><rect x="61" y="8" width="3" height="10" fill="${d}"/>`;
  if (ant === 2) o += `<path d="M44 18l6-14 6 14z" fill="${d}"/>`;
  if (ant === 3) o += `<circle cx="27" cy="30" r="4" fill="${d}"/><circle cx="73" cy="30" r="4" fill="${d}"/>`;
  // head
  if (head === 0) o += `<rect x="28" y="16" width="44" height="30" rx="8" fill="${c}"/>`;
  if (head === 1) o += `<ellipse cx="50" cy="31" rx="25" ry="17" fill="${c}"/>`;
  if (head === 2) o += `<path d="M30 46l5-30h30l5 30z" fill="${c}"/>`;
  if (s.rarity === 4) o += `<path d="M36 16l3-11 6 8 5-11 5 11 6-8 3 11z" fill="${t}"/>`;
  // eyes
  if (eyes === 0) o += `<circle cx="41" cy="31" r="6" fill="#fff"/><circle cx="59" cy="31" r="6" fill="#fff"/><circle cx="42" cy="32" r="2.6" fill="#1a1310"/><circle cx="60" cy="32" r="2.6" fill="#1a1310"/>`;
  if (eyes === 1) o += `<rect x="34" y="26" width="32" height="10" rx="4" fill="#1a1310"/><rect x="38" y="30" width="24" height="2.5" rx="1" fill="${t}"/>`;
  if (eyes === 2) o += `<circle cx="50" cy="31" r="9" fill="#1a1310"/><circle cx="50" cy="31" r="5" fill="${t}"/><circle cx="52" cy="29" r="1.6" fill="#fff"/>`;
  return `<svg viewBox="0 0 100 106" role="img" aria-label="${s.name}">${o}</svg>`;
}

// ---------- header and nav ----------

function renderTop() {
  const lv = L.yardLevel(S.xp);
  const rates = L.mineRates(S);
  const top = L.maxZone(S);
  const res = L.RES.filter((r, i) => i <= top || S.res[r] >= 1).map((r) => `
    <div class="res"><b><i class="dot ${r}"></i>${fmt(S.res[r])}</b><small>${L.RES_NAME[r]} +${fmtRate(rates[r])}/s</small></div>`).join('');
  return `<div class="brand"><h1>Scrapyard</h1><span class="lv">Yard level ${lv.level} · ${fmt(lv.into)}/${fmt(lv.need)} XP</span></div>
    <div class="xpbar"><i style="width:${(100 * lv.into / lv.need).toFixed(1)}%"></i></div>
    <div class="resrow">${res}</div>
    ${S.boostUntil > now() ? `<div class="boost">2× digging for ${clock(S.boostUntil - now())}</div>` : ''}`;
}

function renderGoal() {
  const q = L.questStatus(S);
  if (!q) return '<div class="goal"><span class="gl">Goals</span><span class="gt">All goals done. The yard is yours.</span></div>';
  return `<button class="goal ${q.done ? 'done' : ''}" data-act="claimquest" ${q.done ? '' : 'disabled'}>
    <span class="gl">Goal ${q.index + 1}/${L.QUESTS.length}</span>
    <span class="gt">${q.text}${q.goal > 1 ? ` <b>${fmt(q.at)}/${fmt(q.goal)}</b>` : ''}</span>
    <span class="gr">${q.done ? 'Claim' : 'Reward'}: ${rewardText(q.reward)}</span>
    <i style="width:${(100 * q.at / q.goal).toFixed(0)}%"></i></button>`;
}

function renderNav() {
  const ready = S.incubator.filter((e) => e.doneAt <= now()).length;
  const claimable = L.missionStatus(S).filter((m) => m.done && !m.claimed).length;
  const badge = { eggs: ready, yard: claimable };
  const tabs = [['yard', 'Yard'], ['eggs', 'Eggs'], ['raid', 'Raid'], ['bots', 'Bots']];
  return tabs.map(([id, name]) => `<button data-act="tab" data-tab="${id}" class="${tab === id ? 'on' : ''}">${name}${badge[id] ? `<span class="badge">${badge[id]}</span>` : ''}</button>`).join('');
}

// ---------- tabs ----------

function renderYard() {
  const lv = L.yardLevel(S.xp).level;
  const miners = L.botsWithJob(S, 'mine');
  const guards = L.botsWithJob(S, 'guard');
  let pen = miners.map((id) => {
    const z = L.ZONES[S.bots[id].zone];
    return `<button class="slot full" data-act="bot" data-id="${id}">${botSvg(id)}<i class="spark"></i>
      <span>${L.SPECIES_BY_ID[id].name}</span><span class="zn" style="color:var(--${z.res})">+${fmtRate(L.mineRate(S, id))}/s</span></button>`;
  }).join('');
  for (let k = miners.length; k < S.slots; k++) pen += `<button class="slot empty" data-act="pick" data-job="mine" aria-label="Add a robot to the pen">+</button>`;
  let gate = guards.map((id) => `<button class="slot full" data-act="bot" data-id="${id}">${botSvg(id)}<span>Lv ${S.bots[id].level}</span></button>`).join('');
  for (let k = guards.length; k < L.MAX_GUARDS; k++) gate += `<button class="slot empty" data-act="pick" data-job="guard" aria-label="Post a guard">+</button>`;
  const lo = (1.5 + 0.8 * lv) * 0.7, hi = (1.5 + 0.8 * lv) * 1.3;
  const raidInfo = lv < 2
    ? 'Rivals leave new yards alone until yard level 2.'
    : `Raiders hit for ${lo.toFixed(1)}–${hi.toFixed(1)}. Next raid in ${timer(S.lastRaid + L.RAID_INTERVAL)}`;
  const drillNames = ['Hand picks', 'Copper drill', 'Titanium drill', 'Plasma cutter'];
  const zones = L.ZONES.map((z) => {
    const open = L.zoneUnlocked(S, z.id);
    const tick = (ok, text) => `<span class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '✗'} ${text}</span>`;
    const req = z.id === 0 || open ? `<span class="ok">Open</span>` : [
      tick(lv >= z.level, `Yard level ${z.level}`),
      tick(S.drill >= z.id, drillNames[z.id]),
      tick(S.bosses[z.id - 1], `Beat ${L.rivalInfo(z.id - 1, L.BOSS).name}`),
    ].join(' · ');
    return `<div class="zone"><i class="sw" style="background:var(--${z.res})"></i><div><b>${z.name}</b> <span class="muted">${L.RES_NAME[z.res]}</span><div class="req">${req}</div></div></div>`;
  }).join('');
  return `
    <div class="pen"><span class="pen-title">The pen · ${miners.length}/${S.slots} digging</span><div class="slots">${pen}</div></div>
    <button class="btn salvage" data-act="salvage">Salvage scrap</button>
    <div class="combo" id="combo"><i></i><span></span></div>
    <div class="card"><h2>Today's missions · day ${S.streak.count} streak</h2>${L.missionStatus(S).map((m) => `
      <div class="row"><div class="grow"><b>${m.text}</b><div class="bar"><i style="width:${100 * m.at / m.goal}%"></i></div><small>${m.at}/${m.goal} · reward: ${L.EGG_NAME[L.maxZone(S)]}</small></div>
        ${m.claimed ? '<span class="ok">Done ✓</span>' : `<button class="btn small" data-act="mission" data-id="${m.id}" ${m.done ? '' : 'disabled'}>Claim</button>`}</div>`).join('')}</div>
    <div class="card"><h2>Gate guards</h2>
      <div class="gate">${gate}<div class="info"><b>Defence ${L.guardPower(S).toFixed(1)}</b>${raidInfo}</div></div></div>
    <div class="card"><h2>Workshop</h2>
      <div class="row"><div class="grow"><b>${drillNames[S.drill]}</b><small>${S.drill < 3 ? `Next: ${drillNames[S.drill + 1]}, needed for ${L.ZONES[S.drill + 1].name}` : 'Best drill fitted'}</small></div>${buyBtn('buy', L.drillCost(S), 'Upgrade', 'data-kind="drill"')}</div>
      <div class="row"><div class="grow"><b>Fence level ${S.fence}</b><small>Each level adds 25% to defence</small></div>${buyBtn('buy', L.fenceCost(S), 'Build', 'data-kind="fence"')}</div>
      <div class="row"><div class="grow"><b>Pen space ${S.slots}/${L.MAX_SLOTS}</b><small>Room for one more digger</small></div>${buyBtn('buy', L.slotCost(S), 'Expand', 'data-kind="slot"')}</div>
    </div>
    <div class="card"><h2>Dig zones</h2>${zones}</div>`;
}

function oddsLine(tier) {
  return L.EGG_ODDS[tier].map((p, r) => (p ? `<span class="r${r}">${L.RARITIES[r]} ${p}%</span>` : '')).filter(Boolean).join(' · ');
}

function renderEggs() {
  const t = now();
  let inc = S.incubator.map((e, k) => `
    <div class="row"><i class="egg t${e.tier} ${e.doneAt <= t ? 'ready' : ''}"></i>
      <div class="grow"><b>${L.EGG_NAME[e.tier]}</b><small>${e.doneAt <= t ? 'Ready to hatch' : `Hatches in ${timer(e.doneAt)}`}</small></div>
      ${e.doneAt <= t ? `<button class="btn" data-act="hatch" data-index="${k}">Hatch!</button>` : ''}</div>`).join('');
  for (let k = S.incubator.length; k < S.incSlots; k++) inc += `<div class="row"><div class="grow muted">Empty incubator</div></div>`;
  const full = S.incubator.length >= S.incSlots;
  const stash = [0, 1, 2, 3].filter((tier) => L.zoneUnlocked(S, tier) || S.eggs[tier] > 0).map((tier) => `
    <div class="row"><i class="egg t${tier}"></i>
      <div class="grow"><b>${L.EGG_NAME[tier]} ×${S.eggs[tier]}</b><small class="odds">${oddsLine(tier)}</small>
        <div class="chips">
          <button class="btn small ghost" data-act="incubate" data-tier="${tier}" ${S.eggs[tier] < 1 || full ? 'disabled' : ''}>Incubate (${clock(L.HATCH_TIME[tier])})</button>
          ${L.zoneUnlocked(S, tier) ? buyBtn('buyegg', L.eggCost(S, tier), 'Buy', `data-tier="${tier}"`) : ''}
        </div></div></div>`).join('');
  const chips = Object.keys(S.chips).filter((m) => S.chips[m] > 0).map((m) => `
    <div class="row"><div class="grow"><b>${L.MOVES[m].name} ×${S.chips[m]}</b><small>${moveDesc(m)}</small></div><span class="tag ${L.MOVES[m].type}">${L.TYPE_NAME[L.MOVES[m].type]}</span></div>`).join('');
  return `
    <div class="card"><h2>Incubator ${S.incubator.length}/${S.incSlots}</h2>${inc}
      <div class="row"><div class="grow"><small>Hatch more eggs at once</small></div>${buyBtn('buy', L.incSlotCost(S), 'Add slot', 'data-kind="inc"')}</div></div>
    <div class="card"><h2>Lucky hatch</h2>
      <div class="bar big"><i style="width:${100 * S.pity / (L.PITY - 1)}%"></i></div>
      <p class="muted" style="font-size:12.5px;margin-top:6px">${S.pity >= L.PITY - 1 ? '<b class="r2">Charged! Your next egg is Rare or better.</b>' : `A <span class="r2">Rare</span> or better is guaranteed within ${L.PITY - S.pity} hatch${L.PITY - S.pity > 1 ? 'es' : ''}.`}</p></div>
    <div class="card"><h2>Egg stash</h2>${stash}<p class="muted" style="font-size:12.5px;margin-top:8px">Raids pay eggs for free. A duplicate robot levels up the one you own.</p></div>
    <div class="card"><h2>Move chips</h2>${chips || '<p class="muted">None yet. Rivals drop them when you win a raid.</p>'}
      ${chips ? '<p class="muted" style="font-size:12.5px;margin-top:8px">Open a robot in Bots to teach a move.</p>' : ''}</div>`;
}

function moveDesc(m) {
  const mv = L.MOVES[m];
  const what = mv.heal ? `Repairs ${Math.round(mv.heal * 100)}% health` : `${mv.power}× damage`;
  return `${what}${mv.cd ? ` · ${mv.cd}-turn recharge` : ''}`;
}

function renderRaid() {
  const t = now();
  const top = L.maxZone(S);
  let out = '';
  if (S.revenge) {
    out += `<div class="card"><b class="no">${L.rivalInfo(S.revenge.z, S.revenge.i).name} raided you.</b> <span class="muted">Beat them for 1.5× loot and a bonus egg.</span></div>`;
  }
  for (let z = top; z >= 0; z--) {
    const rows = [0, 1, 2, 3].map((i) => {
      const r = L.rivalInfo(z, i);
      const ready = L.rivalReady(S, z, i, t);
      const rev = S.revenge && S.revenge.z === z && S.revenge.i === i;
      const note = r.boss ? (S.bosses[z] ? 'Boss · beaten' : `Boss · guards the way to ${L.ZONES[Math.min(3, z + 1)].name}`) : `Lv ${r.team[0].level} · ${r.team.length} guard${r.team.length > 1 ? 's' : ''}`;
      return `<div class="rival ${r.boss ? 'boss' : ''}"><div class="team">${r.team.map((f) => botSvg(f.species)).join('')}</div>
        <div class="grow" style="flex:1;min-width:0"><b>${r.name}</b> ${rev ? '<span class="tag thermal">Revenge</span>' : ''}<br><small class="muted">${note}</small></div>
        ${ready ? `<button class="btn small" data-act="raid" data-z="${z}" data-i="${i}">Raid</button>` : `<span class="muted">${timer(S.rivalCd[`${z}-${i}`])}</span>`}</div>`;
    }).join('');
    out += `<div class="card"><h2>${L.ZONES[z].name} rivals · ${L.EGG_NAME[z]}s</h2>${rows}</div>`;
  }
  if (top < 3) out += `<p class="muted" style="margin:12px 4px;font-size:13px">Tougher rivals with better eggs wait in ${L.ZONES[top + 1].name}. See Dig zones in the Yard for what it needs.</p>`;
  return out;
}

function jobLabel(bot) {
  if (bot.job === 'mine') return `Digging ${L.RES_NAME[L.ZONES[bot.zone].res].toLowerCase()}`;
  return bot.job === 'guard' ? 'On guard' : 'Resting';
}

function renderBots() {
  const owned = Object.keys(S.bots).length;
  const cells = L.SPECIES.map((s) => {
    const bot = S.bots[s.id];
    if (!bot) return `<div class="cell unknown">${botSvg(s.id)}<div class="r${s.rarity}">???</div><div class="job">${L.RARITIES[s.rarity]}</div></div>`;
    return `<button class="cell" data-act="bot" data-id="${s.id}">${botSvg(s.id)}<div class="r${s.rarity}"><b>${s.name}</b></div><div class="job">Lv ${bot.level} · ${jobLabel(bot)}</div></button>`;
  }).join('');
  return `<div class="card"><h2>Catalog ${owned}/${L.SPECIES.length}</h2>
      <p class="muted" style="font-size:12.5px;margin-bottom:8px"><span class="tag spark">Spark</span> beats <span class="tag hydro">Hydraulic</span> beats <span class="tag thermal">Thermal</span> beats <span class="tag spark">Spark</span></p>
      <div class="grid">${cells}</div></div>
    <p style="text-align:center;margin-top:16px"><button class="muted" data-act="mute" style="text-decoration:underline;font-size:12.5px">Sound: ${S.muted ? 'off' : 'on'}</button> · <button class="muted" data-act="reset" style="text-decoration:underline;font-size:12.5px">Reset save</button></p>`;
}

function renderMain() {
  return { yard: renderYard, eggs: renderEggs, raid: renderRaid, bots: renderBots }[tab]();
}

// ---------- sheets ----------

function botRow(id, act, extra = '', sel = false) {
  const s = L.SPECIES_BY_ID[id], bot = S.bots[id];
  return `<button class="pick ${sel ? 'sel' : ''}" data-act="${act}" data-id="${id}" ${extra}>${botSvg(id)}
    <span style="flex:1"><b class="r${s.rarity}">${s.name}</b> <span class="tag ${s.type}">${L.TYPE_NAME[s.type]}</span><br>
    <small class="muted">Lv ${bot.level} · power ${L.botPower(id, bot.level).toFixed(1)} · ${jobLabel(bot)}</small></span></button>`;
}
const byPower = (a, b) => L.botPower(b, S.bots[b].level) - L.botPower(a, S.bots[a].level);

function renderSheet() {
  if (!sheet) return '';
  const close = `<button class="close" data-act="close" aria-label="Close">×</button>`;
  if (sheet.type === 'pick') {
    const ids = Object.keys(S.bots).filter((id) => S.bots[id].job !== sheet.job).sort(byPower);
    const title = sheet.job === 'mine' ? 'Put a robot in the pen' : 'Post a guard';
    const hint = sheet.job === 'mine' ? `It will dig in ${L.ZONES[L.maxZone(S)].name}. Change the zone from the robot's page.` : 'Guards do not dig, but they stop raiders taking your scrap.';
    return `<div class="sheet">${close}<h3>${title}</h3><p class="muted">${hint}</p>
      ${ids.map((id) => botRow(id, 'job', `data-job="${sheet.job}" data-zone="${L.maxZone(S)}"`)).join('') || '<p class="muted" style="margin-top:10px">No spare robots. Hatch an egg to get another.</p>'}</div>`;
  }
  if (sheet.type === 'bot') {
    const id = sheet.id, s = L.SPECIES_BY_ID[id], bot = S.bots[id];
    const f = L.makeFighter(id, bot.level, bot.moves);
    const zoneBtns = L.ZONES.filter((z) => L.zoneUnlocked(S, z.id)).map((z) => {
      const on = bot.job === 'mine' && bot.zone === z.id;
      return `<button class="btn small ${on ? '' : 'ghost'}" data-act="job" data-id="${id}" data-job="mine" data-zone="${z.id}">Dig ${L.RES_NAME[z.res].toLowerCase()}</button>`;
    }).join('');
    const slots = [0, 1].map((k) => {
      const m = bot.moves[k];
      return `<div class="row"><div class="grow"><b>${m ? L.MOVES[m].name : `Move slot ${k + 1}: empty`}</b>${m ? `<small>${moveDesc(m)}</small>` : ''}</div>${m ? `<span class="tag ${L.MOVES[m].type}">${L.TYPE_NAME[L.MOVES[m].type]}</span>` : ''}</div>`;
    }).join('');
    const teach = Object.keys(S.chips).filter((m) => S.chips[m] > 0 && !bot.moves.includes(m)).map((m) => `
      <div class="row"><div class="grow"><b>${L.MOVES[m].name}</b> <span class="tag ${L.MOVES[m].type}">${L.TYPE_NAME[L.MOVES[m].type]}</span><small>${moveDesc(m)} · ${S.chips[m]} chip${S.chips[m] > 1 ? 's' : ''}</small></div>
        <button class="btn small ghost" data-act="teach" data-id="${id}" data-slot="0" data-move="${m}">Slot 1</button>
        <button class="btn small ghost" data-act="teach" data-id="${id}" data-slot="1" data-move="${m}">Slot 2</button></div>`).join('');
    return `<div class="sheet">${close}
      <div class="hero">${botSvg(id)}<div><h3 class="r${s.rarity}">${s.name}</h3>
        <span class="tag ${s.type}">${L.TYPE_NAME[s.type]}</span> <span class="r${s.rarity}">${L.RARITIES[s.rarity]}</span>
        <p>Level ${bot.level} · power ${L.botPower(id, bot.level).toFixed(1)} · ${f.maxHp} health</p>
        <p class="muted" style="font-size:12.5px">Beats ${L.TYPE_NAME[L.BEATS[s.type]]}, weak to ${L.TYPE_NAME[weakTo(s.type)]}</p></div></div>
      <div class="row"><div class="grow"><b>Tune-up to level ${bot.level + 1}</b><small>+20% of base power for digging, guarding and fighting</small></div>${buyBtn('tune', L.tuneCost(S, id), 'Tune', `data-id="${id}"`)}</div>
      <h2 class="muted" style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;margin:12px 0 4px">Job: ${jobLabel(bot)}</h2>
      <div class="chips">${zoneBtns}
        <button class="btn small ${bot.job === 'guard' ? '' : 'ghost'}" data-act="job" data-id="${id}" data-job="guard">Guard</button>
        <button class="btn small ${bot.job === 'idle' ? '' : 'ghost'}" data-act="job" data-id="${id}" data-job="idle">Rest</button></div>
      <h2 class="muted" style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;margin:14px 0 0">Attacks</h2>
      <div class="row"><div class="grow"><b>${L.MOVES[f.moves[0]].name}</b><small>Basic attack, always ready</small></div><span class="tag ${s.type}">${L.TYPE_NAME[s.type]}</span></div>
      ${slots}
      ${teach ? `<h2 class="muted" style="font-size:12px;letter-spacing:1.5px;text-transform:uppercase;margin:14px 0 0">Teach from a chip</h2>${teach}` : ''}</div>`;
  }
  if (sheet.type === 'team') {
    const r = L.rivalInfo(sheet.z, sheet.i);
    const ids = Object.keys(S.bots).sort(byPower);
    const foes = r.team.map((f) => `<span class="tag ${L.SPECIES_BY_ID[f.species].type}">${L.SPECIES_BY_ID[f.species].name} Lv ${f.level}</span>`).join(' ');
    return `<div class="sheet">${close}<h3>Raid ${r.name}</h3><p class="muted">They field: ${foes}</p>
      <p style="margin-top:8px">Pick up to three robots. The first one picked fights first.</p>
      ${ids.map((id) => { const n = sheet.team.indexOf(id); return botRow(id, 'toggle', '', n >= 0).replace('</small>', `</small>${n >= 0 ? ` <b class="ok">#${n + 1}</b>` : ''}`); }).join('')}
      <button class="btn" style="width:100%;margin-top:12px" data-act="fight" ${sheet.team.length ? '' : 'disabled'}>Start raid</button></div>`;
  }
  if (sheet.type === 'hatching') {
    return `<div class="sheet"><div class="reveal"><div class="cracking rr${sheet.result.species.rarity}"><i class="egg t${sheet.tier}"></i></div>
      <h3>Something is moving…</h3><p class="muted" style="margin-bottom:12px">&nbsp;</p></div></div>`;
  }
  if (sheet.type === 'hatched') {
    const h = sheet.result, s = h.species;
    return `<div class="sheet"><div class="reveal rr${s.rarity}">${s.rarity >= 2 ? '<div class="rays"></div>' : ''}${botSvg(s.id)}
      ${h.lucky ? '<p><span class="tag spark">Lucky hatch</span></p>' : ''}<h3 class="r${s.rarity}">${s.name}</h3>
      <p><span class="tag ${s.type}">${L.TYPE_NAME[s.type]}</span> <span class="r${s.rarity}">${L.RARITIES[s.rarity]}</span></p>
      <p style="margin:8px 0 12px">${h.isNew ? `New robot! ${S.bots[s.id].job === 'mine' ? 'It went straight into the pen.' : 'The pen is full, so it is resting.'}` : `Duplicate: your ${s.name} is now level ${h.level}.`}</p>
      <button class="btn" data-act="close">Nice</button></div></div>`;
  }
  if (sheet.type === 'loot') {
    const l = sheet.loot;
    if (!l.won) return `<div class="sheet"><h3>Raid failed</h3><p class="muted">${sheet.name} held the gate. Tune up your robots, teach them a move, or bring a type that beats theirs.</p><button class="btn" style="margin-top:12px" data-act="close">Back to the yard</button></div>`;
    const eggs = l.eggs.map((n, tier) => (n ? `<div class="row"><i class="egg t${tier}"></i><div class="grow"><b>${L.EGG_NAME[tier]} ×${n}</b></div></div>` : '')).join('');
    return `<div class="sheet"><h3>Raid won!</h3><p class="muted">You cleaned out ${sheet.name}.${l.revenge ? ' Revenge bonus applied.' : ''}</p>
      ${l.firstBoss ? `<p class="ok" style="margin-top:6px"><b>Boss beaten.</b> One requirement for the next zone is done.</p>` : ''}
      ${eggs}
      <div class="row"><div class="grow"><b>${costHtml({ [l.res]: l.amount })} ${L.RES_NAME[l.res]}</b></div></div>
      ${l.chip ? `<div class="row"><div class="grow"><b>Move chip: ${L.MOVES[l.chip].name}</b><small>${moveDesc(l.chip)}</small></div></div>` : ''}
      <div class="row"><div class="grow"><b>+${l.xp} XP</b></div></div>
      <button class="btn" style="margin-top:12px" data-act="close">Collect</button></div>`;
  }
  if (sheet.type === 'away') {
    const a = sheet.away;
    const gains = L.RES.filter((r) => a.gains[r] >= 1).map((r) => `<div class="row"><div class="grow"><b>${costHtml({ [r]: a.gains[r] })} ${L.RES_NAME[r]}</b></div></div>`).join('');
    const raids = a.raids.map((r) => `<div class="row"><div class="grow"><b class="${r.repelled ? 'ok' : 'no'}">${r.rival} ${r.repelled ? 'was driven off' : 'broke in'}</b><small>${r.repelled ? `Your guards held. +${r.bonus} tin salvaged from the wreckage.` : `Lost ${Object.keys(r.lost).map((k) => `${fmt(r.lost[k])} ${k}`).join(', ') || 'nothing'}.`}</small></div></div>`).join('');
    const capped = a.dt > L.OFFLINE_CAP;
    return `<div class="sheet"><h3>While you were away</h3><p class="muted">Gone ${clock(a.dt)}.${capped ? ' Batteries last 8 hours, so digging stopped there.' : ''}</p>
      ${gains || '<p class="muted" style="margin-top:8px">Nothing was dug. Put robots in the pen.</p>'}${raids}
      ${sheet.daily ? `<div class="row"><i class="egg t${sheet.daily.tier}"></i><div class="grow"><b>Daily egg: ${L.EGG_NAME[sheet.daily.tier]}</b><small>Day ${sheet.daily.count} streak${sheet.daily.count < 3 ? '. Reach day 3 for a better egg.' : '.'}</small></div></div>` : ''}
      <button class="btn" style="margin-top:12px" data-act="close">Back to work</button></div>`;
  }
  return '';
}

// ---------- battle ----------

function startBattle(z, i, team) {
  const rival = L.rivalInfo(z, i);
  const b = L.createBattle(team.map((id) => ({ species: id, level: S.bots[id].level, moves: S.bots[id].moves })), rival.team);
  B = { b, rival, z, i, busy: false, auto: false, view: { pi: 0, ei: 0, php: b.p.map((f) => f.hp), ehp: b.e.map((f) => f.hp) },
    msg: `${rival.name} sends out ${b.e[0].name}!`, sub: 'Pick an attack.', fx: {} };
  sheet = null;
  renderBattle();
}

function fighterHtml(f, hp, side, team, hps, activeIdx) {
  const pct = Math.max(0, 100 * hp / f.maxHp);
  const cls = [side === 'p' ? 'me' : 'enemy', B.fx.lunge === side ? 'lunge' : '', B.fx.hit === side ? 'hit' : ''].join(' ');
  const pips = team.map((_, k) => `<i class="${k < activeIdx || hps[k] <= 0 ? 'down' : ''}"></i>`).join('');
  return `<div class="fighter ${cls}">${botSvg(f.species)}<div class="meta"><b>${f.name}</b> <span class="tag ${f.type}">${L.TYPE_NAME[f.type]}</span> <small class="muted">Lv ${f.level}</small>
    <div class="hp ${pct < 30 ? 'low' : ''}"><i style="width:${pct}%"></i></div><small>${Math.ceil(hp)}/${f.maxHp}</small> <span class="pips">${pips}</span></div></div>`;
}

function renderBattle() {
  const el = $('battle');
  if (!B) { el.hidden = true; el.innerHTML = ''; return; }
  const { b, view } = B;
  const pf = b.p[Math.min(view.pi, b.p.length - 1)], ef = b.e[Math.min(view.ei, b.e.length - 1)];
  const live = b.p[Math.min(b.pi, b.p.length - 1)];
  const moves = live.moves.map((m) => {
    const mv = L.MOVES[m], cd = live.cds[m] || 0;
    const eff = mv.heal ? '' : { 1.5: ' · strong', 0.67: ' · weak' }[L.typeMult(mv.type, ef.type)] || '';
    return `<button class="btn ${mv.basic ? 'ghost' : ''}" data-act="move" data-move="${m}" ${B.busy || cd > 0 || b.over ? 'disabled' : ''}>${mv.name}
      <small>${cd > 0 ? `recharging, ${cd} turn${cd > 1 ? 's' : ''}` : moveDesc(m) + eff}</small></button>`;
  }).join('');
  el.hidden = false;
  el.innerHTML = `<div class="arena">
    ${fighterHtml(ef, view.ehp[Math.min(view.ei, b.e.length - 1)], 'e', b.e, view.ehp, view.ei)}
    ${fighterHtml(pf, view.php[Math.min(view.pi, b.p.length - 1)], 'p', b.p, view.php, view.pi)}
    <div class="blog">${B.msg}<small>${B.sub || '&nbsp;'}</small></div>
    <div class="moves">${moves}</div>
    <div class="bfoot"><button class="btn small ghost" data-act="auto">Auto: ${B.auto ? 'on' : 'off'}</button><button class="btn small ghost" data-act="flee">Retreat</button></div>
    ${B.fx.banner ? `<div class="banner ${B.fx.type}">${B.fx.banner}!</div>` : ''}${B.fx.flash ? '<div class="flash"></div>' : ''}</div>`;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function playEvent(ev) {
  const { b, view } = B;
  if (ev.faint) {
    const f = ev.faint === 'e' ? b.e[ev.idx] : b.p[ev.idx];
    B.msg = `${f.name} is scrapped!`;
    B.sub = '';
    B.fx = {};
    renderBattle();
    await wait(650);
    if (ev.faint === 'e' && ev.idx + 1 < b.e.length) { view.ei = ev.idx + 1; B.msg = `${B.rival.name} sends out ${b.e[view.ei].name}!`; }
    if (ev.faint === 'p' && ev.idx + 1 < b.p.length) { view.pi = ev.idx + 1; B.msg = `${b.p[view.pi].name} rolls in!`; }
    renderBattle();
    await wait(500);
    return;
  }
  const mv = L.MOVES[ev.move];
  const me = ev.side === 'p' ? b.p[view.pi] : b.e[view.ei];
  B.msg = `${me.name} uses ${mv.name}!`;
  B.sub = '';
  B.fx = { lunge: mv.heal ? null : ev.side, banner: mv.basic ? null : mv.name, type: mv.type };
  if (!mv.basic) sfx.ult();
  renderBattle();
  await wait(mv.basic ? 280 : 900);
  if (ev.heal !== undefined) {
    (ev.side === 'p' ? view.php : view.ehp)[ev.idx] = ev.hpAfter;
    B.sub = `Repaired ${ev.heal} health.`;
    B.fx = {};
  } else {
    (ev.side === 'p' ? view.ehp : view.php)[ev.idx] = ev.hpAfter;
    B.sub = `${ev.dmg} damage.${ev.mult > 1 ? ' Type advantage!' : ev.mult < 1 ? ' Resisted.' : ''}`;
    B.fx = { hit: ev.side === 'p' ? 'e' : 'p', flash: !mv.basic };
    sfx.hit();
    buzz(mv.basic ? 15 : [30, 30, 60]);
  }
  renderBattle();
  await wait(520);
  B.fx = {};
}

async function doMove(moveId) {
  if (!B || B.busy || B.b.over) return;
  B.busy = true;
  const events = L.playerTurn(B.b, moveId);
  for (const ev of events) {
    if (!B) return;
    await playEvent(ev);
  }
  if (!B) return;
  B.busy = false;
  if (B.b.over) return endBattle(B.b.over === 'win');
  B.msg = 'Your move.';
  B.sub = '';
  renderBattle();
  if (B.auto) setTimeout(() => B && !B.busy && doMove(L.autoPick(B.b.p[B.b.pi])), 300);
}

function endBattle(won) {
  const loot = L.finishRaid(S, B.z, B.i, won, now());
  sheet = { type: 'loot', loot, name: B.rival.name };
  (won ? sfx.win : sfx.lose)();
  B = null;
  renderBattle();
  save();
  render();
}

// ---------- actions ----------

function toast(text, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = text;
  $('toasts').appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

const actions = {
  tab(d) { tab = d.tab; window.scrollTo(0, 0); },
  close() { sheet = null; },
  salvage(d, el) {
    const hit = L.salvage(S, now());
    const f = document.createElement('span');
    f.className = `float ${hit.lucky ? 'jackpot' : ''}`;
    f.textContent = hit.lucky ? `JACKPOT +${hit.gain}` : `+${hit.gain}`;
    if (hit.lucky) { sfx.jackpot(); buzz([20, 40, 80]); } else { sfx.tap(); buzz(8); }
    showCombo();
    f.style.left = `${30 + Math.random() * 40}%`;
    el.appendChild(f);
    setTimeout(() => f.remove(), 1100);
  },
  pick(d) { sheet = { type: 'pick', job: d.job }; },
  bot(d) { sheet = { type: 'bot', id: d.id }; },
  job(d) {
    if (!L.setJob(S, d.id, d.job, Number(d.zone || 0))) {
      toast(d.job === 'mine' ? 'The pen is full. Expand it or rest a robot first.' : 'All three guard posts are taken.', 'bad');
    } else if (sheet && sheet.type === 'pick') sheet = null;
  },
  buy(d) { if (({ slot: L.buySlot, drill: L.buyDrill, fence: L.buyFence, inc: L.buyIncSlot })[d.kind](S)) sfx.buy(); },
  tune(d) { if (L.tuneUp(S, d.id)) sfx.buy(); },
  claimquest() {
    const reward = L.claimQuest(S);
    if (reward) { toast(`Goal complete! +${rewardText(reward)}`, 'good'); sfx.claim(); buzz(25); }
  },
  mission(d) {
    const reward = L.claimMission(S, d.id);
    if (reward) { toast(`Mission complete! +${rewardText(reward)}`, 'good'); sfx.claim(); buzz(25); }
  },
  crate(d, el) {
    const c = L.openCrate(S, now());
    el.remove();
    crateEl = null;
    sfx.crate();
    buzz(20);
    if (c.kind === 'egg') toast(`Supply crate: a ${L.EGG_NAME[c.tier]}!`, 'good');
    else if (c.kind === 'boost') toast('Supply crate: fresh batteries! 2× digging for 60 seconds.', 'good');
    else toast(`Supply crate: +${rewardText(c)}`, 'good');
  },
  mute() { S.muted = !S.muted; },
  teach(d) { if (L.teachMove(S, d.id, Number(d.slot), d.move)) toast(`${L.SPECIES_BY_ID[d.id].name} learned ${L.MOVES[d.move].name}!`, 'good'); },
  buyegg(d) { if (L.buyEgg(S, Number(d.tier))) sfx.buy(); },
  incubate(d) { if (L.incubate(S, Number(d.tier), now())) sfx.buy(); },
  hatch(d) {
    const tier = S.incubator[Number(d.index)].tier;
    const result = L.hatch(S, Number(d.index), now());
    if (!result) return;
    sheet = { type: 'hatching', result, tier };
    sfx.shake();
    buzz([30, 60, 30, 60, 30]);
    setTimeout(() => {
      if (!sheet || sheet.result !== result) return;
      sheet = { type: 'hatched', result };
      sfx.hatch(result.species.rarity);
      buzz(result.species.rarity >= 2 ? [40, 40, 120] : 30);
      render();
    }, 1400);
  },
  raid(d) {
    const team = Object.keys(S.bots).sort(byPower).slice(0, 3);
    sheet = { type: 'team', z: Number(d.z), i: Number(d.i), team };
  },
  toggle(d) {
    const k = sheet.team.indexOf(d.id);
    if (k >= 0) sheet.team.splice(k, 1);
    else if (sheet.team.length < 3) sheet.team.push(d.id);
    else toast('Three robots at most. Tap one to drop it.', 'bad');
  },
  fight() { startBattle(sheet.z, sheet.i, sheet.team.slice()); },
  move(d) { doMove(d.move); },
  auto() {
    B.auto = !B.auto;
    renderBattle();
    if (B.auto && !B.busy) doMove(L.autoPick(B.b.p[B.b.pi]));
  },
  flee() { if (B) endBattle(false); },
  reset() {
    if (confirm('Wipe your yard and start again?')) {
      localStorage.removeItem(KEY);
      S = L.newState(now());
      sheet = null;
      tab = 'yard';
    }
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  actions[el.dataset.act](el.dataset, el);
  save();
  render();
});
$('sheet').addEventListener('click', (e) => {
  if (e.target.id === 'sheet' && sheet && !['hatching', 'hatched', 'loot', 'away'].includes(sheet.type)) { sheet = null; render(); }
});

// ---------- loop ----------

function setHtml(id, key, html) {
  if (last[key] !== html) {
    $(id).innerHTML = html;
    last[key] = html;
  }
}

// Combo meter under the salvage button; drawn directly so taps never rebuild the yard.
function showCombo() {
  const el = $('combo');
  if (!el) return;
  const live = now() - S.lastTap <= 1.5 && S.combo > 1;
  el.classList.toggle('on', live);
  if (!live) return;
  el.firstChild.style.width = `${2 * S.combo}%`;
  el.lastChild.textContent = `Combo ×${(1 + (S.combo - 1) / 24.5).toFixed(1)}`;
}

// A supply crate drifts across the screen every few minutes; tap it before it leaves.
let crateEl = null;
function maybeCrate() {
  if (crateEl || B || sheet || document.hidden || !L.crateDue(S, now())) return;
  crateEl = document.createElement('button');
  crateEl.id = 'crate';
  crateEl.dataset.act = 'crate';
  crateEl.setAttribute('aria-label', 'Supply crate');
  crateEl.style.top = `${22 + Math.random() * 30}%`;
  crateEl.innerHTML = '<i></i>';
  crateEl.addEventListener('animationend', (e) => {
    if (e.target !== crateEl) return;
    crateEl.remove();
    crateEl = null;
    L.skipCrate(S, now());
  });
  document.body.appendChild(crateEl);
}

function render() {
  setHtml('hud', 'top', renderTop());
  setHtml('goal', 'goal', renderGoal());
  setHtml('nav', 'nav', renderNav());
  setHtml('main', 'main', renderMain());
  const sh = renderSheet();
  $('sheet').hidden = !sh;
  setHtml('sheet', 'sheet', sh);
  const t = now();
  document.querySelectorAll('[data-until]').forEach((el) => { el.textContent = clock(Number(el.dataset.until) - t); });
}

function tick() {
  const out = L.advance(S, now());
  for (const r of out.raids) {
    if (r.repelled) toast(`${r.rival} tried to raid you. Your guards drove them off! +${r.bonus} tin`, 'good');
    else buzz([60, 40, 60]), toast(`${r.rival} raided your yard and took ${Object.keys(r.lost).map((k) => `${fmt(r.lost[k])} ${k}`).join(', ') || 'nothing'}. Post guards at the gate.`, 'bad');
  }
  for (const up of L.levelRewards(S)) {
    toast(`Yard level ${up.level}! +${rewardText(up.reward)}`, 'good');
    sfx.claim();
  }
  maybeCrate();
  showCombo();
  render();
}

// Catch up on time away, then start.
const away = L.advance(S, now());
const daily = L.claimDaily(S, dayStr(0), dayStr(-1));
if (!S.daily) S.daily = { day: dayStr(0), base: { hatched: S.stats.hatched, raidsWon: S.stats.raidsWon, taps: S.stats.taps }, claimed: {} };
if (away.dt > 60) sheet = { type: 'away', away, daily };
else if (daily) toast(`Daily egg: ${L.EGG_NAME[daily.tier]} added to your stash. Day ${daily.count} streak.`, 'good');
save();
render();
setInterval(tick, 250);
setInterval(save, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
