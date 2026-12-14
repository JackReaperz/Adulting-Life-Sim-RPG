// Authentic Malaysian Takaful System (V1.1)
// Incorporates Real BNM Co-Payment / Deductible Emergency Exemption,
// LIAM/MTA Hospital Benchmarks, Employer Group Card Caps,
// 7-Day Cancel Cooldown (fixes apply/cancel exploit!), and 4 Surprise Perks.

import { CHARACTERS, WEATHER_POOL } from "./config.js";
import { confidantRank } from "./confidants.js";

export const TAKAFUL_PLANS = {
  medical: {
    id: "medical",
    title: "Medical Takaful",
    icon: "🏥",
    shortLabel: "MEDICAL",
    preExistingBlocked: true,
    waitingDays: 7,
    summary: "Covers eligible private hospital bills beyond company caps, with BNM emergency protection.",
    tiers: {
      basic: {
        id: "basic",
        name: "Basic Deductible",
        premium: 60,
        deductible: 1500,
        coverageRate: 0.85,
        copayCap: 2500,
        hospitalAllowancePerDay: 0,
        tag: "RM60/MO · RM1,500 DEDUCTIBLE",
        desc: "Save ~50% monthly. Standard admissions carry a RM1,500 deductible, paired smoothly with a savings buffer."
      },
      comprehensive: {
        id: "comprehensive",
        name: "Comprehensive Panel",
        premium: 125,
        deductible: 300,
        coverageRate: 0.95,
        copayCap: 1000,
        hospitalAllowancePerDay: 150,
        tag: "RM125/MO · RM300 DEDUCTIBLE",
        desc: "Low RM300 deductible, 95% hospital cover, fast panel admission, and built-in ward support perks."
      }
    }
  },
  ci: {
    id: "ci",
    title: "Critical Illness",
    icon: "🫀",
    shortLabel: "CRIT. ILLNESS",
    preExistingBlocked: true,
    waitingDays: 7,
    summary: "RM100,000 tax-free cash payout on major diagnosis, plus protection continuity.",
    tiers: {
      standard: {
        id: "standard",
        name: "RM100k Lump Sum",
        premium: 90,
        payout: 100000,
        tag: "RM90/MO · RM100,000 PAYOUT",
        desc: "Pays RM100,000 straight to your bank if major illness strikes so recovery never becomes bankruptcy."
      }
    }
  },
  income: {
    id: "income",
    title: "Income Shield & Hibah",
    icon: "🛡️",
    shortLabel: "INCOME/HIBAH",
    preExistingBlocked: false,
    waitingDays: 7,
    summary: "Pays daily recovery income while off work and secures family Hibah peace of mind.",
    tiers: {
      standard: {
        id: "standard",
        name: "TPD & Family Shield",
        premium: 65,
        dailyBenefit: 150,
        tag: "RM65/MO · RM150/DAY + HIBAH",
        desc: "Replaces RM150/day whenever injury or illness keeps you off work, and steadies family financial shocks."
      }
    }
  }
};

export const SURPLUS_CYCLE_DAYS = 45;

export function hasWellnessRebate(state) {
  return (state.skillRanks?.finance || 0) >= 3;
}

export function tierPremiumForState(state, tier) {
  if (!tier) return 0;
  if (state.waiverActive) return 0;
  let price = tier.premium;
  if (hasWellnessRebate(state)) price *= 0.85;
  if (state.startingTrait === "risk_aware") price *= 0.9;
  return Math.round(price);
}

export function waitingDaysForState(state, planId) {
  const base = TAKAFUL_PLANS[planId]?.waitingDays || 7;
  if (confidantRank(state, "thiru") >= 2 || state.startingTrait === "risk_aware") return Math.min(base, 4);
  return base;
}

export function getActiveTier(state, planId) {
  const plan = TAKAFUL_PLANS[planId];
  if (!plan) return null;
  const tierId = state.coverTier?.[planId] || Object.keys(plan.tiers)[0];
  return plan.tiers[tierId] || Object.values(plan.tiers)[0];
}

export function isCoverActive(state, planId) {
  return state.cover?.[planId] === "active";
}

export function isCoverPending(state, planId) {
  return state.cover?.[planId] === "pending";
}

export function coverCooldownDaysLeft(state, planId) {
  const until = state.coverCooldown?.[planId];
  if (!until) return 0;
  return Math.max(0, until - state.totalDays);
}

export function getMonthlyContribution(state) {
  if (state.waiverActive) return 0;
  return Object.keys(TAKAFUL_PLANS).reduce((sum, id) => {
    if (!isCoverActive(state, id)) return sum;
    const tier = getActiveTier(state, id);
    return sum + tierPremiumForState(state, tier);
  }, 0);
}

