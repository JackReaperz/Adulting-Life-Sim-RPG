// Adulting V2 Drop A: the "Director" engine.
// Pure game logic (no DOM). Owns: Storyteller (paced crises), Stat States,
// the Soft Fail Ladder, and Daily Intents. main.js wires it to the screen.
//
// Pillar: BUILD, RISK, PROTECT.

import { isCoverActive } from "./takaful.js";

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
  return {
    freelance: (ids.has("frazzled") ? -0.12 : 0) + (ids.has("onaroll") ? 0.1 : 0) + (isCoverActive(state, "income") ? 0.06 : 0),
    promo: ids.has("onaroll") ? 0.05 : ids.has("frazzled") ? -0.05 : 0,
    shiftStress: ids.has("rundown") ? 1 : 0,
    dailyStress: ids.has("protected") ? -1 : 0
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
    { from: "Farah", role: "Work Buddy", avatar: "💬", text: "You look flushed. Two people in my block just got dengue. Check yourself if the fever sticks, okay?" },
    { from: "Mak", role: "Family", avatar: "❤️", text: "Your voice sounds weak. Drink water, rest, and see a doctor if the body aches don't go away." }
  ],
  commute_accident: [
    { from: "Mak", role: "Family", avatar: "❤️", text: "It's been raining all week. Ride slowly or take the LRT, please. Mak worries." },
    { from: "Farah", role: "Work Buddy", avatar: "💬", text: "Saw a motorcyclist slide on the slip road this morning. Scary stuff. Be careful out there." }
  ],
  appendicitis: [
    { from: "Farah", role: "Work Buddy", avatar: "💬", text: "You keep holding your side. That dull ache has been there since Monday, hasn't it?" },
    { from: "Mak", role: "Family", avatar: "❤️", text: "Don't ignore stomach pain, ya. Your uncle did and ended up in surgery." }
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
    id: "farah_lepak",
    action: "mamak_hangout",
    from: "Farah",
    role: "Work Buddy",
    avatar: "💬",
    days: 2,
    ask: "Roti canai at the mamak tonight? Don't leave me hanging lah.",
    short: "Lepak with Farah at the mamak",
    reward: { bonds: 4, happiness: 3 },
    penalty: { bonds: -3 },
    done: "Farah: That was fun. Same time next week?",
    miss: "Farah: No worries, I ate alone. Next time, ya?"
  },
  {
    id: "mak_call",
    action: "call",
    from: "Mak",
    role: "Family",
    avatar: "❤️",
    days: 3,
    ask: "Call Mak when you're free. Nothing urgent, just want to hear your voice.",
    short: "Call Mak back",
    reward: { bonds: 5, stress: -4 },
    penalty: { bonds: -4, happiness: -2 },
    done: "Mak: Thank you for calling. Mak sleeps better now.",
    miss: "Mak: It's okay, you must be busy. Eat properly, okay?"
  },
  {
    id: "client_rush",
    action: "side",
    from: "A client",
    role: "Freelance",
    avatar: "💼",
    days: 2,
    ask: "Hi, small project this week. Can you turn it around within two days?",
    short: "Finish a freelance gig",
    reward: { cash: 120 },
    penalty: { stress: 3 },
    done: "Client: Thanks, sent a little extra for the fast turnaround.",
    miss: "Client: Never mind, I found someone else this time."
  },
  {
    id: "boss_shift",
    action: "shift",
    from: "Encik Razak",
    role: "Boss",
    avatar: "💼",
    days: 2,
    ask: "Need you in early this week. Big deadline. I'll remember who showed up.",
    short: "Show up for a work shift",
    reward: { career: 4, skill: 1 },
    penalty: { stress: 2 },
    done: "Encik Razak: Noted. Good work this week.",
    miss: "Encik Razak: Hmm. We'll talk about commitment at the next review.",
    cond: st => !isWeekendDay(st)
  },
  {
    id: "recruiter_kopi",
    action: "network",
    from: "A recruiter",
    role: "Industry",
    avatar: "🤝",
    days: 4,
    ask: "Coffee this week? I have a few names you should meet.",
    short: "Kopi with the recruiter",
    reward: { career: 5, skill: 1 },
    penalty: {},
    done: "Recruiter: Good chat. I'll send you two leads soon.",
    miss: "Recruiter: Maybe next quarter then."
  },
  {
    id: "gym_buddy",
    action: "workout",
    from: "Farah",
    role: "Work Buddy",
    avatar: "💬",
    days: 3,
    ask: "Gym buddy needed! I keep skipping when I go alone. Come with me?",
    short: "Hit the gym with Farah",
    reward: { health: 3, bonds: 2 },
    penalty: {},
    done: "Farah: Okay that was brutal. Same time Thursday?",
    miss: "Farah: Skipped again. See, this is why I need you."
  },
  {
    id: "mamak_leads",
    action: "mamak_leads",
    from: "Uncle at the mamak",
    role: "Regular",
    avatar: "🍜",
    days: 3,
    ask: "Eh, my nephew's looking for someone good. Drop by one night and I'll introduce you.",
    short: "Chat with the night regulars",
    reward: { happiness: 2, career: 2 },
    penalty: {},
    done: "Uncle: See? I told you he'd like you.",
    miss: "Uncle: He found someone already. Next time, come earlier."
  },
  {
    id: "date_night",
    action: "date",
    from: "Your date",
    role: "Someone Special",
    avatar: "❤️",
    days: 3,
    ask: "Free this week? I know a quiet place near the river.",
    short: "Go on a date",
    reward: { happiness: 5, bonds: 4 },
    penalty: { happiness: -2 },
    done: "Message: Today was lovely. Thank you for coming.",
    miss: "Message: Oh. Okay. Maybe another time.",
    cond: st => st.stats.bonds >= 35
  }
];

function isWeekendDay(st) {
  const idx = (Math.max(1, st.totalDays) - 1) % 7;
  return idx === 5 || idx === 6;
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
    const options = INTENT_POOL.filter(t => !taken.has(t.id) && (!t.cond || t.cond(state)));
    if (!options.length) break;
    const t = pick(options);
    taken.add(t.id);
    const it = {
      uid: `i${state.totalDays}_${t.id}`,
      templateId: t.id,
      action: t.action,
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
  return {
    uid: it.uid,
    text: it.short,
    from: it.from,
    left,
    label: left <= 0 ? "today" : left === 1 ? "tomorrow" : `${left}d`,
    urgent: left <= 0
  };
}
