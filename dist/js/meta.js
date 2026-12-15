// Adulting V2 Drop B: Meta Progression, 4 Starting Traits, 10 Life Lessons Cards,
// 2 Unlockable Characters (Badrul & Shafinaz), and 6 Endings + Shareable KL Life Recap.
// Zero em dashes.

import { maxConfidantRank, topConfidant } from "./confidants.js";
import { computeDSRPercent, fmt, hasUpgrade, netWorth } from "./state.js";
import { isCoverActive } from "./takaful.js";

const META_KEY = "adulting-v2-meta";

export const STARTING_TRAITS = [
  {
    id: "none",
    name: "Fresh Slate",
    icon: "🌱",
    desc: "Standard KL start with no extra modifiers.",
    unlockHint: "Always available",
    alwaysUnlocked: true,
    effects: {}
  },
  {
    id: "kampung_grit",
    name: "Kampung Grit",
    icon: "🌾",
    desc: "+12 starting Health, +RM150 cash, -RM5/day food cost, and 25% slower Health decay from Day 1.",
    unlockHint: "Finish any 90-day run",
    effects: { startHealth: 12, startCash: 150, dailyCostDelta: -5, healthDecayMult: 0.75 }
  },
  {
    id: "mamak_diplomat",
    name: "Mamak Diplomat",
    icon: "🍜",
    desc: "+30% Confidant XP, +10 starting Bonds, start at Rank 1 with Abang Rigin (25% off Mamak), and 1 Inspired charge on Day 1.",
    unlockHint: "Reach Rank 5 with any Confidant",
    effects: { confidantXpMult: 1.3, startBonds: 10, startRiginRank: 1, startInspired: 1 }
  },
  {
    id: "risk_aware",
    name: "Risk-Aware",
    icon: "🛡️",
    desc: "Takaful activates in 3 days (not 7), 15% contribution discount, +RM250 starting savings, and -8% Life Risk from Day 1.",
    unlockHint: "Survive a medical crisis with Takaful cover",
    effects: { waitingDays: 3, takafulDiscount: 0.15, startSavings: 250, riskDelta: -8 }
  },
  {
    id: "second_chance",
    name: "Second Chance",
    icon: "🔥",
    desc: "+RM600 starting savings, +15% freelance payout, +5 starting Skill, and your first missed-bill late fee is waived.",
    unlockHint: "Experience the Balik Kampung ending once",
    effects: { startSavings: 600, freelanceMult: 1.15, startSkill: 5, waiveFirstLateFee: true }
  }
];

export function getTraitEffects(traitId) {
  const found = STARTING_TRAITS.find(t => t.id === traitId);
  return found?.effects || {};
}

export const LIFE_LESSONS = [
  {
    id: "company_cap",
    icon: "🏢",
    title: "The Company Card Ceiling",
    summary: "Employer medical cards often cap at RM8k to RM10k, while one surgery can hit RM20,700. Plus company cover vanishes the day you quit."
  },
  {
    id: "bnm_waiver",
    icon: "⚖️",
    title: "BNM Emergency Shield",
    summary: "Under Bank Negara Malaysia rules, emergency and accident admissions waive medical deductibles straight to RM0."
  },
  {
    id: "waiting_period",
    icon: "⏳",
    title: "The Waiting Period Trap",
    summary: "You cannot buy an umbrella after the rain starts. Medical Takaful has a waiting period before claims unlock."
  },
  {
    id: "myvi_trap",
    icon: "🚗",
    title: "Present Bias: The RM0-Down Myvi",
    summary: "Zero downpayment feels free on Day 1, while a RM580/mo instalment quietly squeezes your Debt Service Ratio for years."
  },
  {
    id: "epf_akaun3",
    icon: "🏛️",
    title: "EPF Akaun 3 Trade-off",
    summary: "Akaun Fleksibel rescues tight months, though every ringgit pulled today loses decades of retirement compounding."
  },
  {
    id: "tabarru_surplus",
    icon: "🤝",
    title: "Tabarru' Surplus Sharing",
    summary: "Takaful is a shared community pool. When claims stay healthy, surplus cash is shared back with participants."
  },
  {
    id: "freelance_floor",
    icon: "💻",
    title: "The Freelancer's Floor",
    summary: "Without fixed payday or HR benefits, a liquid cash buffer and personal cover turn scary quiet weeks into calm ones."
  },
  {
    id: "income_courage",
    icon: "🚀",
    title: "Income Shield Courage",
    summary: "Protection isn't just defense. Knowing your bills stay covered lets you take bolder career leaps without panic."
  },
  {
    id: "debt_minimums",
    icon: "📉",
    title: "Debt Minimums vs. Freedom",
    summary: "Paying down loan principal early shrinks every future 15-day bill and frees up real monthly cashflow."
  },
  {
    id: "ah_long_math",
    icon: "🦈",
    title: "Ah Long Math",
    summary: "A 30% fee over 15 days is over 700% annualized. Short-term desperation turns one missed bill into a trap."
  }
];