export function getActivePlanCount(state) {
  return Object.keys(TAKAFUL_PLANS).filter(id => isCoverActive(state, id)).length;
}

export function getEmployerMedicalInfo(state) {
  if (state?.wentFreelance) {
    return {
      hasGroupCover: false,
      cap: 0,
      label: "No Employer Medical Cover (Independent)"
    };
  }
  const c = CHARACTERS.find(x => x.id === state.characterId) || CHARACTERS[0];
  return {
    hasGroupCover: (c.employerMedicalCap || 0) > 0,
    cap: c.employerMedicalCap || 0,
    label: c.employerMedicalLabel || "No Employer Medical Cover"
  };
}

export function computeRiskProfile(state) {
  const health = Math.round(state.stats.health);
  const stress = Math.round(state.stats.stress);
  const energy = Math.round(state.stats.energy);
  const weather = WEATHER_POOL.find(w => w.id === state.weather) || WEATHER_POOL[0];
  const reasons = [];
  let score = 15 + (weather.riskMod || 0);

  if (weather.id === "dengue_alert") reasons.push("Local Dengue Alert raises hospital risk");
  else if (weather.id === "monsoon" && !state.upgrades?.myvi) reasons.push("Monsoon rain makes commuting slick");

  if (health <= 35) {
    score += 34;
    reasons.push("Low Health raises hospital admission odds");
  } else if (health <= 55) {
    score += 15;
    reasons.push("Dipping Health makes illness likelier");
  } else if (health >= 80) {
    score -= 6;
  }

  if (stress >= 80) {
    score += 26;
    reasons.push("High Burnout raises accident and illness risk");
  } else if (stress >= 60) {
    score += 12;
    reasons.push("Elevated Stress makes slips likelier");
  }

  if (energy <= 20) {
    score += 14;
    reasons.push("Exhaustion raises commute accident risk");
  }

  if ((state.caffeineToday || 0) >= 3) {
    score += 9;
    reasons.push("Heavy caffeine masking fatigue");
  }

  if (state.upgrades?.motorbike && !state.upgrades?.myvi) {
    score += 10;
    reasons.push("Daily motorbike commute adds road risk");
  }

  if (state.preExisting) {
    score += 12;
    reasons.push("Prior major diagnosis needs careful rest");
  }

  if (confidantRank(state, "thiru") >= 3) {
    score -= 10;
  }

  score = Math.max(8, Math.min(95, score));

  let level = "low";
  let label = "LOW RISK";
  let multiplier = 0.85;
  if (score >= 58) {
    level = "high";
    label = "HIGH RISK";
    multiplier = 1.7;
  } else if (score >= 34) {
    level = "medium";
    label = "MODERATE";
    multiplier = 1.25;
  }

  if (!reasons.length) {
    reasons.push("Steady routine keeps everyday risk low");
  }

  return { score, level, label, multiplier, reasons };
}

/**
 * Real BNM-compliant Medical Takaful Claim Calculator!
 * - If isEmergency === true (accident or emergency surgery), BNM regulations WAIVE
 *   deductibles & co-payments to RM0!
 * - Comprehensive Medical triggers Surprise Benefit: RM150/day Hospital Cash Allowance!
 */
