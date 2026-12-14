// Adulting V2 Drop A: the "Director" engine.
// Pure game logic (no DOM). Owns: Storyteller (paced crises), Stat States,
// the Soft Fail Ladder, and Daily Intents. main.js wires it to the screen.
//
// Pillar: BUILD, RISK, PROTECT.

import { isCoverActive } from "./takaful.js";
import { confidantRank } from "./confidants.js";
import { ACTION_RULES } from "./config.js";

const clamp = (n, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const rint = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

/* ------------------------------------------------------------------ *
 * ECONOMY KNOBS (researched KL numbers, tuned for "tight but fair")
 * ------------------------------------------------------------------ */
export const ECON = {
  roomRent: 850, // shared room, KL (RM500 to RM1,500 range)
  studioRent: 1500, // studio near LRT (RM1,200 to RM2,000 range)
  lateFee: 50,
  ahLong: { principal: 1500, repay: 1950 }, // 30% in one cycle: brutal on purpose
  nearMissWindow: [12, 18],
  crisisWindow: [20, 50]
};

/* ------------------------------------------------------------------ *
 * STATE SHAPE
 * ------------------------------------------------------------------ */
export function freshDirector(characterId) {
  const crisisPool = ["dengue", "commute_accident", "appendicitis"];
  return {
    crisisId: pick(crisisPool),
    crisisDay: rint(ECON.crisisWindow[0], ECON.crisisWindow[1]),
    crisisDone: false,
    crisisWarned: 0,
    nearMissDay: rint(ECON.nearMissWindow[0], ECON.nearMissWindow[1]),
    nearMissDone: false,
    forcedQueue: [], // event ids the Storyteller wants next
    workDays: [], // recent days with overtime or freelance (habit risk)
    missedBills: 0,
    ladder: 0, // 0 safe, 1 warned, 2 Ah Long offered, 3 ended
    cleanCycles: 0,
    arrears: 0,
    ahLong: null, // { owed, dueTotalDay }
    ended: null,
    intents: [],
    intentStats: { done: 0, missed: 0 },
    lastIntentRollDay: 0,
    lessons: {}
  };
}

export function ensureDirector(state) {
  if (!state.director) state.director = freshDirector(state.characterId);
  const d = state.director;
  const f = freshDirector(state.characterId);
  for (const k of Object.keys(f)) if (d[k] === undefined) d[k] = f[k];
  return d;
}

/* ------------------------------------------------------------------ *
 * STAT STATES (stats that DO something)
 * ------------------------------------------------------------------ */
export function getStatStates(state) {
  const s = state.stats;
  const out = [];
  if (s.stress >= 70) {
    out.push({ id: "frazzled", icon: "😵", name: "Frazzled", tone: "bad", text: "Freelance odds down, small mistakes creep in" });
  }
  if (s.happiness >= 75 && s.stress < 50) {
    out.push({ id: "onaroll", icon: "🔥", name: "On a Roll", tone: "good", text: "Better odds on freelance and promotions" });
  }
  if (s.health < 45) {
    out.push({ id: "rundown", icon: "🤒", name: "Run Down", tone: "bad", text: "Hospital trouble is more likely, shifts hit harder" });
  }
  if (isCoverActive(state, "medical") || isCoverActive(state, "income")) {
    out.push({ id: "protected", icon: "🛡️", name: "Covered", tone: "good", text: "Sleep easier (-1 Stress a day) and bolder moves feel safer" });
  }
  return out;
}

export function stateMods(state) {
  const ids = new Set(getStatStates(state).map(x => x.id));
  const frazzleScale = confidantRank(state, "tessa") >= 4 ? 0.5 : 1;
  return {
    freelance: (ids.has("frazzled") ? -0.12 * frazzleScale : 0) + (ids.has("onaroll") ? 0.1 : 0) + (isCoverActive(state, "income") ? 0.06 : 0),
    promo: (ids.has("onaroll") ? 0.05 : ids.has("frazzled") ? -0.05 * frazzleScale : 0) + (confidantRank(state, "peishan") >= 3 ? 0.1 : 0),
    shiftStress: (ids.has("rundown") ? 1 : 0) - (confidantRank(state, "peishan") >= 1 ? 2 : 0),
    dailyStress: (ids.has("protected") ? -1 : 0) - (confidantRank(state, "ibuleha") >= 5 ? 2 : 0)
  };
}

/* ------------------------------------------------------------------ *
 * STORYTELLER (pacing, foreshadowing, pity, habits)
 * ------------------------------------------------------------------ */
const MEDICAL_IDS = new Set(["dengue", "commute_accident", "appendicitis", "critical", "slipped_disc"]);
export const isMedicalEvent = id => MEDICAL_IDS.has(id);

export function recordHabit(state, actionId) {
  const d = ensureDirector(state);
  if (["overtime", "side", "workout"].includes(actionId)) {
    d.workDays.push(state.totalDays);
    d.workDays = d.workDays.filter(x => state.totalDays - x <= 10);
  }
}

/** Habits and condition make medical events more likely (player-triggered risk). */
export function habitRiskMultiplier(state) {
  const d = ensureDirector(state);
  let m = 1.25; // base lean toward medical so the lesson lands
  m += Math.min(0.5, d.workDays.length * 0.07);
  if (state.stats.stress >= 70) m += 0.2;
  if (state.stats.health < 45) m += 0.25;
  if (state.stats.energy < 25) m += 0.1;
  return clamp(m, 1, 2.2);
}

const FORESHADOW = {
  dengue: [
    { from: "Pei Shan", role: "Senior Colleague", avatar: "🐈", text: "You look flushed. Two people in my Cheras block just got dengue. Check yourself if the fever sticks, okay?" },
    { from: "Ibu Leha", role: "Family Anchor", avatar: "❤️", text: "Your voice sounds weak on the phone. Drink water, rest, and see a doctor if the body aches don't go away." }
  ],
  commute_accident: [
    { from: "Ibu Leha", role: "Family Anchor", avatar: "❤️", text: "It's been raining all week in Klang and KL. Ride slowly or take the LRT, please. Ibu worries." },
    { from: "Abang Rigin", role: "24h Mamak Co-Owner", avatar: "🍜", text: "Saw a rider slide on the slip road outside my shop this morning. Scary stuff. Take care out there, dik." }
  ],
  appendicitis: [
    { from: "Pei Shan", role: "Senior Colleague", avatar: "🐈", text: "You keep holding your right side at your desk. That dull ache has been there since Monday, hasn't it?" },
    { from: "Thiru", role: "Risk Planner", avatar: "🛡️", text: "Don't ignore sharp stomach pain, bro. I've seen too many 25-year-olds walk into ER too late." }
  ]
};

/** Called once per new day. Returns an array of { type, ... } the UI should show. */
export function storytellerDaily(state, hooks) {
  const d = ensureDirector(state);
  const day = state.totalDays;
  const notes = [];

  // Foreshadow 2 days and 1 day before the planned crisis.
  if (!d.crisisDone) {
    const left = d.crisisDay - day;
    if ((left === 2 && d.crisisWarned < 1) || (left === 1 && d.crisisWarned < 2)) {
      const lines = FORESHADOW[d.crisisId] || FORESHADOW.dengue;
      const m = lines[d.crisisWarned % lines.length];
      hooks.pushMessage(m.from, m.role, m.avatar, m.text);
      d.crisisWarned++;
    }
    if (left <= 0) {
      d.forcedQueue.push(d.crisisId);
      d.crisisDone = true; // consumed when the next action resolves
      notes.push({ type: "crisis_due" });
    }
  }

  // One early near miss so the player feels the system before the big one.
  if (!d.nearMissDone && day >= d.nearMissDay) {
    d.forcedQueue.push("slipped_disc");
    d.nearMissDone = true;
  }
  return notes;
}

/** Event id the Storyteller wants to fire next (or null). Consumed by caller. */
export function takeForcedEvent(state) {
  const d = ensureDirector(state);
  return d.forcedQueue.shift() || null;
}

/** A natural medical shock counts toward the guaranteed one. */
export function noteMedicalHappened(state, eventId) {
  const d = ensureDirector(state);
  if (["dengue", "commute_accident", "appendicitis", "critical"].includes(eventId) && state.totalDays >= 12) {
    d.crisisDone = true;
    d.forcedQueue = d.forcedQueue.filter(id => id !== d.crisisId || id === "slipped_disc");
  }
}

/* ------------------------------------------------------------------ *
 * SOFT FAIL LADDER
 * ------------------------------------------------------------------ */
export function billsOwed(state, base) {
  const d = ensureDirector(state);
  const ahLongDue = d.ahLong ? d.ahLong.owed : 0;
  return { arrears: d.arrears, ahLongDue, total: base + d.arrears + ahLongDue };
}

/**
 * Run when the envelope is stamped. `cash` is what the player has now.
 * Returns { paid, unpaid, stage, ended, tookCleanCycle }.
 */
export function resolveSettlement(state, baseBills) {
  const d = ensureDirector(state);
  const owed = billsOwed(state, baseBills);
  const hadAhLong = !!d.ahLong;

  if (state.cash >= owed.total) {
    state.cash -= owed.total;
    d.arrears = 0;
    d.ahLong = null;
    d.cleanCycles++;
    if (d.cleanCycles >= 2 && d.ladder > 0 && d.ladder < 3) {
      d.ladder--;
      d.cleanCycles = 0;
    }
    return { paid: owed.total, unpaid: 0, stage: d.ladder, ended: false, clean: true, owed };
  }

  const paid = Math.max(0, state.cash);
  const unpaid = owed.total - paid;
  state.cash = 0;
  d.cleanCycles = 0;
  d.missedBills++;

  // Missing the Ah Long repayment ends the run immediately.
  if (hadAhLong) {
    d.ladder = 3;
    d.ended = "balik_kampung";
    d.arrears = unpaid;
    return { paid, unpaid, stage: 3, ended: true, clean: false, owed };
  }

  d.arrears = unpaid + (d.ladder === 0 ? ECON.lateFee : 0);
  d.ladder = Math.min(3, d.ladder + 1);
  if (d.ladder >= 3) d.ended = "balik_kampung";
  return { paid, unpaid, stage: d.ladder, ended: d.ladder >= 3, clean: false, owed };
}

export function takeAhLong(state) {
  const d = ensureDirector(state);
  d.ahLong = { owed: ECON.ahLong.repay, dueTotalDay: state.totalDays + 15 };
  state.cash += ECON.ahLong.principal;
  d.ladder = 2; // stays on the ladder
}

/* ------------------------------------------------------------------ *
 * DAILY INTENTS (phone asks with deadlines)
 * ------------------------------------------------------------------ */
const INTENT_POOL = [
  {
    id: "peishan_lepak",
    action: "mamak_hangout",
    location: "mamak",
    locationLabel: "Restoran Mamak",
    confidantId: "peishan",
    from: "Pei Shan",
    role: "Senior Colleague",
    avatar: "🐈",
    days: 2,
    ask: "Roti canai at Abang Rigin's tonight? Don't stay glued to your desk lah.",
    short: "Lepak with Pei Shan at the mamak",
    reward: { bonds: 4, happiness: 3 },
    penalty: { bonds: -3 },
    done: "Pei Shan: That was good. Same time next week?",
    miss: "Pei Shan: No worries, I ate with Teh O the cat instead. Next time, ya?"
  },
  {
    id: "ibuleha_call",
    action: "call",
    location: "home",
    locationLabel: "Your Crib (6 PM+)",
    confidantId: "ibuleha",
    from: "Ibu Leha",
    role: "Family Anchor",
    avatar: "❤️",
    days: 3,
    ask: "Call Ibu when you're free. Nothing urgent, just want to hear your voice.",
    short: "Call Ibu Leha back",
    reward: { bonds: 5, stress: -4 },
    penalty: { bonds: -4, happiness: -2 },
    done: "Ibu Leha: Thank you for calling. Ibu sleeps better now.",
    miss: "Ibu Leha: It's okay, you must be busy. Eat properly, okay?"
  },
  {
    id: "client_rush",
    action: "side",
    location: "home",
    locationLabel: "Your Crib",
    confidantId: "rigin",
    from: "Abang Rigin's Regular",
    role: "Freelance Lead",
    avatar: "💼",
    days: 2,
    ask: "Abang Rigin gave me your number! Small project this week. Can you turn it around in two days?",
    short: "Finish a freelance gig",
    reward: { cash: 120 },
    penalty: { stress: 3 },
    done: "Client: Solid work! Sent a little extra for the fast turnaround.",
    miss: "Client: Never mind, I found someone else this time.",
    cond: st => Math.round(st.stats.stress) < 80
  },
  {
    id: "boss_shift",
    action: "shift",
    location: "office",
    locationLabel: "Workplace (7 to 10 AM)",
    confidantId: "peishan",
    from: "Pei Shan",
    role: "Senior Colleague",
    avatar: "💼",
    days: 2,
    ask: "Big review this week. Show up early for your shift so management sees you carry the room.",
    short: "Show up for a work shift",
    reward: { career: 4, skill: 1 },
    penalty: { stress: 2 },
    done: "Pei Shan: Clean work today. Encik Razak definitely noticed.",
    miss: "Pei Shan: Rough timing missing that one. Catch the next review.",
    cond: st => !isWeekendDay(st) && !st.wentFreelance && (st.monthlySalary || 0) > 0
  },
  {
    id: "recruiter_kopi",
    action: "network",
    location: "mamak",
    locationLabel: "Restoran Mamak",
    confidantId: "thiru",
    from: "Thiru",
    role: "Risk Planner",
    avatar: "🛡️",
    days: 4,
    ask: "A friend from an agency is grabbing kopi at the mamak this week. Drop by and network!",
    short: "Kopi with the recruiter",
    reward: { career: 5, skill: 1 },
    penalty: {},
    done: "Thiru: Good chat! Building income and protection go hand in hand.",
    miss: "Thiru: Maybe next round then."
  },
  {
    id: "gym_buddy",
    action: "workout",
    location: "gym",
    locationLabel: "UltraSoldier Gym",
    confidantId: "thiru",
    from: "Thiru",
    role: "Risk Planner",
    avatar: "🛡️",
    days: 3,
    ask: "Hit the gym once this week! Keeping Health up is still the cheapest medical card in KL.",
    short: "Do a strength session at the gym",
    reward: { health: 3, bonds: 2 },
    penalty: {},
    done: "Thiru: Nice one. Your future self and your Risk Meter both thank you.",
    miss: "Thiru: Skipped again ah? Don't wait till your back locks up.",
    cond: st => Math.round(st.stats.health) > 25
  },
  {
    id: "rigin_leads",
    action: "mamak_leads",
    location: "mamak",
    locationLabel: "Restoran Mamak",
    confidantId: "rigin",
    from: "Abang Rigin",
    role: "24h Mamak Co-Owner",
    avatar: "🍜",
    days: 3,
    ask: "Eh dik, my nephew's studio is looking for someone sharp. Drop by one night and I'll introduce you.",
    short: "Chat with Abang Rigin's regulars",
    reward: { happiness: 2, career: 2 },
    penalty: {},
    done: "Abang Rigin: See? I told you he'd like your work.",
    miss: "Abang Rigin: He found someone already. Next time, come earlier lah."
  },
  {
    id: "tessa_date",
    action: "date",
    location: "mamak",
    locationLabel: "Restoran Mamak",
    confidantId: "tessa",
    from: "Tessa",
    role: "Drafter & Ceramicist",
    avatar: "🏺",
    days: 3,
    ask: "Free for coffee or pasar malam this week? I want to show you my new mug glazes.",
    short: "Meet Tessa for a date",
    reward: { happiness: 5, bonds: 4 },
    penalty: { happiness: -2 },
    done: "Tessa: Today was lovely. Thanks for actually showing up on time.",
    miss: "Tessa: Oh. Okay. Maybe another week then.",
    cond: st => st.stats.bonds >= 35
  }
];

function isWeekendDay(st) {
  const idx = (Math.max(1, st.totalDays) - 1) % 7;
  return idx === 5 || idx === 6;
}

function actionCooldownLeft(st, actionId) {
  const rule = ACTION_RULES[actionId];
  const h = st.actionUsage?.[actionId];
  if (!rule || !h) return 0;
  const cd = actionId === "network" ? ((st.skillRanks?.communication || 0) >= 2 ? 4 : 7) : rule.cooldown || 0;
  if (!cd) return 0;
  return Math.max(0, cd - (st.totalDays - h.lastDay));
}

function isIntentFeasible(st, t) {
  if (t.cond && !t.cond(st)) return false;
  // Never roll a task whose action is on cooldown longer than (deadline - 1) days!
  if (actionCooldownLeft(st, t.action) > Math.max(0, t.days - 1)) return false;
  return true;
}

export function activeIntents(state) {
  const d = ensureDirector(state);
  return d.intents.filter(x => !x.resolved);
}

/** Roll the morning asks. Keeps at most 3 active. Returns newly added intents. */
export function rollDailyIntents(state, hooks) {
  const d = ensureDirector(state);
  if (d.lastIntentRollDay === state.totalDays) return [];
  d.lastIntentRollDay = state.totalDays;
  d.intents = d.intents.filter(x => !x.resolved || state.totalDays - x.resolvedDay <= 1);

  const live = activeIntents(state);
  const slots = 3 - live.length;
  if (slots <= 0) return [];
  const want = Math.min(slots, state.totalDays <= 2 ? 1 : rint(1, 2));
  const added = [];
  const taken = new Set(live.map(x => x.templateId));
  for (let i = 0; i < want; i++) {
    const options = INTENT_POOL.filter(t => !taken.has(t.id) && isIntentFeasible(state, t));
    if (!options.length) break;
    const t = pick(options);
    taken.add(t.id);
    const it = {
      uid: `i${state.totalDays}_${t.id}`,
      templateId: t.id,
      action: t.action,
      location: t.location || null,
      locationLabel: t.locationLabel || "",
      short: t.short,
      from: t.from,
      deadline: state.totalDays + t.days,
      resolved: null
    };
    d.intents.push(it);
    added.push(it);
    hooks.pushMessage(t.from, t.role, t.avatar, `${t.ask} (by Day ${it.deadline})`);
  }
  return added;
}

const template = id => INTENT_POOL.find(t => t.id === id);

/** Player did an action. Completes matching asks. Returns completed list. */
export function completeIntentsFor(state, actionId, hooks) {
  const d = ensureDirector(state);
  const done = [];
  for (const it of d.intents) {
    if (it.resolved || it.action !== actionId) continue;
    const t = template(it.templateId);
    if (!t) continue;
    it.resolved = "done";
    it.resolvedDay = state.totalDays;
    d.intentStats.done++;
    applyEffects(t.reward, hooks);
    if (t.confidantId && hooks.addConfidantXP) hooks.addConfidantXP(t.confidantId, 12);
    if (t.confidantId === "rigin" && confidantRank(state, "rigin") >= 5) {
      hooks.gainCash(200, "Abang Rigin VIP referral");
    }
    hooks.pushMessage(t.from, t.role, t.avatar, t.done);
    done.push({ it, t });
  }
  return done;
}

/** Called at the start of each new day. Missed asks have consequences. */
export function expireIntents(state, hooks) {
  const d = ensureDirector(state);
  const missed = [];
  for (const it of d.intents) {
    if (it.resolved || it.deadline >= state.totalDays) continue;
    const t = template(it.templateId);
    it.resolved = "missed";
    it.resolvedDay = state.totalDays;
    d.intentStats.missed++;
    if (t) {
      applyEffects(t.penalty, hooks);
      hooks.pushMessage(t.from, t.role, t.avatar, t.miss);
      missed.push({ it, t });
    }
  }
  return missed;
}

function applyEffects(fx, hooks) {
  if (!fx) return;
  const stats = {};
  for (const [k, v] of Object.entries(fx)) {
    if (k === "cash") hooks.gainCash(v, "Client bonus");
    else if (k === "career") hooks.addCareer(v);
    else stats[k] = v;
  }
  if (Object.keys(stats).length) hooks.adjust(stats);
}

export function intentForHud(it, state) {
  const left = it.deadline - state.totalDays;
  const tpl = template(it.templateId);
  return {
    uid: it.uid,
    action: it.action,
    location: it.location || tpl?.location || null,
    locationLabel: it.locationLabel || tpl?.locationLabel || "",
    text: it.short,
    from: it.from,
    left,
    label: left <= 0 ? "today" : left === 1 ? "tomorrow" : `${left}d`,
    urgent: left <= 0
  };
}