export const ENDINGS = {
  resilient_blueprint: {
    id: "resilient_blueprint",
    badge: "BEST ENDING",
    icon: "🏆",
    title: "The Resilient KL Blueprint",
    story: "You hit your 3-month goal, kept real protection active, and built friendships that actually carry weight in this city. Kuala Lumpur didn't shrink; you grew bigger than its surprises."
  },
  independent_unshakeable: {
    id: "independent_unshakeable",
    badge: "BOLD LEAP",
    icon: "🚀",
    title: "Independent & Unshakeable",
    story: "No fixed HR payroll, no company medical card, and yet you stood firm through KL's storms. Personal cover and sharp craft turned freedom from a gamble into a real life."
  },
  shared_future: {
    id: "shared_future",
    badge: "BONDS ENDING",
    icon: "❤️",
    title: "Shared Future in KL",
    story: "The spreadsheet isn't the only thing that matters. You showed up for the people who showed up for you, and turned a noisy city into a real home."
  },
  golden_handcuffs: {
    id: "golden_handcuffs",
    badge: "BURNOUT / DSR",
    icon: "⛓️",
    title: "The Golden Handcuffs",
    story: "On paper you looked like you were winning, yet high stress or heavy instalments ate every quiet evening. Time to ask what all the hustle is actually buying."
  },
  scraping_by: {
    id: "scraping_by",
    badge: "SURVIVOR",
    icon: "🌆",
    title: "Scraping By in the Valley",
    story: "Six bill cycles survived without packing for home. Margins were thin, though you now know every trap in KL and exactly how to beat it next run."
  },
  balik_kampung: {
    id: "balik_kampung",
    badge: "SOFT FAIL",
    icon: "🧳",
    title: "Balik Kampung",
    story: "KL bills caught up faster than your buffer could hold. You took the evening bus back home with two bags and a sharper playbook for round two."
  }
};

function defaultMeta() {
  return {
    runsCompleted: 0,
    traitsUnlocked: ["none"],
    lessonsUnlocked: [],
    endingsSeen: [],
    charsUnlocked: ["aina", "hakim", "mei"]
  };
}

export function loadMeta() {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY));
    if (!raw || typeof raw !== "object") return defaultMeta();
    const d = defaultMeta();
    return {
      runsCompleted: raw.runsCompleted || 0,
      traitsUnlocked: Array.from(new Set([...d.traitsUnlocked, ...(raw.traitsUnlocked || [])])),
      lessonsUnlocked: Array.from(new Set(raw.lessonsUnlocked || [])),
      endingsSeen: Array.from(new Set(raw.endingsSeen || [])),
      charsUnlocked: Array.from(new Set([...d.charsUnlocked, ...(raw.charsUnlocked || [])]))
    };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export function unlockLesson(lessonId) {
  if (!LIFE_LESSONS.some(l => l.id === lessonId)) return false;
  const meta = loadMeta();
  if (meta.lessonsUnlocked.includes(lessonId)) return false;
  meta.lessonsUnlocked.push(lessonId);
  saveMeta(meta);
  return LIFE_LESSONS.find(l => l.id === lessonId);
}