export function calculateMedicalClaim(state, rawBill, recoveryDays = 0, isEmergency = false) {
  const emp = getEmployerMedicalInfo(state);
  const personalActive = isCoverActive(state, "medical");
  const personalPending = isCoverPending(state, "medical");

  if (personalActive) {
    const tier = getActiveTier(state, "medical");
    let outOfPocket = 0;
    let takafulPaid = rawBill;
    let bnmWaiverApplied = false;
    let bnmWaiverSaved = 0;

    if (isEmergency) {
      // Real BNM MHIT Rule: Emergency / Accident treatment is EXEMPT from deductible & co-payment!
      bnmWaiverApplied = true;
      const normalEligible = Math.max(0, rawBill - tier.deductible);
      const normalPaid = Math.round(normalEligible * tier.coverageRate);
      const normalOop = Math.min(tier.copayCap || 2500, Math.max(0, rawBill - normalPaid));
      bnmWaiverSaved = normalOop;
      outOfPocket = 0;
      takafulPaid = rawBill;
    } else {
      const eligible = Math.max(0, rawBill - tier.deductible);
      const coveredAmt = Math.round(eligible * tier.coverageRate);
      const uncappedOop = Math.max(0, Math.round(rawBill - coveredAmt));
      outOfPocket = Math.min(tier.copayCap || 2500, uncappedOop);
      takafulPaid = Math.max(0, Math.round(rawBill - outOfPocket));
    }

    const hospitalAllowance = (tier.hospitalAllowancePerDay || 0) * Math.max(0, recoveryDays);
    return {
      covered: true,
      personalActive: true,
      employerOnly: false,
      pending: false,
      tierName: tier.name,
      takafulPaid,
      employerPaid: 0,
      outOfPocket,
      deductible: isEmergency ? 0 : tier.deductible,
      bnmWaiverApplied,
      bnmWaiverSaved,
      hospitalAllowance
    };
  }

  if (emp.hasGroupCover) {
    const employerPaid = Math.min(rawBill, emp.cap);
    const outOfPocket = Math.max(0, Math.round(rawBill - employerPaid));
    return {
      covered: false,
      personalActive: false,
      employerOnly: true,
      pending: personalPending,
      tierName: emp.label,
      takafulPaid: 0,
      employerPaid,
      outOfPocket,
      deductible: 0,
      bnmWaiverApplied: false,
      bnmWaiverSaved: 0,
      hospitalAllowance: 0
    };
  }

  return {
    covered: false,
    personalActive: false,
    employerOnly: false,
    pending: personalPending,
    tierName: null,
    takafulPaid: 0,
    employerPaid: 0,
    outOfPocket: rawBill,
    deductible: 0,
    bnmWaiverApplied: false,
    bnmWaiverSaved: 0,
    hospitalAllowance: 0
  };
}

export function buildCounterfactualNote({
  rawBill,
  actualOutOfPocket,
  takafulSaved = 0,
  recoveryDays = 0,
  incomeBenefit = 0,
  hospitalAllowance = 0,
  bnmWaiverSaved = 0,
  waiverTriggered = false,
  isEmergency = false,
  fmt
}) {
  const compTier = TAKAFUL_PLANS.medical.tiers.comprehensive;
  const basicTier = TAKAFUL_PLANS.medical.tiers.basic;

  if (takafulSaved > 0 || incomeBenefit > 0 || hospitalAllowance > 0 || waiverTriggered) {
    const totalBenefit = takafulSaved + incomeBenefit + hospitalAllowance;
    const parts = [];
    if (takafulSaved > 0) parts.push(`${fmt(takafulSaved)} covered by Takaful`);
    if (bnmWaiverSaved > 0) parts.push(`BNM Emergency Rule waived ${fmt(bnmWaiverSaved)} deductible`);
    if (hospitalAllowance > 0) parts.push(`+${fmt(hospitalAllowance)} Hospital Cash Allowance`);
    if (incomeBenefit > 0) parts.push(`+${fmt(incomeBenefit)} Income Shield`);
    if (waiverTriggered) parts.push("Waiver of Contribution active (RM0/mo ongoing!)");
    return {
      tone: "saved",
      headline: `🛡️ TAKAFUL TOTAL SHIELD: ${fmt(totalBenefit)}`,
      detail: `${parts.join(" · ")}.`
    };
  }

  if (actualOutOfPocket >= 1000) {
    const basicOop = isEmergency ? 0 : Math.min(basicTier.copayCap, basicTier.deductible + Math.round(Math.max(0, rawBill - basicTier.deductible) * 0.15));
    const missedSavings = Math.max(0, actualOutOfPocket - basicOop);
    const emergencyNote = isEmergency
      ? ` Even the RM${basicTier.premium}/mo Basic plan would have paid 100% under BNM's Emergency Exemption (RM0 deductible!), saving ${fmt(missedSavings)}.`
      : ` Comprehensive Medical (RM${compTier.premium}/mo) would have capped your share near RM300 and added +${fmt(recoveryDays * compTier.hospitalAllowancePerDay)} in Hospital Cash Allowance.`;
    return {
      tone: "missed",
      headline: "💡 WHAT IF YOU HAD PERSONAL TAKAFUL?",
      detail: `You absorbed ${fmt(actualOutOfPocket)} out of pocket.${emergencyNote}`
    };
  }

  return null;
}

export function calculateSurplusSharing(state) {
  const activeCount = getActivePlanCount(state);
  if (activeCount === 0) return null;
  const recentContrib = state.takafulCycleContrib || 0;
  if (recentContrib < 30) return null;
  const hadClaim = !!state.takafulClaimThisCycle;
  const baseRate = hasWellnessRebate(state) ? 0.22 : 0.17;
  const rate = hadClaim ? 0.06 : baseRate;
  const thiruBoost = confidantRank(state, "thiru") >= 5 ? 1.25 : 1;
  const payout = Math.max(15, Math.round(recentContrib * rate * thiruBoost));
  return { payout, hadClaim, activeCount, recentContrib };
}
