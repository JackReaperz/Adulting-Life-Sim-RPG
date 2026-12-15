import {
  ACTION_RULES,
  CHARACTERS,
  LEGACY_SAVE_PREFIX,
  MAX_CAREER_LEVEL,
  MODES,
  SAVE_PREFIX,
  SKILL_TRACKS,
  UPGRADES,
  WEATHER_POOL,
  WEEKDAYS
} from "./config.js";
import { getMonthlyContribution, TAKAFUL_PLANS } from "./takaful.js";
import { ECON, ensureDirector, freshDirector } from "./director.js";
import { confidantRank, ensureConfidants, freshConfidants } from "./confidants.js";

export const clamp = (n, min = 0, max = 100) => Math.max(min, Math.min(max, n));
export const random = (min, max) => Math.random() * (max - min) + min;
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const fmt = n =>
  new Intl.NumberFormat("en-MY", {
    style: "currency",
    currency: "MYR",
    maximumFractionDigits: 0
  })
    .format(Math.round(n))
    .replace("MYR", "RM");

export const esc = s =>
  String(s).replace(/[&<>'"]/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;"
  }[c]));

export function hour(state) {
  return state.minutes / 60;
}
export function period(state) {
  const h = hour(state);
  return h >= 5 && h < 11 ? "morning" : h >= 11 && h < 17 ? "afternoon" : h >= 17 && h < 20 ? "evening" : "night";
}
export function clockText(state) {
  let h = Math.floor(hour(state)) % 24;
  const m = Math.round(state.minutes % 60);
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${suffix}`;
}
export function hourLabel(h) {
  const n = h % 24;
  const s = n >= 12 ? "PM" : "AM";
  const v = n % 12 || 12;
  return `${v} ${s}`;
}
export function formatDuration(hours) {
  const minutes = Math.round(hours * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return minutes >= 1440 && minutes % 1440 === 0
    ? `${minutes / 1440} day${minutes === 1440 ? "" : "s"}`
    : h
    ? `${h} hr${h === 1 ? "" : "s"}${m ? ` ${m} min` : ""}`
    : `${m} min`;
}

export function weekdayIndex(state) {
  return (Math.max(1, state.totalDays) - 1) % 7;
}
export function weekdayName(state) {
  return WEEKDAYS[weekdayIndex(state)];
}
export function isWeekend(state) {
  const idx = weekdayIndex(state);
  return idx === 5 || idx === 6;
}
export function monthNumber(state) {
  return Math.floor((Math.max(1, state.day) - 1) / 30) + 1;
}
export function daysUntilSettlement(state) {
  const rem = state.totalDays % 15;
  return rem === 0 ? 15 : 15 - rem;
}
export function getWeather(state) {
  return WEATHER_POOL.find(w => w.id === state.weather) || WEATHER_POOL[0];
}
export function getCharacter(state) {
  return CHARACTERS.find(c => c.id === state.characterId) || CHARACTERS[0];
}
export function getMode(state) {
  return MODES.find(m => m.id === state.modeId) || MODES[1];
}
export function netWorth(state) {
  return state.cash + state.savings + state.investments - state.debt;
}
export function slotKey(slot) {
  return SAVE_PREFIX + slot;
}
export function legacySlotKey(slot) {
  return LEGACY_SAVE_PREFIX + slot;
}

function mapLegacyModeId(modeId) {
  if (modeId === "relaxed" || modeId === "standard" || modeId === "challenging") return modeId;
  if (modeId === "easy") return "relaxed";
  if (modeId === "hard" || modeId === "realistic") return "challenging";
  return "standard";
}

export function migrateV03State(raw, slot) {
  const charId = CHARACTERS.some(c => c.id === raw.characterId) ? raw.characterId : "aina";
  const mappedMode = mapLegacyModeId(raw.modeId);
  const base = createNewState(charId, mappedMode, raw.name, slot, raw.startingTrait || "none");
  const c = CHARACTERS.find(x => x.id === charId) || CHARACTERS[0];

  const merged = {
    ...base,
    ...raw,
    version: 12,
    slot,
    modeId: mappedMode,
    migratedFromV03: true,
    stats: { ...base.stats, ...(raw.stats || {}) },
    upgrades: { ...base.upgrades, ...(raw.upgrades || {}) },
    skillRanks: { ...base.skillRanks, ...(raw.skillRanks || {}) },
    skillSessions: { ...base.skillSessions, ...(raw.skillSessions || {}) },
    totals: { ...base.totals, ...(raw.totals || {}) }
  };

  // Preserve V0.3 cover while keeping Life/TPD safely off
  merged.cover = {
    medical: raw.cover?.medical === "active" || raw.cover?.medical === "pending" ? raw.cover.medical : "off",
    ci: raw.cover?.ci === "active" || raw.cover?.ci === "pending" ? raw.cover.ci : "off",
    income: raw.cover?.income === "active" || raw.cover?.income === "pending" ? raw.cover.income : "off"
  };
  merged.coverActivate = {
    medical: raw.coverActivate?.medical ?? null,
    ci: raw.coverActivate?.ci ?? null,
    income: raw.coverActivate?.income ?? null
  };
  merged.coverBoughtDay = {
    medical: merged.cover.medical !== "off" ? raw.coverBoughtDay?.medical || 1 : null,
    ci: merged.cover.ci !== "off" ? raw.coverBoughtDay?.ci || 1 : null,
    income: merged.cover.income !== "off" ? raw.coverBoughtDay?.income || 1 : null
  };

  if (!Number.isFinite(merged.monthlySalary) && c.salaried) {
    merged.monthlySalary = Number.isFinite(raw.dailyPay) ? Math.round(raw.dailyPay * 22) : c.monthlyNet;
  }
  if (!Number.isFinite(merged.projectPay) || merged.projectPay < 100) {
    merged.projectPay = c.projectBasePay || (Number.isFinite(raw.dailyPay) ? Math.max(195, Math.round(raw.dailyPay)) : 250);
  }
  normaliseState(merged);
  return merged;
}

export function getSlot(slot) {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.version === 12) return s;
    }
    const legacyRaw = localStorage.getItem(legacySlotKey(slot));
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy && typeof legacy === "object" && (legacy.version === 3 || Number.isFinite(legacy.day))) {
        return migrateV03State(legacy, slot);
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function skillRank(state, trackId) {
  return state.skillRanks?.[trackId] || 0;
}
export function skillSessionCount(state, trackId) {
  return state.skillSessions?.[trackId] || 0;
}
export function maxSkillRank(state) {
  return Math.max(0, ...Object.values(state.skillRanks || {}));
}
export function totalSkillRanks(state) {
  return Object.values(state.skillRanks || {}).reduce((sum, v) => sum + (Number(v) || 0), 0);
}
export function hasUpgrade(state, upgradeId) {
  return !!state.upgrades?.[upgradeId];
}
export function currentRideBadge(state) {
  if (hasUpgrade(state, "myvi")) return { icon: "🚗", label: "Perodua Myvi" };
  if (hasUpgrade(state, "motorbike")) return { icon: "🛵", label: "Kapcai Motorbike" };
  return { icon: "🚆", label: "LRT & Walk" };
}

export function currentMonthlyRent(state) {
  let base = hasUpgrade(state, "studio") ? ECON.studioRent : ECON.roomRent;
  if (hasUpgrade(state, "studio") && confidantRank(state, "tessa") >= 5) base -= 300;
  return base + (state.rentExtra || 0);
}

/**
 * Exact upcoming 15-day Settlement Bill Breakdown (Rent/2 + Takaful/2 + Myvi/2 + Mak Allowance).
 */
export function settlementBillBreakdown(state) {
  const halfRent = Math.round(currentMonthlyRent(state) / 2);
  const halfTakaful = Math.round(getMonthlyContribution(state) / 2);
  const halfCarLoan = hasUpgrade(state, "myvi") ? 290 : 0;
  const halfMak = state.makAllowanceOn ? 125 : 0;
  const halfDebtMin = state.debt > 0 ? Math.min(state.debt, Math.max(50, Math.round(state.debt * 0.025))) : 0;
  const mamakTab = Math.max(0, Math.round(state.mamakTab || 0));
  const bridgeLoan = Math.max(0, Math.round(state.bridgeLoan || 0));
  const baseTotal = halfRent + halfTakaful + halfCarLoan + halfMak + halfDebtMin + mamakTab + bridgeLoan;
  const arrears = state.director?.arrears || 0;
  const ahLongDue = state.director?.ahLong?.owed || 0;
  const total = baseTotal + arrears + ahLongDue;
  return { halfRent, halfTakaful, halfCarLoan, halfMak, halfDebtMin, mamakTab, bridgeLoan, arrears, ahLongDue, baseTotal, total };
}

export function unreadMessageCount(state) {
  return (state.messages || []).filter(m => m.unread).length;
}

export function computeDSRPercent(state) {
  const c = getCharacter(state);
  const monthlyIncome = c.salaried ? state.monthlySalary : Math.max(2400, state.projectPay * 12);
  const monthlyCar = hasUpgrade(state, "myvi") ? 580 : 0;
  const monthlyDebtService = state.debt > 0 ? Math.min(state.debt, Math.round(state.debt * 0.04 + 120)) : 0;
  const monthlyCommit = monthlyCar + monthlyDebtService;
  return Math.round((monthlyCommit / Math.max(1, monthlyIncome)) * 100);
}

export function isFullTimeFreelancer(state) {
  const c = getCharacter(state);
  return !c.salaried || !!state.wentFreelance;
}

export function dailyActionLimit(state, actionId) {
  if (actionId === "side" && isFullTimeFreelancer(state)) return null;
  return ACTION_RULES[actionId]?.daily ?? null;
}

export function dateCooldownDays(state) {
  if (confidantRank(state, "tessa") >= 5) return 0;
  if (state.relationship === "Dating") return 1;
  return ACTION_RULES.date?.cooldown ?? 2;
}

export function canPromoteFurther(state) {
  return (state.careerLevel || 1) < MAX_CAREER_LEVEL;
}

export function getJobTitleForLevel(state, level = state.careerLevel) {
  const c = getCharacter(state);
  const ladder = c.careerLadder || [c.job, c.nextJob, c.leadJob, `Head ${c.leadJob}`];
  const idx = clamp(Math.floor(level || 1) - 1, 0, Math.min(MAX_CAREER_LEVEL, ladder.length) - 1);
  const baseTitle = ladder[idx] || c.job;
  if (state.wentFreelance && c.salaried && !/independent|freelance|studio|agency/i.test(baseTitle)) {
    return `Independent ${baseTitle}`;
  }
  return baseTitle;
}

export function isOnMedicalLeave(state, day = state.totalDays) {
  return Boolean(state?.onMedicalLeaveUntilDay && day <= state.onMedicalLeaveUntilDay);
}

export function setMedicalLeave(state, days) {
  if (!state || !days || days <= 0) return;
  const duration = Math.max(1, Math.round(days));
  state.onMedicalLeaveUntilDay = Math.max(state.onMedicalLeaveUntilDay || 0, state.totalDays + duration);
  const d = ensureDirector(state);
  for (const it of d.intents) {
    if (!it.resolved) it.deadline += duration;
  }
}

export function markShiftCompleted(state, isCover = false) {
  if (!state) return;
  if (isCover) state.lastShiftCoverDay = state.totalDays;
  else state.lastShiftDay = state.totalDays;
  const d = ensureDirector(state);
  if (d.consecutiveMissedWork > 0) d.consecutiveMissedWork = Math.max(0, d.consecutiveMissedWork - 1);
}

export function canDoWeekdayShift(state) {
  const salaried = !isFullTimeFreelancer(state);
  const wknd = isWeekend(state);
  const h = hour(state);
  if (salaried) {
    if (wknd) return { ok: false, reason: "Weekend! Office shifts run Mon to Fri" };
    if (state.lastShiftDay === state.totalDays || state.lastShiftCoverDay === state.totalDays) {
      return { ok: false, reason: "Today's shift is already logged" };
    }
    if (h >= 18) return { ok: false, reason: "Office is closed for shifts after 6 PM" };
    if (h < 7 || h > 10) return { ok: false, reason: "Shifts start between 7 AM and 10 AM" };
    return { ok: true, reason: null };
  }
  if (h < 7 || h > 14) return { ok: false, reason: "Start client projects 7 AM to 2 PM" };
  return { ok: true, reason: null };
}

export function canDoOvertime(state) {
  const salaried = !isFullTimeFreelancer(state);
  const wknd = isWeekend(state);
  const h = hour(state);
  const usedToday = state.actionUsage?.overtime?.lastDay === state.totalDays;
  if (usedToday) return { ok: false, reason: "Overtime already logged today" };
  if (salaried) {
    if (wknd) return { ok: false, reason: "No office overtime on weekends" };
    if (state.lastShiftDay !== state.totalDays) {
      return { ok: false, reason: "Complete today's Weekday Shift first before logging Overtime" };
    }
    if (h < 15) return { ok: false, reason: "Overtime starts right after your shift (3 PM onwards)" };
    if (h >= 22) return { ok: false, reason: "Too late to start a 5-hour overtime block" };
    return { ok: true, reason: null };
  }
  if (h < 18) return { ok: false, reason: "Rush night edits start from 6 PM" };
  return { ok: true, reason: null };
}

export function applyDebugStatePatch(state, patch = {}) {
  if (!state || !patch || typeof patch !== "object") return state;
  const numFields = ["cash", "savings", "investments", "debt", "epfAkaun3", "day", "totalDays", "careerXP", "careerLevel", "monthlySalary", "projectPay"];
  for (const k of numFields) {
    if (patch[k] !== undefined && Number.isFinite(Number(patch[k]))) {
      state[k] = Number(patch[k]);
    }
  }
  if (patch.stats && typeof patch.stats === "object") {
    for (const [sk, sv] of Object.entries(patch.stats)) {
      if (sk in state.stats && Number.isFinite(Number(sv))) {
        state.stats[sk] = Number(sv);
      }
    }
  }
  if (typeof patch.weather === "string" && WEATHER_POOL.some(w => w.id === patch.weather)) {
    state.weather = patch.weather;
  }
  if (patch.activateAllTakaful) {
    for (const id of Object.keys(TAKAFUL_PLANS)) {
      state.cover[id] = "active";
      state.coverActivate[id] = state.totalDays;
      if (!state.coverBoughtDay[id]) state.coverBoughtDay[id] = state.totalDays;
    }
  }
  normaliseState(state);
  return state;
}

export function createNewState(characterId, modeId, name, slot, startingTrait = "none") {
  const c = CHARACTERS.find(x => x.id === characterId) || CHARACTERS[0];
  const conf = freshConfidants();
  if (startingTrait === "mamak_diplomat") {
    conf.rigin.rank = 1;
    conf.rigin.xp = 20;
  }
  const initStats = { ...c.stats };
  let initCash = c.cash;
  let initSavings = c.savings;
  let initInspired = 0;
  if (startingTrait === "kampung_grit") {
    initStats.health = clamp(initStats.health + 12, 0, 100);
    initCash += 150;
  } else if (startingTrait === "mamak_diplomat") {
    initStats.bonds = clamp(initStats.bonds + 10, 0, 100);
    initInspired = 1;
  } else if (startingTrait === "risk_aware") {
    initSavings += 250;
  } else if (startingTrait === "second_chance") {
    initSavings += 600;
    initStats.skill = clamp(initStats.skill + 5, 0, 100);
  }
  const initUpgrades = { mattress: false, desk: false, laptop: false, motorbike: c.id === "badrul", myvi: false, studio: false };
  return {
    version: 12,
    slot,
    startingTrait,
    director: freshDirector(c.id),
    confidants: conf,
    mamakTab: 0,
    bridgeLoan: 0,
    name: name || c.name,
    characterId: c.id,
    modeId,
    year: 1,
    age: c.age,
    day: 1,
    totalDays: 1,
    minutes: 420,
    at: "home",
    weather: "sunny",
    cash: initCash,
    savings: initSavings,
    investments: 0,
    debt: c.debt,
    epfAkaun3: c.salaried ? 340 : 150,
    epfWithdrawnTotal: 0,
    makAllowanceOn: !!c.defaultMakAllowance,
    monthlySalary: c.monthlyNet || 0,
    projectPay: Math.max(c.projectBasePay || 0, c.salaried ? 0 : 195),
    accruedOT: 0,
    salaryDock: 0,
    cycleFreelanceEarned: 0,
    shiftsThisCycle: 0,
    lastShiftDay: 0,
    lastShiftCoverDay: 0,
    lastExerciseDay: 1,
    lastDebtPaymentDay: 1,
    onMedicalLeaveUntilDay: 0,
    wentFreelance: false,
    laptopBroken: false,
    laptopWear: 0,
    dausFirstClaimWaiverUsed: false,
    inspiredCharges: initInspired,
    job: c.job,
    stats: initStats,
    maxEnergy: 100,
    careerXP: 0,
    careerLevel: 1,
    skillRanks: { data: 0, creative: 0, communication: 0, finance: 0 },
    skillSessions: { data: 0, creative: 0, communication: 0, finance: 0 },
    upgrades: initUpgrades,
    relationship: "Single",
    dateCount: 0,
    relationshipStartedDay: null,
    partnerEstablished: false,
    actionUsage: {},
    activityReceipt: null,
    pendingSettlement: null,
    preExisting: false,
    waiverActive: false,
    rentExtra: 0,
    dailyCostExtra: 0,
    caffeineToday: 0,
    pendingCaffeinePenalty: 0,
    lastJobSearchDay: -999,
    lastBurnoutDay: 0,
    lastEventDay: 0,
    eventHistory: {},
    pendingOutcome: null,
    goalCompleted: false,
    endlessMode: false,
    cover: { medical: "off", ci: "off", income: "off" },
    coverTier: { medical: "comprehensive", ci: "standard", income: "standard" },
    coverActivate: { medical: null, ci: null, income: null },
    coverBoughtDay: { medical: null, ci: null, income: null },
    coverCooldown: { medical: null, ci: null, income: null },
    takafulCycleContrib: 0,
    takafulClaimThisCycle: false,
    storyChoices: {},
    storySeen: {},
    messages: [
      {
        id: "welcome_peishan",
        sender: "Pei Shan",
        role: "Senior Colleague",
        avatar: "🐈",
        type: "chat",
        text: `Morning ${name || c.name}! Monday again. If you survive this week, roti canai at Abang Rigin's on Friday night?`,
        day: 1,
        time: "Mon 7:15 AM",
        unread: true
      }
    ],
    reportedAt: 0,
    ledger: [],
    actionCounts: {},
    totals: {
      earned: 0,
      spent: 0,
      saved: 0,
      invested: 0,
      investmentGains: 0,
      debtPaid: 0,
      premiums: 0,
      claims: 0,
      surplusReceived: 0,
      allowanceReceived: 0,
      bnmWaiverSaved: 0,
      uninsuredMedicalPaid: 0,
      actions: 0,
      events: 0
    },
    createdWorth: initCash + initSavings - c.debt,
    lastNarrator: "Monday morning in KL. Your phone buzzes with a message from Pei Shan.",
    updatedAt: Date.now()
  };
}

