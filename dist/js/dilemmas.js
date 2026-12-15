import { fmt, hasUpgrade, maxSkillRank, skillRank } from "./state.js";
import { confidantRank } from "./confidants.js";
import { unlockLesson } from "./meta.js";
import {
  buildCounterfactualNote,
  calculateMedicalClaim,
  computeRiskProfile,
  getActiveTier,
  isCoverActive,
  isCoverPending,
  TAKAFUL_PLANS
} from "./takaful.js";

function negotiationFactor(state) {
  return skillRank(state, "communication") >= 3 ? 0.85 : 1;
}

function planBoughtDay(state, planId) {
  return state?.coverBoughtDay?.[planId] ?? state?.coverMeta?.[planId]?.boughtDay ?? null;
}

function makeTakafulLesson(state, { planId, title, coveredText, uncoveredText }, isCovered) {
  return {
    planId,
    title: title || "Wait, what just happened?",
    covered: !!isCovered,
    text: isCovered ? coveredText : uncoveredText,
    boughtDay: planBoughtDay(state, planId)
  };
}

function applyIncomeShield(ctx, days, impacts) {
  const { state, gainCash } = ctx;
  if (days <= 0) return 0;
  if (isCoverActive(state, "income")) {
    const tier = getActiveTier(state, "income");
    const payout = tier.dailyBenefit * days;
    gainCash(payout, "Income Shield recovery pay");
    state.totals.claims += payout;
    state.takafulClaimThisCycle = true;
    impacts.push(["Income Shield paid", payout, "good"]);
    return payout;
  }
  if (isCoverPending(state, "income")) {
    impacts.push(["Income Shield", "Waiting period active", "bad"]);
  }
  return 0;
}

/**
 * Interactive Medical / Accident Crisis Choices grounded in real LIAM/MTA costs & BNM rules:
 * - BNM Emergency Exemption waives deductibles to RM0 on emergency/accident admissions!
 * - Comprehensive Medical triggers Hospitalization Cash Allowance (+RM150/day)!
 * - Critical Illness triggers Lump Sum + Waiver of Contribution (RM0/mo ongoing)!
 */