export function unlockTrait(traitId) {
  if (!STARTING_TRAITS.some(t => t.id === traitId)) return false;
  const meta = loadMeta();
  if (meta.traitsUnlocked.includes(traitId)) return false;
  meta.traitsUnlocked.push(traitId);
  saveMeta(meta);
  return STARTING_TRAITS.find(t => t.id === traitId);
}

export function isCharUnlocked(charId) {
  const meta = loadMeta();
  return meta.charsUnlocked.includes(charId);
}

export function resolveEnding(state, isBalik, goalPct) {
  if (isBalik) return ENDINGS.balik_kampung;
  const dsr = computeDSRPercent(state);
  const covered = isCoverActive(state, "medical") || isCoverActive(state, "income");
  const topRank = maxConfidantRank(state);
  const independent = state.wentFreelance || state.characterId === "mei" || state.characterId === "badrul";

  if (goalPct >= 100 && covered && topRank >= 4 && dsr < 38) return ENDINGS.resilient_blueprint;
  if (independent && covered && state.cash + state.savings >= 2500) return ENDINGS.independent_unshakeable;
  if (topRank >= 5 && state.stats.stress < 60 && state.stats.happiness >= 60) return ENDINGS.shared_future;
  if ((hasUpgrade(state, "myvi") && dsr >= 38) || state.stats.stress >= 75) return ENDINGS.golden_handcuffs;
  if (goalPct >= 100) return ENDINGS.resilient_blueprint;
  return ENDINGS.scraping_by;
}

export function recordRunCompletion(state, ending) {
  const meta = loadMeta();
  const newlyUnlocked = [];

  if (!meta.endingsSeen.includes(ending.id)) {
    meta.endingsSeen.push(ending.id);
  }
  if (ending.id === "balik_kampung") {
    if (!meta.traitsUnlocked.includes("second_chance")) {
      meta.traitsUnlocked.push("second_chance");
      newlyUnlocked.push("Trait Unlocked: Second Chance");
    }
  } else {
    meta.runsCompleted++;
    if (!meta.traitsUnlocked.includes("kampung_grit")) {
      meta.traitsUnlocked.push("kampung_grit");
      newlyUnlocked.push("Trait Unlocked: Kampung Grit");
    }
    if (!meta.charsUnlocked.includes("badrul")) {
      meta.charsUnlocked.push("badrul", "shafinaz");
      newlyUnlocked.push("New Characters Unlocked: Badrul & Shafinaz!");
    }
  }
  if (maxConfidantRank(state) >= 5 && !meta.traitsUnlocked.includes("mamak_diplomat")) {
    meta.traitsUnlocked.push("mamak_diplomat");
    newlyUnlocked.push("Trait Unlocked: Mamak Diplomat");
  }
  if ((state.totals?.claims || 0) > 0 && !meta.traitsUnlocked.includes("risk_aware")) {
    meta.traitsUnlocked.push("risk_aware");
    newlyUnlocked.push("Trait Unlocked: Risk-Aware");
  }

  saveMeta(meta);
  return newlyUnlocked;
}

export function buildShareableRecapText(state, ending, grade) {
  const worthDelta = netWorth(state) - (state.createdWorth || 0);
  const top = topConfidant(state);
  const takafulSaved = (state.totals?.claims || 0) + (state.totals?.surplusReceived || 0) + (state.totals?.bnmWaiverSaved || 0);
  return [
    `ADULTING : LIFESIM RPG (KL EDITION)`,
    `${ending.icon} Ending: ${ending.title} (Grade ${grade})`,
    `Character: ${state.name} (${state.job}) · Day ${state.day}`,
    `Net Worth Shift: ${worthDelta >= 0 ? "+" : "-"}${fmt(Math.abs(worthDelta))}`,
    `Takaful Value Unlocked: ${fmt(takafulSaved)}`,
    `Closest Ally: ${top.def.shortName} (Rank ${top.rank}/5)`,
    `Play: https://jackreaperz.github.io/Adulting-Life-Sim-RPG/`
  ].join("\n");
}