export function relationshipStage(state) {
  return state.partnerEstablished ||
    (state.dateCount >= 5 &&
      state.relationshipStartedDay !== null &&
      state.totalDays - state.relationshipStartedDay >= 10)
    ? "Dating"
    : state.dateCount >= 1
    ? "Seeing Someone"
    : "Single";
}

export function normaliseState(state) {
  ensureDirector(state);
  ensureConfidants(state);
  if (!state.startingTrait) state.startingTrait = "none";
  if (!Number.isFinite(state.mamakTab)) state.mamakTab = 0;
  if (!Number.isFinite(state.bridgeLoan)) state.bridgeLoan = 0;
  if (!state.actionCounts) state.actionCounts = {};
  if (!state.storySeen) state.storySeen = {};
  if (!state.storyChoices) state.storyChoices = {};
  if (!state.eventHistory) state.eventHistory = {};
  if (!Array.isArray(state.messages)) state.messages = [];
  for (const m of state.messages) {
    if (m && !m.type) m.type = "chat";
  }
  if (!state.weather) state.weather = "sunny";
  if (!Number.isFinite(state.epfAkaun3)) state.epfAkaun3 = 200;
  if (!Number.isFinite(state.epfWithdrawnTotal)) state.epfWithdrawnTotal = 0;
  if (!Number.isFinite(state.inspiredCharges)) state.inspiredCharges = 0;
  if (!Number.isFinite(state.cycleFreelanceEarned)) state.cycleFreelanceEarned = 0;
  if (!Number.isFinite(state.salaryDock)) state.salaryDock = 0;
  if (!Number.isFinite(state.lastShiftDay)) state.lastShiftDay = 0;
  if (!Number.isFinite(state.lastShiftCoverDay)) state.lastShiftCoverDay = 0;
  if (!Number.isFinite(state.lastExerciseDay)) state.lastExerciseDay = 1;
  if (!Number.isFinite(state.lastDebtPaymentDay)) state.lastDebtPaymentDay = 1;
  if (!Number.isFinite(state.onMedicalLeaveUntilDay)) state.onMedicalLeaveUntilDay = 0;
  if (!Number.isFinite(state.laptopWear)) state.laptopWear = 0;
  state.wentFreelance = !!state.wentFreelance;
  state.laptopBroken = !!state.laptopBroken;
  state.dausFirstClaimWaiverUsed = !!state.dausFirstClaimWaiverUsed;
  state.careerLevel = clamp(Math.floor(state.careerLevel || 1), 1, MAX_CAREER_LEVEL);
  if (state.wentFreelance && (!Number.isFinite(state.projectPay) || state.projectPay < 250)) {
    state.projectPay = 250;
  }

  if (!state.skillRanks) state.skillRanks = { data: 0, creative: 0, communication: 0, finance: 0 };
  if (!state.skillSessions) state.skillSessions = { data: 0, creative: 0, communication: 0, finance: 0 };
  for (const t of SKILL_TRACKS) {
    state.skillRanks[t.id] = clamp(Math.floor(state.skillRanks[t.id] || 0), 0, 3);
    state.skillSessions[t.id] = Math.max(0, Math.floor(state.skillSessions[t.id] || 0));
  }
  if (!state.upgrades) state.upgrades = {};
  for (const u of UPGRADES) state.upgrades[u.id] = !!state.upgrades[u.id];

  if (!state.cover) state.cover = { medical: "off", ci: "off", income: "off" };
  if (!state.coverTier) state.coverTier = { medical: "comprehensive", ci: "standard", income: "standard" };
  if (!state.coverActivate) state.coverActivate = { medical: null, ci: null, income: null };
  if (!state.coverBoughtDay) state.coverBoughtDay = { medical: null, ci: null, income: null };
  if (!state.coverCooldown) state.coverCooldown = { medical: null, ci: null, income: null };
  for (const id of Object.keys(TAKAFUL_PLANS)) {
    if (!state.cover[id]) state.cover[id] = "off";
    if (!state.coverTier[id]) state.coverTier[id] = Object.keys(TAKAFUL_PLANS[id].tiers)[0];
    if (state.coverActivate[id] === undefined) state.coverActivate[id] = null;
    if (state.coverBoughtDay[id] === undefined) state.coverBoughtDay[id] = state.cover[id] !== "off" ? 1 : null;
    if (state.coverCooldown[id] === undefined) state.coverCooldown[id] = null;
  }

  if (!state.totals) state.totals = {};
  for (const k of [
    "earned",
    "spent",
    "saved",
    "invested",
    "investmentGains",
    "debtPaid",
    "premiums",
    "claims",
    "surplusReceived",
    "allowanceReceived",
    "bnmWaiverSaved",
    "uninsuredMedicalPaid",
    "actions",
    "events"
  ]) {
    if (!Number.isFinite(state.totals[k])) state.totals[k] = 0;
  }

  if (!state.actionUsage || typeof state.actionUsage !== "object") state.actionUsage = {};
  for (const key of Object.keys(ACTION_RULES)) {
    const u = state.actionUsage[key];
    if (u && (!Number.isInteger(u.lastDay) || !Number.isInteger(u.count))) delete state.actionUsage[key];
  }

  state.relationship = relationshipStage(state);
  if (state.relationship === "Dating") state.partnerEstablished = true;
  if (state.pendingCaffeinePenalty > 0) state.pendingCaffeinePenalty = 20;

  for (const k of Object.keys(state.stats)) {
    state.stats[k] = clamp(state.stats[k], 0, k === "energy" ? state.maxEnergy : 100);
  }
  state.cash = Math.max(0, state.cash);
  state.savings = Math.max(0, state.savings);
  state.investments = Math.max(0, state.investments);
  state.debt = Math.max(0, state.debt);
  state.accruedOT = Math.max(0, state.accruedOT || 0);
  state.salaryDock = Math.max(0, state.salaryDock || 0);
}

export const normalise = normaliseState;