function medicalCrisisChoices(ctx, { rawBill, panelDays, publicDays, healthLoss, critical = false, isEmergency = false, lesson = null }) {
  const { state, mode, spend, gainCash, adjust, advanceTime, fundingImpacts, addLedger, pushMessage } = ctx;
  const scaledBill = Math.round(rawBill * mode().severity);
  const hasComp = isCoverActive(state, "medical") && state.coverTier?.medical === "comprehensive";
  const dausFast = confidantRank(state, "thiru") >= 4 ? 1 : 0;
  const fastDays = Math.max(1, (hasComp ? Math.max(2, panelDays - 1) : panelDays) - dausFast);
  const claim = calculateMedicalClaim(state, scaledBill, fastDays, isEmergency);

  const lessonSpec = lesson || {
    planId: critical ? "ci" : "medical",
    title: "Wait, what just happened?",
    coveredText: "Your Medical Takaful absorbed the private hospital hit so your savings stayed intact while you focused on getting better.",
    uncoveredText: "Without personal Medical Takaful, a single KL ward stay turns into either a painful bill or extra days lost in a crowded queue."
  };

  const choices = [];

  if (claim.personalActive) {
    choices.push({
      id: "takaful_panel",
      shield: true,
      label: `🛡️ Admit with ${claim.tierName} (Panel Hospital)`,
      meta: claim.bnmWaiverApplied
        ? `RM0 out of pocket (BNM Emergency Rule!) · ${fastDays}d stay`
        : `Est. ${fmt(claim.outOfPocket)} out of pocket · ${fastDays}d stay`,
      desc: claim.bnmWaiverApplied
        ? `Under BNM emergency rules, deductibles are waived for emergency/accident care. Takaful covers 100% of the ${fmt(scaledBill)} bill.`
        : `Personal Medical Takaful covers ${fmt(claim.takafulPaid)} of the ${fmt(scaledBill)} private bill.`,
      resolve: () => {
        const impacts = [["Medical Takaful paid", claim.takafulPaid, "good"]];
        state.totals.claims += claim.takafulPaid;
        state.takafulClaimThisCycle = true;

        if (claim.outOfPocket > 0) {
          const funding = spend(claim.outOfPocket, "Medical deductible/co-takaful");
          impacts.push(["You paid", -claim.outOfPocket, "bad"], ...fundingImpacts(funding));
        } else {
          impacts.push(["You paid", "RM0", "good"]);
        }

        let surpriseBanner = null;
        let stamp = "COVERED!";

        // Surprise Benefit #1: BNM Emergency Deductible Waiver!
        if (claim.bnmWaiverApplied && claim.bnmWaiverSaved > 0) {
          unlockLesson("bnm_waiver");
          state.totals.bnmWaiverSaved = (state.totals.bnmWaiverSaved || 0) + claim.bnmWaiverSaved;
          impacts.push(["Surprise: BNM Emergency Waiver", claim.bnmWaiverSaved, "good"]);
          stamp = "BNM WAIVED!";
          surpriseBanner = {
            stamp: "BNM SURPRISE!",
            title: `Emergency Deductible Waived (Saved ${fmt(claim.bnmWaiverSaved)})`,
            text: `Even on a deductible plan, Bank Negara Malaysia rules exempt emergency and accident admissions from deductibles. Your out-of-pocket dropped straight to RM0!`
          };
        }

        // Daus Rank 2 First-Claim Deductible Waiver!
        if (claim.dausWaiverSaved > 0) {
          state.dausFirstClaimWaiverUsed = true;
          impacts.push(["Daus First-Claim Waiver", claim.dausWaiverSaved, "good"]);
        }

        // Surprise Benefit #2: Hospitalization Cash Allowance!
        let allowancePaid = 0;
        if (claim.hospitalAllowance > 0) {
          allowancePaid = claim.hospitalAllowance;
          gainCash(allowancePaid, "Hospital Cash Allowance");
          state.totals.claims += allowancePaid;
          state.totals.allowanceReceived = (state.totals.allowanceReceived || 0) + allowancePaid;
          impacts.push(["Surprise: Hospital Cash Allowance", allowancePaid, "good"]);
          surpriseBanner = {
            stamp: "SURPRISE PERK!",
            title: `Hospital Cash Allowance (+${fmt(allowancePaid)})`,
            text: `Not only was your ${fmt(scaledBill)} private bill handled, your Comprehensive plan also wired RM150/day (${fmt(allowancePaid)}) straight into your cash for your ${fastDays}-day stay!`
          };
        }

        // Surprise Benefit #3: Critical Illness + Waiver of Contribution!
        let ciPaid = 0;
        let waiverTriggered = false;
        if (critical) {
          state.preExisting = true;
          if (isCoverActive(state, "ci")) {
            ciPaid = TAKAFUL_PLANS.ci.tiers.standard.payout;
            state.cash += ciPaid;
            state.totals.claims += ciPaid;
            addLedger("CI Takaful lump sum", ciPaid);
            impacts.push(["CI lump sum paid", ciPaid, "good"]);
            if (!state.waiverActive) {
              state.waiverActive = true;
              waiverTriggered = true;
              stamp = "WAIVER ACTIVE!";
              impacts.push(["Surprise: Waiver of Contribution", "RM0/mo ongoing!", "good"]);
              surpriseBanner = {
                stamp: "WAIVER ACTIVE!",
                title: "Waiver of Contribution Activated",
                text: `Your ${fmt(ciPaid)} Critical Illness lump sum arrived AND Waiver of Contribution just dropped all ongoing Takaful contributions to RM0/mo while keeping full protection live.`
              };
            }
          } else {
            impacts.push(["Critical Illness", isCoverPending(state, "ci") ? "Waiting period active" : "No CI cover", "bad"]);
          }
        }

        const incomePaid = applyIncomeShield(ctx, fastDays, impacts);
        if (incomePaid > 0) unlockLesson("income_courage");
        adjust({ health: -Math.round(healthLoss * 0.6), energy: -18, stress: Math.max(0, 5 - (dausFast ? 5 : 0)), happiness: -2 });
        advanceTime(fastDays * 24);
        impacts.push(["Recovery time", `${fastDays} days`, "bad"]);

        pushMessage?.(
          "Daus",
          "Takaful & Risk Planner",
          "🛡️",
          `Guarantee Letter cleared! Glad you're resting okay. Put the phone down and let the drip do its job.`
        );

        const counterfactual = buildCounterfactualNote({
          rawBill: scaledBill,
          actualOutOfPocket: claim.outOfPocket,
          takafulSaved: claim.takafulPaid + ciPaid,
          recoveryDays: fastDays,
          incomeBenefit: incomePaid,
          hospitalAllowance: allowancePaid,
          bnmWaiverSaved: claim.bnmWaiverSaved,
          waiverTriggered,
          isEmergency,
          fmt
        });

        const isCoveredLesson = critical ? isCoverActive(state, "ci") : true;

        return {
          stamp,
          summary: "Daus cleared your Guarantee Letter before you even reached the ward. You spent quiet days healing instead of calculating emergency loans.",
          impacts,
          surpriseBanner,
          counterfactual,
          takafulLesson: makeTakafulLesson(state, lessonSpec, isCoveredLesson)
        };
      }
    });
  } else if (claim.employerOnly) {
    const capHit = claim.outOfPocket > 0;
    choices.push({
      id: "employer_card",
      label: `🏢 Use ${claim.tierName}`,
      meta: capHit
        ? `Cap blown! You owe ${fmt(claim.outOfPocket)} excess · ${panelDays}d stay`
        : `Covered inside company cap · ${panelDays}d stay`,
      desc: capHit
        ? `Your company card stops at ${fmt(claim.employerPaid)}, leaving ${fmt(claim.outOfPocket)} out of your own pocket.`
        : "Covered under your employer's basic card (note: company cover vanishes if you ever switch jobs or go freelance).",
      resolve: () => {
        const impacts = [["Company group card paid", claim.employerPaid, "good"]];
        if (claim.pending) {
          unlockLesson("waiting_period");
          impacts.push(["Personal Medical Takaful", "Waiting period active", "bad"]);
        }
        if (claim.outOfPocket > 0) {
          unlockLesson("company_cap");
          state.totals.uninsuredMedicalPaid = (state.totals.uninsuredMedicalPaid || 0) + claim.outOfPocket;
          const funding = spend(claim.outOfPocket, "Hospital bill above company cap");
          impacts.push(["Excess bill you paid", -claim.outOfPocket, "bad"], ...fundingImpacts(funding));
        }

        let ciPaid = 0;
        let waiverTriggered = false;
        if (critical) {
          state.preExisting = true;
          if (isCoverActive(state, "ci")) {
            ciPaid = TAKAFUL_PLANS.ci.tiers.standard.payout;
            state.cash += ciPaid;
            state.totals.claims += ciPaid;
            addLedger("CI Takaful lump sum", ciPaid);
            impacts.push(["CI lump sum paid", ciPaid, "good"]);
            if (!state.waiverActive) {
              state.waiverActive = true;
              waiverTriggered = true;
              impacts.push(["Surprise: Waiver of Contribution", "RM0/mo ongoing!", "good"]);
            }
          } else {
            impacts.push(["Critical Illness", "No active CI cover", "bad"]);
          }
        }
        const incomePaid = applyIncomeShield(ctx, panelDays, impacts);
        adjust({ health: -healthLoss, energy: -26, stress: capHit ? 15 : 8, happiness: -6 });
        advanceTime(panelDays * 24);
        impacts.push(["Recovery time", `${panelDays} days`, "bad"]);

        if (capHit) {
          pushMessage?.(
            "Pei Shan",
            "Senior Colleague",
            "🐈",
            `Wait, the company card maxed out and left you with ${fmt(claim.outOfPocket)}?! Bro, that HR benefit slide lied to all of us.`
          );
        }

        const counterfactual = buildCounterfactualNote({
          rawBill: scaledBill,
          actualOutOfPocket: claim.outOfPocket,
          takafulSaved: ciPaid,
          recoveryDays: panelDays,
          incomeBenefit: incomePaid,
          waiverTriggered,
          isEmergency,
          fmt
        });

        const coveredCheck = critical ? isCoverActive(state, "ci") : !capHit && false;

        return {
          summary: capHit
            ? `Your company medical card stopped hard at ${fmt(claim.employerPaid)}. Discharge day came with a ${fmt(claim.outOfPocket)} bill in your name.`
            : "Your company card handled this round, though HR's cap won't survive a bigger surgery.",
          impacts,
          counterfactual,
          takafulLesson: makeTakafulLesson(state, lessonSpec, coveredCheck)
        };
      }
    });
  }

  // Public Hospital option
  const publicFee = Math.round((critical ? 900 : 100) * mode().severity);
  choices.push({
    id: "public_ward",
    inferiorWhenCovered: true,
    label: "🏥 Government Hospital Ward",
    meta: `${fmt(publicFee)} fee · ${publicDays}d stay · Heavy fatigue`,
    desc: "Affordable public care, though crowded queues cost extra workdays and leave you drained.",
    resolve: () => {
      const impacts = [];
      if (claim.pending) {
        unlockLesson("waiting_period");
        impacts.push(["Personal Takaful", "Waiting period active", "bad"]);
      }
      const funding = spend(publicFee, "Public hospital fee");
      impacts.push(["Hospital fee", -publicFee, "bad"], ...fundingImpacts(funding));

      let ciPaid = 0;
      let waiverTriggered = false;
      if (critical) {
        state.preExisting = true;
        if (isCoverActive(state, "ci")) {
          ciPaid = TAKAFUL_PLANS.ci.tiers.standard.payout;
          state.cash += ciPaid;
          state.totals.claims += ciPaid;
          addLedger("CI Takaful lump sum", ciPaid);
          impacts.push(["CI lump sum paid", ciPaid, "good"]);
          if (!state.waiverActive) {
            state.waiverActive = true;
            waiverTriggered = true;
            impacts.push(["Surprise: Waiver of Contribution", "RM0/mo ongoing!", "good"]);
          }
        }
      }

      const incomePaid = applyIncomeShield(ctx, publicDays, impacts);
      adjust({ health: -Math.round(healthLoss * 1.15), energy: -40, stress: 16, happiness: -9 });
      advanceTime(publicDays * 24);
      impacts.push(["Recovery time", `${publicDays} days`, "bad"]);

      const counterfactual = buildCounterfactualNote({
        rawBill: scaledBill,
        actualOutOfPocket: scaledBill,
        takafulSaved: ciPaid,
        recoveryDays: publicDays,
        incomeBenefit: incomePaid,
        waiverTriggered,
        isEmergency,
        fmt
      });

      return {
        summary: `The doctors were heroes running on two hours of sleep. Between the packed waiting room and fluorescent lights, ${publicDays} full days vanished.`,
        impacts,
        counterfactual,
        takafulLesson: makeTakafulLesson(state, lessonSpec, critical ? isCoverActive(state, "ci") : false)
      };
    }
  });

  // Private Out-of-Pocket for Freelancers / Uninsured
  if (!claim.personalActive && !claim.employerOnly) {
    choices.push({
      id: "private_oop",
      danger: true,
      inferiorWhenCovered: true,
      label: "💳 Private Hospital (Pay Out of Pocket)",
      meta: `${fmt(scaledBill)} bill · ${panelDays}d stay`,
      desc: "Fast private room, paid 100% from your cash, savings, or emergency debt.",
      resolve: () => {
        state.totals.uninsuredMedicalPaid = (state.totals.uninsuredMedicalPaid || 0) + scaledBill;
        if (claim.pending) unlockLesson("waiting_period");
        const impacts = [["Medical Takaful", claim.pending ? "Waiting period active" : "No active cover", "bad"]];
        const funding = spend(scaledBill, "Private hospital bill");
        impacts.push(["You paid", -scaledBill, "bad"], ...fundingImpacts(funding));

        let ciPaid = 0;
        let waiverTriggered = false;
        if (critical) {
          state.preExisting = true;
          if (isCoverActive(state, "ci")) {
            ciPaid = TAKAFUL_PLANS.ci.tiers.standard.payout;
            state.cash += ciPaid;
            state.totals.claims += ciPaid;
            addLedger("CI Takaful lump sum", ciPaid);
            impacts.push(["CI lump sum paid", ciPaid, "good"]);
            if (!state.waiverActive) {
              state.waiverActive = true;
              waiverTriggered = true;
              impacts.push(["Surprise: Waiver of Contribution", "RM0/mo ongoing!", "good"]);
            }
          }
        }

        const incomePaid = applyIncomeShield(ctx, panelDays, impacts);
        adjust({ health: -healthLoss, energy: -28, stress: 16, happiness: -9 });
        advanceTime(panelDays * 24);
        impacts.push(["Recovery time", `${panelDays} days`, "bad"]);

        const counterfactual = buildCounterfactualNote({
          rawBill: scaledBill,
          actualOutOfPocket: scaledBill,
          takafulSaved: ciPaid,
          recoveryDays: panelDays,
          incomeBenefit: incomePaid,
          waiverTriggered,
          isEmergency,
          fmt
        });

        return {
          summary: `Quiet private ward, spotless sheets, and a ${fmt(scaledBill)} invoice that hit way harder than the hospital needle.`,
          impacts,
          counterfactual,
          takafulLesson: makeTakafulLesson(state, lessonSpec, critical ? isCoverActive(state, "ci") : false)
        };
      }
    });
  }

  return choices;
}

/**
 * 3-Chapter Personal Story Arcs (Months 1, 2, 3) with Named NPCs.
 */
export function buildStoryChapters(ctx) {
  const { state, adjust, gainCash, spend, fundingImpacts, pushMessage } = ctx;
  return {
    aina: [
      {
        id: "aina_ch1",
        kicker: "CHAPTER 1 · GETTING GROUNDED",
        title: "Ibu Leha's Phone Call & The Pitch",
        minDay: 9,
        maxDay: 22,
        text: "Rain taps the studio glass at 6:15 PM. Encik Razak drops a rush pitch deck on your desk right as Ibu Leha calls: your uncle can get you a 'safe bank admin interview' next week.",
        choices: () => [
          {
            id: "bet_creative",
            label: "🎨 Stay Late & Own the Studio Pitch",
            meta: "+12 Career XP · +4 Skill · +6 Stress",
            desc: "Tell Ibu Leha warmly you want to give design a real shot this quarter.",
            resolve: () => {
              state.storyChoices.ch1 = "creative";
              adjust({ skill: 4, stress: 6, energy: -12, happiness: 4 }, 12, "work");
              pushMessage?.("Ibu Leha", "Family Anchor", "❤️", "Okay lah Aina. Eat proper dinner tonight, don't survive on iced coffee and biscuits.");
              return {
                summary: "Next morning, Encik Razak pins your mockup straight onto the client presentation board.",
                impacts: [["Career XP", 12, "good"], ["Skill", 4, "good"]]
              };
            }
          },
          {
            id: "keep_safe",
            label: "📞 Call Ibu Leha Back & Show Her Your Plan",
            meta: "+8 Bonds · -4 Stress · +3 Happy",
            desc: "Leave on time, listen to her worries, and walk her through your actual budget.",
            resolve: () => {
              state.storyChoices.ch1 = "balanced";
              adjust({ bonds: 8, stress: -4, happiness: 3 });
              pushMessage?.("Ibu Leha", "Family Anchor", "❤️", "Hearing your numbers actually made me sleep better. Show me in three months, okay?");
              return {
                summary: "Sharing the real rent and savings plan turned an anxious lecture into a real conversation.",
                impacts: [["Bonds", 8, "good"], ["Stress", -4, "good"]]
              };
            }
          }
        ]
      },
      {
        id: "aina_ch2",
        kicker: "CHAPTER 2 · REALITY CHECK",
        title: "Visiting Pei Shan at the Ward",
        minDay: 34,
        maxDay: 48,
        text: "Pei Shan from the next desk had sudden appendectomy surgery. The studio medical card hit its RM8,000 cap halfway through, leaving her with a RM12,700 balance. She forces a weak grin when you bring warm Milo.",
        takafulLesson: {
          planId: "medical",
          title: "Wait, what just happened?",
          covered: "You already have personal Medical Takaful active, so a RM20k surgery won't blow past an RM8,000 company cap and land in your lap. Company cards are nice perks, not full shields.",
          uncovered: "Employer medical cards usually cap out around RM8,000 to RM12,000, and they disappear the day you resign. Personal Medical Takaful sits on top so surgery doesn't wipe out your savings."
        },
        choices: () => {
          const hasMed = isCoverActive(state, "medical");
          const lessonSpec = {
            planId: "medical",
            title: "Wait, what just happened?",
            coveredText: "You already have personal Medical Takaful active, so a RM20k surgery won't blow past an RM8,000 company cap and land in your lap. Company cards are nice perks, not full shields.",
            uncoveredText: "Employer medical cards usually cap out around RM8,000 to RM12,000, and they disappear the day you resign. Personal Medical Takaful sits on top so surgery doesn't wipe out your savings."
          };
          return [
            {
              id: "help_peishan",
              label: "🤝 Chip In RM200 & Keep Her Company",
              meta: "-RM200 · +10 Bonds · +4 Happy",
              desc: "Help soften her discharge bill and stay until her sister arrives.",
              resolve: () => {
                unlockLesson("company_cap");
                state.storyChoices.ch2 = "helped";
                const funding = spend(200, "Helped Pei Shan's ward bill");
                adjust({ bonds: 10, happiness: 4, stress: 2 });
                pushMessage?.("Pei Shan", "Senior Colleague", "🐈", "Seriously Aina, go talk to Daus at GoodPartner. Company cards sound great until surgery hits RM20k.");
                return {
                  summary: "Walking past the hospital billing desk into the humid KL evening, that RM12,700 gap lingers all the way home.",
                  impacts: [["Helped Pei Shan", -200, "bad"], ...fundingImpacts(funding), ["Bonds", 10, "good"]],
                  takafulLesson: makeTakafulLesson(state, lessonSpec, hasMed)
                };
              }
            },
            {
              id: "bring_snacks",
              label: "🥐 Bring Food & Check In",
              meta: "-RM35 · +5 Bonds",
              desc: "Protect your tight settlement budget while still showing up for your friend.",
              resolve: () => {
                unlockLesson("company_cap");
                state.storyChoices.ch2 = "present";
                spend(35, "Snacks for Pei Shan");
                adjust({ bonds: 5, stress: 2 });
                return {
                  summary: "You sit by her bed for an hour while the IV monitor beeps softly. Reality hits close to home.",
                  impacts: [["Snacks", -35, "bad"], ["Bonds", 5, "good"]],
                  takafulLesson: makeTakafulLesson(state, lessonSpec, hasMed)
                };
              }
            }
          ];
        }
      },
      {
        id: "aina_ch3",
        kicker: "CHAPTER 3 · THE CROSSROADS",
        title: "The Bukit Bintang Launch Campaign",
        minDay: 64,
        maxDay: 80,
        text: "A local fashion label loves your portfolio and invites you to lead a full storefront campaign right before Day 90.",
        choices: () => {
          const skilled = maxSkillRank(state) >= 2 || hasUpgrade(state, "laptop");
          return [
            {
              id: "lead_campaign",
              shield: skilled,
              label: skilled ? "✨ Lead Full Campaign (Pro Rate +RM1,200)" : "✨ Lead the Campaign (+RM800)",
              meta: skilled ? "+RM1,200 · +15 Career XP · Skills paid off!" : "+RM800 · +10 Career XP · +8 Stress",
              desc: skilled ? "Your upgraded skills and gear let you quote a real senior rate." : "Tight turnaround, huge portfolio moment.",
              resolve: () => {
                const pay = skilled ? 1200 : 800;
                state.storyChoices.ch3 = "bold";
                gainCash(pay, "Boutique launch campaign");
                adjust({ happiness: 8, stress: skilled ? 3 : 8 }, skilled ? 15 : 10, "work");
                pushMessage?.("Ibu Leha", "Family Anchor", "❤️", "Aina!! Ayah just showed the whole family group your billboard photo. So proud of you!");
                return {
                  summary: "Launch night lights up Bukit Bintang. You snap a photo in the street glow and send it home.",
                  impacts: [["Campaign fee", pay, "good"], ["Career XP", skilled ? 15 : 10, "good"]]
                };
              }
            },
            {
              id: "co_lead",
              label: "🤝 Split the Brief with Pei Shan (+RM500)",
              meta: "+RM500 · +8 Bonds · -4 Stress",
              desc: "Share the workload and help Pei Shan bounce back after her hospital bills.",
              resolve: () => {
                state.storyChoices.ch3 = "team";
                gainCash(500, "Shared campaign brief");
                adjust({ bonds: 8, happiness: 7, stress: -4 }, 8);
                return {
                  summary: "Two laptops, cold teh ais, zero midnight panic, and celebratory roti banjir downstairs.",
                  impacts: [["Shared fee", 500, "good"], ["Bonds", 8, "good"]]
                };
              }
            }
          ];
        }
      }
    ],

    hakim: [
      {
        id: "hakim_ch1",
        kicker: "CHAPTER 1 · GETTING GROUNDED",
        title: "Friday 6:30 PM Port Manifest Crisis",
        minDay: 9,
        maxDay: 22,
        text: "Your bag is already packed when forty cartons mismatch on the Port Klang manifest. Everyone else bolted for the lift at 5:59 PM. Your manager looks straight at your desk.",
        choices: () => [
          {
            id: "save_shipment",
            label: "📦 Stay Late & Fix the Manifest",
            meta: "+14 Career XP · +RM180 OT · +8 Stress",
            desc: "Earn serious credit with leadership at the cost of Friday night.",
            resolve: () => {
              state.storyChoices.ch1 = "grinder";
              state.accruedOT += 180;
              adjust({ stress: 8, energy: -14, skill: 3 }, 14, "work");
              pushMessage?.("Encik Razak", "Director", "💼", "Good save on the Klang manifest, Hakim. HR already has your OT logged for payday.");
              return {
                summary: "You lock up at 10:15 PM with RM180 OT added to payday and leadership remembering your name.",
                impacts: [["Logged OT", 180, "good"], ["Career XP", 14, "good"]]
              };
            }
          },
          {
            id: "split_handover",
            label: "📋 Triage Urgent Items & Leave by 7:30 PM",
            meta: "+6 Career XP · +4 Bonds · -3 Stress",
            desc: "Stop the bleeding, leave crisp Monday notes, and protect your weekend.",
            resolve: () => {
              state.storyChoices.ch1 = "healthy";
              adjust({ stress: -3, bonds: 4, happiness: 3 }, 6);
              return {
                summary: "Surprisingly, nobody screamed. Setting clear boundaries actually worked.",
                impacts: [["Career XP", 6, "good"], ["Stress", -3, "good"]]
              };
            }
          }
        ]
      },
      {
        id: "hakim_ch2",
        kicker: "CHAPTER 2 · REALITY CHECK",
        title: "Ibu Leha's Call from Klang",
        minDay: 34,
        maxDay: 48,
        text: "Ibu Leha calls while you wait for the train. The family car's gearbox gave out on the Federal Highway. Workshop quoted RM1,100. She apologises twice before finishing the sentence.",
        choices: () => {
          const list = [];
          const hasSafetyNet = isCoverActive(state, "medical") || isCoverActive(state, "income");
          if (hasSafetyNet) {
            list.push({
              id: "protected_split",
              shield: true,
              label: "🛡️ Cover RM600 & Split Calmly with Your Brother",
              meta: "-RM600 · +10 Bonds · -5 Stress",
              desc: "Because Medical & Income Takaful already guard your own emergencies, you can help Ibu Leha without panicking over your savings buffer.",
              resolve: () => {
                state.storyChoices.ch2 = "protected";
                const funding = spend(600, "Family car gearbox share");
                adjust({ bonds: 10, stress: -5, happiness: 5 });
                pushMessage?.("Ibu Leha", "Family Anchor", "❤️", "Thank you Hakim. Your brother transferred his RM500 too. Knowing you sorted your own medical cover makes Ibu sleep easy.");
                return {
                  summary: "You cover RM600 and your younger brother takes the other RM500. Having your own protection sorted kept the whole call calm.",
                  impacts: [["Car share", -600, "bad"], ...fundingImpacts(funding), ["Bonds", 10, "good"]]
                };
              }
            });
          }
          list.push({
            id: "pay_full_car",
            label: "💸 Transfer Full RM1,100 Today",
            meta: "-RM1,100 · +9 Bonds · +7 Stress",
            desc: "Clear the whole workshop bill right away so nobody back home worries.",
            resolve: () => {
              state.storyChoices.ch2 = "full";
              const funding = spend(1100, "Family car gearbox repair");
              adjust({ bonds: 9, stress: 7 });
              return {
                summary: "Receipt sent. Relief back home, tighter margin before your next 15-day bill cycle.",
                impacts: [["Car repair", -1100, "bad"], ...fundingImpacts(funding), ["Bonds", 9, "good"]]
              };
            }
          });
          list.push({
            id: "split_car",
            label: "🤝 Send RM500 & Split with Siblings",
            meta: "-RM500 · +4 Bonds · +3 Stress",
            desc: "Be honest about your own debt and share the load across the family.",
            resolve: () => {
              state.storyChoices.ch2 = "split";
              const funding = spend(500, "Family car split share");
              adjust({ bonds: 4, stress: 3 });
              return {
                summary: "Twenty awkward minutes in the family group chat, then everyone pitches in fairly.",
                impacts: [["Car share", -500, "bad"], ...fundingImpacts(funding), ["Bonds", 4, "good"]]
              };
            }
          });
          return list;
        }
      },
      {
        id: "hakim_ch3",
        kicker: "CHAPTER 3 · THE CROSSROADS",
        title: state.wentFreelance ? "Encik Razak's Consulting Call" : "Klang Valley Hub Review",
        minDay: 64,
        maxDay: 80,
        text: state.wentFreelance
          ? "Encik Razak messages you out of the blue. The Klang Valley hub expansion is behind schedule, and he wants to bring you back as an external operations consultant who already knows where every bottleneck hides."
          : "Encik Razak invites you into the glass conference room. They are expanding operations and looking for someone steady to step up.",
        choices: () => {
          const ready = maxSkillRank(state) >= 2 || state.careerLevel >= 2;
          if (state.wentFreelance) {
            return [
              {
                id: "pitch_consulting",
                shield: ready,
                label: ready ? "💼 Pitch Full Hub Consulting Sprint (+RM2,200 & +RM60/gig)" : "💼 Take the External Operations Sprint (+RM1,200)",
                meta: ready ? "+RM2,200 · +RM60/gig rate · +14 Career XP" : "+RM1,200 · +12 Career XP · +6 Stress",
                desc: ready
                  ? "Your skills and solo track record let you quote an external consultant rate, not an employee salary."
                  : "Solid high-ticket invoice on your own terms, no office politics attached.",
                resolve: () => {
                  state.storyChoices.ch3 = "consultant";
                  if (ready) {
                    state.projectPay += 60;
                    gainCash(2200, "External hub consulting sprint");
                    state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + 2200;
                    adjust({ happiness: 10, stress: 2 }, 14);
                    pushMessage?.("Encik Razak", "Former Director", "💼", "Invoice approved. Honestly, you're even sharper working for yourself. Keep my number handy for Q2.");
                    return {
                      summary: "Signed as an independent consultant. RM2,200 lands in your account and your baseline project rate jumps RM60.",
                      impacts: [["Consulting fee", 2200, "good"], ["Project rate", "+RM60/gig", "good"]]
                    };
                  }
                  gainCash(1200, "Operations consulting sprint");
                  state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + 1200;
                  adjust({ happiness: 7, stress: 6 }, 12);
                  pushMessage?.("Encik Razak", "Former Director", "💼", "Clean handover, Hakim. Finance just cleared your invoice.");
                  return {
                    summary: "You fix their manifest bottlenecks in five days flat and walk out with RM1,200 and zero HR meetings.",
                    impacts: [["Consulting fee", 1200, "good"], ["Career XP", 12, "good"]]
                  };
                }
              },
              {
                id: "advisory_workshop",
                label: "🧭 Run a Focused 1-Day Advisory Audit (+RM750)",
                meta: "+RM750 · +10 Health · -8 Stress · +8 Happy",
                desc: "Give them a sharp roadmap, invoice cleanly, and keep your week free.",
                resolve: () => {
                  state.storyChoices.ch3 = "advisory";
                  gainCash(750, "Hub advisory audit");
                  state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + 750;
                  adjust({ health: 10, stress: -8, happiness: 8 }, 8);
                  return {
                    summary: "One crisp whiteboard session, RM750 invoiced before lunch, and your weekend stays untouched.",
                    impacts: [["Advisory fee", 750, "good"], ["Stress", -8, "good"]]
                  };
                }
              }
            ];
          }
          return [
            {
              id: "pitch_raise",
              shield: ready,
              label: ready ? "📈 Pitch Your Automation Plan (+RM500/mo & RM800 Bonus)" : "📈 Ask for Quarterly Bonus (+RM500)",
              meta: ready ? "+RM500/mo raise · +RM800 bonus!" : "+RM500 bonus · +12 Career XP",
              desc: ready ? "Your college mastery and track record give you real leverage." : "Lock in a crisp recognition payout.",
              resolve: () => {
                state.storyChoices.ch3 = "leader";
                if (ready) {
                  state.monthlySalary += 500;
                  gainCash(800, "Leadership bonus");
                  adjust({ happiness: 10, stress: -4 }, 12);
                  return {
                    summary: "Signed on the spot. Monthly net jumps RM500 and RM800 lands straight in your account.",
                    impacts: [["Monthly salary", "+RM500/mo", "good"], ["Bonus", 800, "good"]]
                  };
                }
                gainCash(500, "Quarterly bonus");
                adjust({ happiness: 6 }, 12);
                return {
                  summary: "The director praises your consistency and clears an RM500 bonus.",
                  impacts: [["Bonus", 500, "good"], ["Career XP", 12, "good"]]
                };
              }
            },
            {
              id: "negotiate_balance",
              label: "⚖️ Negotiate Remote Fridays & Protected Weekends",
              meta: "+12 Health · -12 Stress · +8 Happy",
              desc: "Trade extra meetings for genuine life balance.",
              resolve: () => {
                state.storyChoices.ch3 = "balanced";
                adjust({ health: 12, stress: -12, happiness: 8 }, 6);
                return {
                  summary: "Zero Sunday work pings and remote Fridays locked in. You feel human again.",
                  impacts: [["Health", 12, "good"], ["Stress", -12, "good"]]
                };
              }
            }
          ];
        }
      }
    ],

    mei: [
      {
        id: "mei_ch1",
        kicker: "CHAPTER 1 · GETTING GROUNDED",
        title: "The Anchor Retainer Offer",
        minDay: 9,
        maxDay: 22,
        text: "A local podcast network loves your pacing and offers a recurring editing retainer: reliable pay per episode, less flashy than rush commercial edits.",
        choices: () => [
          {
            id: "sign_retainer",
            label: "📝 Lock the Retainer (+RM45 base project rate)",
            meta: "+RM45/project · -4 Stress",
            desc: "Build a dependable floor while keeping room for bigger freelance swings.",
            resolve: () => {
              state.storyChoices.ch1 = "steady";
              state.projectPay += 45;
              adjust({ stress: -4, happiness: 5, skill: 3 }, 10);
              return {
                summary: "Signed over iced kopi. Knowing Bill Day has a reliable floor changes everything.",
                impacts: [["Project rate", "+RM45", "good"], ["Stress", -4, "good"]]
              };
            }
          },
          {
            id: "chase_commercial",
            label: "🎬 Take a Big Rush Commercial (+RM750 now)",
            meta: "+RM750 cash · +7 Stress · -14 Energy",
            desc: "Skip the retainer and pocket fast commercial cash.",
            resolve: () => {
              state.storyChoices.ch1 = "hustle";
              gainCash(750, "Commercial rush edit");
              adjust({ stress: 7, energy: -14, skill: 4 }, 10);
              return {
                summary: "Two late nights, glowing timeline, and RM750 instant transfer on upload.",
                impacts: [["Commercial fee", 750, "good"], ["Skill", 4, "good"]]
              };
            }
          }
        ]
      },
      {
        id: "mei_ch2",
        kicker: "CHAPTER 2 · REALITY CHECK",
        title: "Two Late Invoices at Once",
        minDay: 34,
        maxDay: 48,
        text: "Both of your main clients email 'finance is processing next week' on the exact same Tuesday, with Bill Day right around the corner and zero HR safety net behind you.",
        choices: () => [
          {
            id: "firm_followup",
            label: "📞 Call Accounts & Set 50% Deposit Rule",
            meta: "+RM420 collected · +4 Skill · +4 Stress",
            desc: "Hold your ground like a real studio owner.",
            resolve: () => {
              state.storyChoices.ch2 = "firm";
              gainCash(420, "Overdue invoice cleared");
              adjust({ skill: 4, stress: 4, happiness: 4 }, 8);
              return {
                summary: "One calm, firm call cleared RM420 by 4 PM. Freelancing is half craft, half backbone.",
                impacts: [["Invoice cleared", 420, "good"], ["Skill", 4, "good"]]
              };
            }
          },
          {
            id: "quick_filler",
            label: "💻 Edit a Quick Reel Pack for a Coworking Friend (+RM300)",
            meta: "+RM300 · -12 Energy · +3 Bonds",
            desc: "Bridge the gap quickly and grab mamak supper together after.",
            resolve: () => {
              state.storyChoices.ch2 = "community";
              gainCash(300, "Coworking reel pack");
              adjust({ energy: -12, bonds: 3, happiness: 3 });
              return {
                summary: "Six crisp reels shipped before dinner. Good neighbours save freelancers.",
                impacts: [["Reel pack", 300, "good"], ["Bonds", 3, "good"]]
              };
            }
          }
        ]
      },
      {
        id: "mei_ch3",
        kicker: "CHAPTER 3 · THE CROSSROADS",
        title: "Regional Documentary Series",
        minDay: 64,
        maxDay: 80,
        text: "A travel brand wants a mini-documentary series cut right here in KL. Exactly the dream you left your cubicle for.",
        choices: () => {
          const pro = hasUpgrade(state, "laptop") || maxSkillRank(state) >= 2;
          return [
            {
              id: "pitch_studio",
              shield: pro,
              label: pro ? "🎥 Pitch Full Series Package (+RM1,600)" : "🎥 Pitch Pilot Episode (+RM950)",
              meta: pro ? "+RM1,600 · +RM50/project rate!" : "+RM950 · +12 Career XP",
              desc: pro ? "Your workstation and skills let you price like a boutique studio." : "Land the pilot and build real momentum.",
              resolve: () => {
                const pay = pro ? 1600 : 950;
                state.storyChoices.ch3 = "studio";
                if (pro) state.projectPay += 50;
                gainCash(pay, "Documentary series");
                adjust({ happiness: 10, stress: 4 }, 14);
                return {
                  summary: "Quote approved on the spot. Independence finally feels rock solid.",
                  impacts: [["Series contract", pay, "good"], ["Happy", 10, "good"]]
                };
              }
            },
            {
              id: "refer_collab",
              label: "🤝 Co-Produce with a Coworking Buddy (+RM750)",
              meta: "+RM750 · +9 Bonds · -5 Stress",
              desc: "Build a tiny creative collective instead of grinding solo.",
              resolve: () => {
                state.storyChoices.ch3 = "collective";
                gainCash(750, "Co-produced series");
                adjust({ bonds: 9, happiness: 8, stress: -5 }, 10);
                return {
                  summary: "Half the midnight exports, twice the laughs.",
                  impacts: [["Co-production", 750, "good"], ["Bonds", 9, "good"]]
                };
              }
            }
          ];
        }
      }
    ]
  };
}

/**
 * Randomized KL Event & Dilemma Pool (LIAM/MTA Realistic Hospital Pricing + Mid/Late-Game Variety).
 */
export function buildEvents(ctx) {
  const { state, mode, adjust, gainCash, spend, advanceTime, eventCost, fundingImpacts, pushMessage } = ctx;
  const risk = computeRiskProfile(state);
  const neg = negotiationFactor(state);

  const dengueLesson = {
    planId: "medical",
    title: "Wait, what just happened?",
    coveredText: "Dengue is one of the most common ward stays for young Malaysians. Because your Medical Takaful was active before the fever hit, the private drip stayed affordable and you didn't burn through your savings.",
    uncoveredText: "A 3-day private dengue drip in KL easily crosses RM6,000. Without personal Medical Takaful, we either drain savings fast or lose extra days waiting in a packed ward."
  };

  const accidentLesson = {
    planId: "medical",
    title: "Wait, what just happened?",
    coveredText: "Fun real-life rule: Bank Negara Malaysia exempts emergency and accident admissions from deductibles. Even on a lower-cost deductible plan, an ER fracture drops your out-of-pocket straight to RM0.",
    uncoveredText: "Wet KL tarmac doesn't care how careful you ride. Emergency ortho bills hit RM8,000+ fast, and that's before counting the days you can't work while your wrist heals."
  };

  const appendicitisLesson = {
    planId: "medical",
    title: "Wait, what just happened?",
    coveredText: "Emergency appendectomy is the classic RM20,000 bill that blows straight past most company medical cards. Having your own Medical Takaful active meant you walked out healing instead of staring at a five-figure balance.",
    uncoveredText: "Most entry-level company cards cap around RM8,000 to RM12,000, while private appendectomy sits near RM20,700. That gap is why personal Medical Takaful exists."
  };

  const criticalLesson = {
    planId: "ci",
    title: "Wait, what just happened?",
    coveredText: "Medical Takaful pays the hospital, while Critical Illness pays YOU directly in cash so rent, groceries, and recovery bills don't bury you. Bonus: Waiver of Contribution pauses future premiums while keeping your shield live.",
    uncoveredText: "Even if a hospital bill is handled, a major diagnosis takes weeks away from work. Critical Illness Takaful is the lump-sum cash bridge that keeps your life running while you recover."
  };

  const incomeLesson = {
    planId: "income",
    title: "Wait, what just happened?",
    coveredText: "Income Shield pays you a daily cash benefit while you're stuck on MC or rehab. That's how we take real rest without watching Bill Day creep closer in panic.",
    uncoveredText: "When your back locks up or you're on unpaid MC, rent doesn't pause. Income Shield replaces daily cash while you recover so you don't have to pop painkillers and limp back to work."
  };

  const dengueAlertLesson = {
    planId: "medical",
    title: "Wait, what just happened?",
    coveredText: "Catching a dengue scare early is always cheaper than an inpatient drip. With your Medical Takaful already live, you had peace of mind knowing a sudden admission wouldn't wreck your month.",
    uncoveredText: "When KL hits a Dengue Alert, clinic queues double overnight. Checking early keeps a mild fever from turning into a RM6,500 ward stay, and having Medical Takaful ready before you get sick is the real safety net."
  };

  const gastricLesson = {
    planId: "income",
    title: "Wait, what just happened?",
    coveredText: "Late-night grind plus skipped dinners catches up eventually. Income Shield turned forced recovery days into paid rest instead of a cash-flow headache.",
    uncoveredText: "Stress-driven clinic trips don't just cost consultation fees, they eat your productive days. Income Shield helps cover lost workdays when your body finally hits the brakes."
  };

  return [
    // --- REAL LIAM/MTA HOSPITAL & ACCIDENT ESCALATION LADDER ---
    {
      id: "dengue",
      type: "major",
      title: "Dengue Fever Ward Stay",
      text: "Three days of aching joints weren't office fatigue. Blood tests show dropping platelets and the doctor orders a 3-day inpatient drip.",
      weight: (state.weather === "dengue_alert" ? 7.5 : 3.8) * risk.multiplier,
      actions: ["shift", "mamak_supper", "mamak_hangout", "date", "relax"],
      cooldown: 55,
      max: 2,
      condition: () => state.day >= 11,
      takafulLesson: { planId: "medical", covered: dengueLesson.coveredText, uncovered: dengueLesson.uncoveredText },
      choices: () => medicalCrisisChoices(ctx, { rawBill: 6500, panelDays: 3, publicDays: 5, healthLoss: 10, isEmergency: false, lesson: dengueLesson })
    },
    {
      id: "commute_accident",
      type: "major",
      title: "Wet Tarmac Commute Fracture",
      text: "Slick rain on the slip road, sudden brake lights, and a hard landing. Emergency X-ray confirms a fractured wrist needing urgent orthopaedic care.",
      weight: (hasUpgrade(state, "motorbike") && !hasUpgrade(state, "myvi") ? 5.2 : 2.8) * risk.multiplier,
      actions: ["shift", "overtime", "mamak_supper", "workout", "mall_browse", "date"],
      cooldown: 65,
      max: 2,
      condition: () => state.day >= 14,
      takafulLesson: { planId: "medical", covered: accidentLesson.coveredText, uncovered: accidentLesson.uncoveredText },
      choices: () => medicalCrisisChoices(ctx, { rawBill: 8200, panelDays: 4, publicDays: 6, healthLoss: 15, isEmergency: true, lesson: accidentLesson })
    },
    {
      id: "appendicitis",
      type: "major",
      title: "Emergency Appendectomy",
      text: "Sharp pain on your right side hits out of nowhere. The ER scan is clear: emergency laparoscopic surgery tonight.",
      weight: 2.8 * risk.multiplier,
      actions: ["shift", "overtime", "side", "sleep", "relax", "mamak_supper"],
      cooldown: 80,
      max: 1,
      condition: () => state.day >= 22,
      takafulLesson: { planId: "medical", covered: appendicitisLesson.coveredText, uncovered: appendicitisLesson.uncoveredText },
      choices: () => medicalCrisisChoices(ctx, { rawBill: 20700, panelDays: 3, publicDays: 6, healthLoss: 14, isEmergency: true, lesson: appendicitisLesson })
    },
    {
      id: "slipped_disc",
      type: "bad",
      title: "Lower Back Flare-Up",
      text: "Long desk hours catch up all at once. A sharp twinge locks your lower back when you reach for your bag.",
      weight: (hasUpgrade(state, "desk") ? 1.4 : 3.6) * risk.multiplier,
      actions: ["shift", "overtime", "side", "workout"],
      cooldown: 45,
      max: 2,
      condition: () => state.day >= 12 && (state.stats.stress >= 48 || state.stats.health <= 66),
      takafulLesson: { planId: "income", covered: incomeLesson.coveredText, uncovered: incomeLesson.uncoveredText },
      choices: () => {
        const list = [];
        if (isCoverActive(state, "income")) {
          const daily = getActiveTier(state, "income").dailyBenefit;
          list.push({
            id: "income_rest",
            shield: true,
            label: "🛡️ Claim Income Shield & Rest 3 Days",
            meta: `+${fmt(daily * 3)} recovery pay · Full back reset`,
            desc: "Let Income Shield handle your daily bills while you heal properly.",
            resolve: () => {
              const impacts = [];
              const paid = applyIncomeShield(ctx, 3, impacts);
              adjust({ health: 8, energy: 24, stress: -10, happiness: 4 });
              advanceTime(72);
              impacts.push(["Recovery time", "3 days", "good"]);
              return {
                stamp: "COVERED!",
                summary: "Three full days of rest with bills covered. Your back feels ten years younger.",
                impacts,
                counterfactual: {
                  tone: "saved",
                  headline: `🛡️ INCOME SHIELD PAID ${fmt(paid)}`,
                  detail: "Zero forced shifts in pain and zero savings panic."
                },
                takafulLesson: makeTakafulLesson(state, incomeLesson, true)
              };
            }
          });
        }
        const physioCost = Math.round(720 * mode().severity * neg);
        list.push({
          id: "private_physio",
          label: `💆 Private Physio Rehab (${fmt(physioCost)})`,
          meta: `-${fmt(physioCost)} · 1d rest · Protects Health`,
          desc: neg < 1 ? "Negotiation Mastery trimmed 15% off the rehab package." : "Sort it properly before it lingers.",
          resolve: () => {
            const funding = spend(physioCost, "Physiotherapy");
            adjust({ health: 3, stress: -3 });
            advanceTime(24);
            return {
              summary: "Intense rehab stretches and proper posture drills. Worth every ringgit.",
              impacts: [["Physiotherapy", -physioCost, "bad"], ...fundingImpacts(funding)],
              takafulLesson: makeTakafulLesson(state, incomeLesson, false)
            };
          }
        });
        list.push({
          id: "tough_it_out",
          danger: true,
          label: "💊 Pharmacy Patch & Push Through (RM30)",
          meta: "-RM30 · -10 Health · +9 Stress",
          desc: "Save cash today and hope your spine cooperates tomorrow.",
          resolve: () => {
            spend(30, "Pharmacy heat patches");
            adjust({ health: -10, energy: -14, stress: 9, happiness: -4 });
            return {
              summary: "Menthol strong enough to wake the whole floor, though the ache sticks around.",
              impacts: [["Pharmacy", -30, "bad"], ["Health", -10, "bad"]],
              takafulLesson: makeTakafulLesson(state, incomeLesson, false)
            };
          }
        });
        return list;
      }
    },
    {
      id: "critical",
      type: "major",
      title: "Major Critical Diagnosis",
      text: "The specialist speaks gently across the desk. Treatment starts immediately, requiring weeks of focused recovery away from normal work.",
      weight: 1.0 * risk.multiplier,
      max: 1,
      condition: () => state.day >= 42 && !state.preExisting,
      takafulLesson: { planId: "ci", covered: criticalLesson.coveredText, uncovered: criticalLesson.uncoveredText },
      choices: () => medicalCrisisChoices(ctx, { rawBill: 75000, panelDays: 12, publicDays: 18, healthLoss: 24, critical: true, isEmergency: true, lesson: criticalLesson })
    },

    // --- DENGUE ALERT FOLLOW-THROUGH EVENT ---
    {
      id: "dengue_hotspot_check",
      type: "bad",
      title: "Condo Fogging & Dengue Scare",
      text: "White fogging smoke rolls past the condo corridor at 6 PM. Your building WhatsApp says two units on your floor tested positive for dengue, and your temples have been throbbing since lunch.",
      weight: state.weather === "dengue_alert" ? 8.0 : 0,
      actions: ["shift", "relax", "mamak_supper", "mamak_hangout", "walk", "mall_browse"],
      cooldown: 22,
      max: 2,
      condition: () => state.weather === "dengue_alert" && state.day >= 6,
      takafulLesson: { planId: "medical", covered: dengueAlertLesson.coveredText, uncovered: dengueAlertLesson.uncoveredText },
      choices: () => {
        const hasMed = isCoverActive(state, "medical");
        const clinicFee = Math.round(65 * mode().severity);
        return [
          {
            id: "early_blood_test",
            shield: hasMed,
            label: `🧪 Get a Quick Clinic Combo Test (${fmt(clinicFee)})`,
            meta: `-${fmt(clinicFee)} · +6 Health · -5 Stress · Rules out dengue early`,
            desc: "Check your platelets at the neighbourhood clinic instead of guessing in the dark.",
            resolve: () => {
              const funding = spend(clinicFee, "Dengue NS1 clinic check");
              adjust({ health: 6, stress: -5, happiness: 2 });
              return {
                summary: "Negative on the NS1 strip, just mild dehydration. The doctor hands you ORS packets and tells you to close the balcony sliding door before dusk.",
                impacts: [["Clinic test", -clinicFee, "bad"], ...fundingImpacts(funding), ["Health", 6, "good"]],
                takafulLesson: makeTakafulLesson(state, dengueAlertLesson, hasMed)
              };
            }
          },
          {
            id: "repellent_rest",
            label: "🦟 Buy Repellent, 100Plus & Sleep Early (RM25)",
            meta: "-RM25 · +3 Health · +8 Energy · -3 Stress",
            desc: "Hydrate hard, shut the windows, and monitor your temperature overnight.",
            resolve: () => {
              const funding = spend(25, "Repellent & isotonic drinks");
              adjust({ health: 3, energy: 8, stress: -3 });
              return {
                summary: "Lemon-grass spray everywhere and two litres of water later, the headache fades by morning.",
                impacts: [["Supplies", -25, "bad"], ...fundingImpacts(funding), ["Energy", 8, "good"]],
                takafulLesson: makeTakafulLesson(state, dengueAlertLesson, hasMed)
              };
            }
          },
          {
            id: "ignore_fogging",
            danger: true,
            label: "💻 Ignore It & Keep Grinding (RM0)",
            meta: "RM0 · -8 Health · +6 Stress",
            desc: "Tell yourself it's just KL humidity and push through the evening.",
            resolve: () => {
              adjust({ health: -8, energy: -10, stress: 6 });
              return {
                summary: "You power through the night, though waking up groggy in a hot room makes tomorrow's commute twice as rough.",
                impacts: [["Health", -8, "bad"], ["Stress", 6, "bad"]],
                takafulLesson: makeTakafulLesson(state, dengueAlertLesson, hasMed)
              };
            }
          }
        ];
      }
    },

    // --- LIVELY KL EVERYDAY & STREET DILEMMAS ---
    {
      id: "pasar_malam",
      type: "good",
      title: "Pasar Malam Night",
      text: "Charcoal satay smoke drifts down the road next to sizzling murtabak and fresh mango juice.",
      weight: 5.2,
      actions: ["shift", "relax", "walk", "mamak_supper", "mall_browse"],
      cooldown: 14,
      max: 5,
      choices: () => [
        {
          id: "feast",
          label: "🍢 Feast Like Royalty (RM28)",
          meta: "-RM28 · +10 Happy · -7 Stress · +10 Energy",
          desc: "Satay, apam balik, and cold air tebu on the walk back.",
          resolve: () => {
            const funding = spend(28, "Pasar Malam supper");
            adjust({ happiness: 10, stress: -7, energy: 10 });
            return {
              summary: "Warm peanut sauce and cool night air. Instant mood reset.",
              impacts: [["Pasar Malam", -28, "bad"], ...fundingImpacts(funding)]
            };
          }
        },
        {
          id: "skip_pasar",
          label: "🚶 Walk Past & Protect Bill Day Cash",
          meta: "RM0 · Disciplined",
          desc: "Tough walk past the smoke, though your wallet stays safe.",
          resolve: () => {
            adjust({ stress: 1 });
            return { summary: "Pure willpower. Your 15-day bill buffer stays intact.", impacts: [] };
          }
        }
      ]
    },
    {
      id: "rush_gig",
      type: "good",
      title: "Urgent Agency Rescue Gig",
      text: "A contact's vendor ghosted before a morning pitch. Three focused hours tonight for instant DuitNow cash.",
      weight: 4.5,
      actions: ["shift", "side", "mamak_hangout", "network", "relax"],
      cooldown: 18,
      max: 4,
      condition: () => state.day >= 5,
      choices: () => {
        const pay = Math.round(320 * mode().reward);
        return [
          {
            id: "take_rush",
            label: `💻 Take the Rescue Gig (+${fmt(pay)})`,
            meta: `+${fmt(pay)} · -16 Energy · +6 Stress · +2 Skill`,
            desc: "Crunch tonight and boost your cash before Bill Day.",
            resolve: () => {
              gainCash(pay, "Urgent rescue gig");
              state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + pay;
              adjust({ energy: -16, stress: 6, skill: 2 });
              return {
                summary: "Uploaded at 11:35 PM, DuitNow alert hits two minutes later. Clean hustle.",
                impacts: [["Rescue gig", pay, "good"]]
              };
            }
          },
          {
            id: "decline_rush",
            label: "🧘 Decline & Save Your Energy",
            meta: "-4 Stress · +5 Energy",
            desc: "Keep your week sustainable.",
            resolve: () => {
              adjust({ stress: -4, energy: 5, happiness: 2 });
              return { summary: "They totally get it, and you actually sleep on time.", impacts: [["Stress", -4, "good"]] };
            }
          }
        ];
      }
    },
    {
      id: "monsoon_surge",
      type: "bad",
      title: "KL Downpour & Grab Surge",
      text: "Sheets of rain hammer the LRT walkway. E-hailing surge hits RM36, unless you own a car or sprint through the rain.",
      weight: hasUpgrade(state, "myvi") ? 0 : 4.5,
      actions: ["shift", "overtime", "mamak_hangout", "workout", "walk", "mall_browse"],
      cooldown: 14,
      max: 4,
      choices: () => [
        {
          id: "book_grab",
          label: "🚗 Pay the RM36 Surge Ride",
          meta: "-RM36 · Arrive dry & calm",
          desc: "Skip getting drenched in monsoon traffic.",
          resolve: () => {
            const funding = spend(36, "Monsoon e-hailing");
            adjust({ stress: -2 });
            return {
              summary: "Warm radio tunes and dry shoes while KL traffic turns into a river.",
              impacts: [["Surge ride", -36, "bad"], ...fundingImpacts(funding)]
            };
          }
        },
        {
          id: "brave_rain",
          label: "🌧️ Sprint for the Covered LRT",
          meta: "RM0 · -5 Health · -9 Energy · +4 Stress",
          desc: "Save RM36 and dry your sneakers beside the fan tonight.",
          resolve: () => {
            adjust({ health: -5, energy: -9, stress: 4, happiness: -2 });
            return {
              summary: "Soaked from the knees down, though a hot shower rescues the night.",
              impacts: [["Health", -5, "bad"], ["Energy", -9, "bad"]]
            };
          }
        }
      ]
    },
    {
      id: "laptop",
      type: "bad",
      title: "Laptop Screen Goes Dark",
      text: "Right before a busy week, your laptop fan whines once and shuts off cold.",
      weight: hasUpgrade(state, "laptop") ? 0.8 : 4.0,
      actions: ["side", "shift"],
      cooldown: 50,
      max: 2,
      condition: () => state.day >= 8,
      choices: () => {
        const official = Math.round(920 * mode().severity * neg);
        const plaza = Math.round(380 * mode().severity * neg);
        return [
          {
            id: "official_repair",
            label: `🔧 Authorised Service Centre (${fmt(official)})`,
            meta: `-${fmt(official)} · Clean, lasting fix`,
            desc: neg < 1 ? "Negotiation Mastery knocked 15% off the repair quote." : "Genuine parts and proper warranty.",
            resolve: () => ({
              summary: "Smooth as new, even if the invoice stung before Bill Day.",
              impacts: eventCost(920 * neg, "Laptop repair")
            })
          },
          {
            id: "plaza_fix",
            label: `🛠️ Low Yat Quick Repair (${fmt(plaza)})`,
            meta: `-${fmt(plaza)} · +6 Stress · -8 Energy`,
            desc: "Half the price after careful bargaining.",
            resolve: () => {
              adjust({ stress: 6, energy: -8, happiness: -2 });
              return {
                summary: "Boots up fast again with a slightly louder fan for company.",
                impacts: [...eventCost(380 * neg, "Budget laptop fix"), ["Stress", 6, "bad"]]
              };
            }
          }
        ];
      }
    },
    {
      id: "health_screening",
      type: "good",
      title: "Free LRT Wellness Booth",
      text: "A clinic team set up a free blood-pressure and health check outside the concourse.",
      weight: 4.0,
      actions: ["shift", "walk", "mall_browse", "mamak_supper"],
      cooldown: 24,
      max: 3,
      choices: () => [
        {
          id: "do_checkup",
          label: "🩺 Take the 15-Min Checkup (Free)",
          meta: "+8 Health · -4 Stress · Lowers Risk Meter",
          desc: "Check your vitals and reset your wellness habits.",
          resolve: () => {
            adjust({ health: 8, stress: -4, happiness: 2 });
            return {
              summary: "Good numbers! The nurse gently reminds you iced kopi doesn't count as water.",
              impacts: [["Health", 8, "good"], ["Stress", -4, "good"]]
            };
          }
        },
        {
          id: "skip_checkup",
          label: "🏃 Catch the Next Train",
          meta: "No change",
          desc: "Keep moving with your day.",
          resolve: () => ({ summary: "You slide in just before the LRT doors chime.", impacts: [] })
        }
      ]
    },

    // --- MID & LATE-GAME DAYS 45-90 KL LIFE, CAREER & MONEY CROSSROADS ---
    {
      id: "shalini_headhunter_ping",
      type: "good",
      title: "Shalini's Mid-Quarter Opportunity",
      text: "Shalini, the headhunter from your kopi network, drops a voice note: a KL fintech team needs someone sharp for a paid weekend advisory sprint, or she can put your name forward for a higher-bracket role.",
      weight: 5.5,
      actions: ["shift", "side", "network", "mamak_hangout", "relax"],
      cooldown: 26,
      max: 2,
      condition: () => state.day >= 45,
      choices: () => {
        const skilled = maxSkillRank(state) >= 2;
        const pay = Math.round((skilled ? 780 : 480) * mode().reward);
        return [
          {
            id: "take_advisory",
            shield: skilled,
            label: `💼 Take the Paid Weekend Sprint (+${fmt(pay)})`,
            meta: `+${fmt(pay)} · +10 Career XP · -14 Energy · +5 Stress`,
            desc: skilled ? "Your skill mastery unlocks the senior sprint fee." : "Solid extra cash and a sharp line on your portfolio.",
            resolve: () => {
              gainCash(pay, "Shalini advisory sprint");
              state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + pay;
              adjust({ energy: -14, stress: 5, skill: 2, happiness: 4 }, 10);
              pushMessage?.("Shalini", "Talent Headhunter", "💼", "The hiring lead loved your deck. Anytime you want to test your market rate, ping me.");
              return {
                summary: `Clean sprint, zero fluff, and ${fmt(pay)} lands in your account before Monday morning.`,
                impacts: [["Advisory sprint", pay, "good"], ["Career XP", 10, "good"]]
              };
            }
          },
          {
            id: "coffee_benchmark",
            label: "☕ Meet Shalini for a 1-Hour Market Benchmark (RM20)",
            meta: "-RM20 · +8 Career XP · +5 Bonds · -3 Stress",
            desc: "Skip the weekend grind and find out what people at your level actually earn in KL.",
            resolve: () => {
              const funding = spend(20, "Kopi with Shalini");
              adjust({ bonds: 5, stress: -3, happiness: 4, skill: 2 }, 8);
              return {
                summary: "Knowing the real KL salary band takes half the anxiety out of your next negotiation.",
                impacts: [["Kopi", -20, "bad"], ...fundingImpacts(funding), ["Career XP", 8, "good"]]
              };
            }
          }
        ];
      }
    },
    {
      id: "kl_heatwave_tnb_bill",
      type: "bad",
      title: "KL Heatwave & TNB Bill Shock",
      text: "Two straight weeks of 36°C afternoons turned your room into a toaster. The TNB app notification pops up with a nasty RM310 spike plus a condo maintenance notice.",
      weight: 5.0,
      actions: ["shift", "relax", "sleep", "side", "mall_browse"],
      cooldown: 30,
      max: 2,
      condition: () => state.day >= 46,
      choices: () => {
        const bill = Math.round(310 * mode().severity * neg);
        const smartCost = Math.round(140 * mode().severity);
        return [
          {
            id: "audit_and_split",
            shield: neg < 1,
            label: `🧾 Audit Meter & Negotiate Split (${fmt(smartCost)})`,
            meta: `-${fmt(smartCost)} · -8 Energy · Smart fix`,
            desc: neg < 1 ? "Your Communication skills make sorting out the shared meter painless." : "Check the sub-meter, clean the air-cond filter, and split fairly with the house.",
            resolve: () => {
              const funding = spend(smartCost, "TNB bill after meter audit");
              adjust({ energy: -8, stress: 2, skill: 1 });
              return {
                summary: "Turns out the clogged filter was running the compressor nonstop. One wash and a polite house chat cut the damage in half.",
                impacts: [["Utility share", -smartCost, "bad"], ...fundingImpacts(funding)]
              };
            }
          },
          {
            id: "pay_tnb_full",
            label: `💳 Pay the Full ${fmt(bill)} & Move On`,
            meta: `-${fmt(bill)} · Zero hassle`,
            desc: "Clear it in the app right now so you don't have to argue in the house group chat.",
            resolve: () => {
              const funding = spend(bill, "KL heatwave TNB bill");
              adjust({ stress: 3 });
              return {
                summary: "Paid in ten seconds. Hurts the wallet, saves your evening peace.",
                impacts: [["TNB bill", -bill, "bad"], ...fundingImpacts(funding)]
              };
            }
          }
        ];
      }
    },
    {
      id: "friend_kenduri_invite",
      type: "good",
      title: "Uni Friend's KL Kenduri",
      text: "Your university housemate is getting married at a hall in Damansara this weekend. Half the old gang is flying back, and the group chat is already debating outfits and salam kaut.",
      weight: 5.0,
      actions: ["shift", "relax", "mamak_hangout", "mall_browse", "date"],
      cooldown: 35,
      max: 2,
      condition: () => state.day >= 45,
      choices: () => [
        {
          id: "full_kenduri",
          label: "💐 Show Up Big & Stay for the Whole Reception (RM200)",
          meta: "-RM200 · +12 Bonds · +10 Happy · -6 Stress",
          desc: "Fresh outfit, proper gift envelope, nasi minyak, and catching up with everyone.",
          resolve: () => {
            const funding = spend(200, "Kenduri gift & outfit");
            adjust({ bonds: 12, happiness: 10, stress: -6, energy: -8 });
            return {
              summary: "Two plates of ayam masak merah and four hours of laughing with old friends. Worth every ringgit.",
              impacts: [["Kenduri", -200, "bad"], ...fundingImpacts(funding), ["Bonds", 12, "good"], ["Happy", 10, "good"]]
            };
          }
        },
        {
          id: "sensible_kenduri",
          label: "🤝 Attend Warmly on a Sensible Budget (RM85)",
          meta: "-RM85 · +7 Bonds · +5 Happy",
          desc: "Re-wear your best baju, bring a thoughtful envelope, and keep your budget steady.",
          resolve: () => {
            const funding = spend(85, "Kenduri gift");
            adjust({ bonds: 7, happiness: 5, stress: -3 });
            return {
              summary: "Nobody cared what you wore; they were just glad you showed up. Budget stayed intact too.",
              impacts: [["Kenduri gift", -85, "bad"], ...fundingImpacts(funding), ["Bonds", 7, "good"]]
            };
          }
        },
        {
          id: "duitnow_blessing",
          label: "📱 Send a Warm DuitNow Gift & Rest (RM50)",
          meta: "-RM50 · +3 Bonds · +10 Energy",
          desc: "Send a heartfelt message and transfer while protecting your weekend recovery.",
          resolve: () => {
            const funding = spend(50, "Wedding DuitNow gift");
            adjust({ bonds: 3, energy: 10, stress: -2 });
            return {
              summary: "They replied with a voice note thanking you between photos, and you got a real afternoon nap.",
              impacts: [["Wedding gift", -50, "bad"], ...fundingImpacts(funding), ["Energy", 10, "good"]]
            };
          }
        }
      ]
    },
    {
      id: "late_gastric_flare",
      type: "bad",
      title: "Midnight Gastric & Migraine Crash",
      text: "Weeks of skipped lunches and iced kopi finally stage a revolt. Sharp gastric pain and a pounding migraine hit right before your morning alarm.",
      weight: 4.5 * risk.multiplier,
      actions: ["shift", "overtime", "side", "mamak_supper"],
      cooldown: 32,
      max: 2,
      condition: () => state.day >= 48 && (state.stats.stress >= 50 || state.stats.health <= 72),
      takafulLesson: { planId: "income", covered: gastricLesson.coveredText, uncovered: gastricLesson.uncoveredText },
      choices: () => {
        const list = [];
        if (isCoverActive(state, "income")) {
          const daily = getActiveTier(state, "income").dailyBenefit;
          list.push({
            id: "gastric_income_mc",
            shield: true,
            label: "🛡️ Take 2-Day MC with Income Shield",
            meta: `+${fmt(daily * 2)} recovery pay · +10 Health · -10 Stress`,
            desc: "Proper clinic meds and two guilt-free days of porridge and sleep.",
            resolve: () => {
              const impacts = [];
              const paid = applyIncomeShield(ctx, 2, impacts);
              adjust({ health: 10, energy: 22, stress: -10, happiness: 4 });
              advanceTime(48);
              impacts.push(["Recovery time", "2 days", "good"]);
              return {
                stamp: "COVERED!",
                summary: "Warm bubur ayam, zero Slack notifications, and Income Shield kept your cash flow steady while your stomach calmed down.",
                impacts,
                counterfactual: {
                  tone: "saved",
                  headline: `🛡️ INCOME SHIELD PAID ${fmt(paid)}`,
                  detail: "Rested properly without losing two days of momentum."
                },
                takafulLesson: makeTakafulLesson(state, gastricLesson, true)
              };
            }
          });
        }
        const clinicCost = Math.round(180 * mode().severity);
        list.push({
          id: "private_clinic_gastric",
          label: `🩺 Private Clinic & 1-Day Rest (${fmt(clinicCost)})`,
          meta: `-${fmt(clinicCost)} · +5 Health · -4 Stress · 1d rest`,
          desc: "Get proper gastric meds and a real reset before it turns into an ER visit.",
          resolve: () => {
            const funding = spend(clinicCost, "Private clinic & gastric meds");
            adjust({ health: 5, energy: 12, stress: -4 });
            advanceTime(24);
            return {
              summary: "The doctor writes a prescription and lectures you gently about eating before 2 PM.",
              impacts: [["Clinic & meds", -clinicCost, "bad"], ...fundingImpacts(funding), ["Health", 5, "good"]],
              takafulLesson: makeTakafulLesson(state, gastricLesson, false)
            };
          }
        });
        list.push({
          id: "gaviscon_grind",
          danger: true,
          label: "💊 Antacid Sachet & Power Through (RM18)",
          meta: "-RM18 · -8 Health · -12 Energy · +8 Stress",
          desc: "Cheap today, rough on your body.",
          resolve: () => {
            spend(18, "Pharmacy antacid");
            adjust({ health: -8, energy: -12, stress: 8, happiness: -3 });
            return {
              summary: "Minty chalk gets you through the afternoon, though your stomach clearly remembers the betrayal.",
              impacts: [["Pharmacy", -18, "bad"], ["Health", -8, "bad"]],
              takafulLesson: makeTakafulLesson(state, gastricLesson, false)
            };
          }
        });
        return list;
      }
    },
    {
      id: "roaster_weekend_sprint",
      type: "good",
      title: "Indie KL Roaster Launch Sprint",
      text: "A small specialty coffee roaster in PJ needs fast help before their weekend pop-up. Good pay, fun crowd, and free cold brew.",
      weight: 4.8,
      actions: ["shift", "side", "mamak_hangout", "mall_browse", "walk"],
      cooldown: 28,
      max: 2,
      condition: () => state.day >= 52,
      choices: () => {
        const pay = Math.round(450 * mode().reward);
        return [
          {
            id: "do_roaster_sprint",
            label: `☕ Run the Launch Sprint (+${fmt(pay)})`,
            meta: `+${fmt(pay)} · +3 Skill · -14 Energy · +4 Happy`,
            desc: "Fun late-quarter cash boost with real creative energy.",
            resolve: () => {
              gainCash(pay, "Indie roaster sprint");
              state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + pay;
              adjust({ skill: 3, energy: -14, happiness: 4, stress: 3 }, 6);
              return {
                summary: `Pop-up sold out by 3 PM. You head home with ${fmt(pay)} and a free bag of single-origin beans.`,
                impacts: [["Launch sprint", pay, "good"], ["Skill", 3, "good"]]
              };
            }
          },
          {
            id: "pass_roaster_lead",
            label: "🤝 Refer a Friend Who Needs the Work",
            meta: "+9 Bonds · +6 Happy · -4 Stress",
            desc: "Keep your weekend free and earn serious goodwill in your circle.",
            resolve: () => {
              adjust({ bonds: 9, happiness: 6, stress: -4 });
              return {
                summary: "Your friend lands the gig and buys you dinner next week. Good karma travels fast in KL.",
                impacts: [["Bonds", 9, "good"], ["Happy", 6, "good"]]
              };
            }
          }
        ];
      }
    },
    {
      id: "tax_relief_receipts",
      type: "good",
      title: "LHDN Relief & Receipt Check-In",
      text: "A friend posts a reminder about lifestyle, upskilling, and medical Takaful tax relief. Your email inbox is a jungle of PDF receipts, but sorting them tonight could bring real money back.",
      weight: 4.5,
      actions: ["relax", "shift", "side", "study"],
      cooldown: 40,
      max: 1,
      condition: () => state.day >= 55,
      choices: () => {
        const hasAnyCover = isCoverActive(state, "medical") || isCoverActive(state, "ci") || isCoverActive(state, "income");
        const rebate = Math.round((hasAnyCover ? 340 : 180) * mode().reward);
        return [
          {
            id: "file_receipts",
            shield: hasAnyCover,
            label: `🗂️ Organise Receipts & Claim Relief (+${fmt(rebate)})`,
            meta: `+${fmt(rebate)} rebate · -8 Energy · +3 Skill${hasAnyCover ? " · Takaful relief boosted!" : ""}`,
            desc: hasAnyCover
              ? "Your active Takaful certificates plus course/book receipts qualify for a juicy LHDN relief bump."
              : "Claim your lifestyle & course receipts for a tidy refund.",
            resolve: () => {
              gainCash(rebate, "Tax relief refund");
              adjust({ energy: -8, skill: 3, happiness: 5, stress: -3 });
              return {
                summary: hasAnyCover
                  ? `Ninety minutes of folder-sorting paid off: ${fmt(rebate)} back, boosted by your Takaful tax relief.`
                  : `Ninety minutes of inbox archaeology paid off: ${fmt(rebate)} back in your pocket.`,
                impacts: [["Tax relief", rebate, "good"], ["Skill", 3, "good"]]
              };
            }
          },
          {
            id: "skip_receipts",
            label: "😴 Leave It for Future You",
            meta: "+6 Energy · -2 Stress",
            desc: "Zero spreadsheets tonight.",
            resolve: () => {
              adjust({ energy: 6, stress: -2 });
              return { summary: "You close the laptop and watch two episodes guilt-free.", impacts: [["Energy", 6, "good"]] };
            }
          }
        ];
      }
    },

    {
      id: "bonus",
      type: "good",
      title: "Spot Team Bonus",
      text: "Your team wrapped a messy client delivery early and management drops a thank-you bonus.",
      weight: 4.2,
      actions: ["shift", "overtime"],
      cooldown: 28,
      max: 3,
      effect: () => {
        const n = Math.round(350 * mode().reward);
        gainCash(n, "Spot bonus");
        return [["Bonus cash", n, "good"]];
      }
    },
    {
      id: "meeting",
      type: "good",
      title: "Long Sync Cancelled",
      text: "A two-hour meeting vanishes off the calendar. Rare quiet focus time.",
      weight: 5.0,
      actions: ["shift"],
      cooldown: 10,
      max: 5,
      effect: () => {
        adjust({ energy: 14, stress: -6, happiness: 3 });
        return [["Energy", 14, "good"], ["Stress", -6, "good"]];
      }
    },
    {
      id: "friendfood",
      type: "good",
      title: "Ibu Leha Drops Off Kuih",
      text: "Ibu Leha sends over warm curry puffs and kuih seri muka from Klang via your cousin.",
      weight: 4.5,
      actions: ["shift", "side", "relax"],
      cooldown: 16,
      max: 5,
      condition: () => state.stats.bonds >= 40,
      effect: () => {
        adjust({ energy: 12, happiness: 6, bonds: 2 });
        return [["Energy", 12, "good"], ["Happy", 6, "good"]];
      }
    },
    {
      id: "marketup",
      type: "good",
      title: "Portfolio Rally",
      text: "Your investments post a strong green week.",
      weight: 3.5,
      cooldown: 12,
      max: 10,
      condition: () => state.investments >= 400,
      effect: () => {
        const rate = skillRank(state, "finance") >= 2 ? 0.075 : 0.055;
        const n = state.investments * rate;
        state.investments += n;
        state.totals.investmentGains += n;
        return [["Investment gain", n, "good"]];
      }
    },
    {
      id: "marketdown",
      type: "bad",
      title: "Market Dip",
      text: "Headlines rattle global stocks and your portfolio dips red.",
      weight: 3.0,
      cooldown: 12,
      max: 10,
      condition: () => state.investments >= 400,
      effect: () => {
        const rate = skillRank(state, "finance") >= 2 ? 0.04 : 0.065;
        const n = state.investments * rate;
        state.investments -= n;
        state.totals.investmentGains -= n;
        return [["Investment dip", -n, "bad"]];
      }
    }
  ];
}
