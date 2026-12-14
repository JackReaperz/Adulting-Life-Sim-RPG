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
 * - Critical Illness triggers RM100,000 Lump Sum + Waiver of Contribution (RM0/mo ongoing)!
 */
function medicalCrisisChoices(ctx, { rawBill, panelDays, publicDays, healthLoss, critical = false, isEmergency = false }) {
  const { state, mode, spend, gainCash, adjust, advanceTime, fundingImpacts, addLedger, pushMessage } = ctx;
  const scaledBill = Math.round(rawBill * mode().severity);
  const hasComp = isCoverActive(state, "medical") && state.coverTier?.medical === "comprehensive";
  const thiruFast = confidantRank(state, "thiru") >= 4 ? 1 : 0;
  const fastDays = Math.max(1, (hasComp ? Math.max(2, panelDays - 1) : panelDays) - thiruFast);
  const claim = calculateMedicalClaim(state, scaledBill, fastDays, isEmergency);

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
                text: "Your RM100,000 Critical Illness lump sum arrived AND Waiver of Contribution just dropped all ongoing Takaful contributions to RM0/mo while keeping full protection live."
              };
            }
          } else {
            impacts.push(["Critical Illness", isCoverPending(state, "ci") ? "Waiting period active" : "No CI cover", "bad"]);
          }
        }

        const incomePaid = applyIncomeShield(ctx, fastDays, impacts);
        if (incomePaid > 0) unlockLesson("income_courage");
        adjust({ health: -Math.round(healthLoss * 0.6), energy: -18, stress: Math.max(0, 5 - (thiruFast ? 5 : 0)), happiness: -2 });
        advanceTime(fastDays * 24);
        impacts.push(["Recovery time", `${fastDays} days`, "bad"]);

        pushMessage?.(
          "Thiru",
          "Risk Planner",
          "🛡️",
          `Guarantee Letter cleared! Glad you're resting okay. Don't look at work emails until the doctor signs you off.`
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

        return {
          stamp,
          summary: "Thiru cleared your Guarantee Letter before you even reached the ward. You spent quiet days healing instead of calculating emergency loans.",
          impacts,
          surpriseBanner,
          counterfactual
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

        return {
          summary: capHit
            ? `Your company medical card stopped hard at ${fmt(claim.employerPaid)}. Discharge day came with a ${fmt(claim.outOfPocket)} bill in your name.`
            : "Your company card handled this round, though HR's cap won't survive a bigger surgery.",
          impacts,
          counterfactual
        };
      }
    });
  }

  // Public Hospital option
  const publicFee = Math.round((critical ? 900 : 100) * mode().severity);
  choices.push({
    id: "public_ward",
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
        counterfactual
      };
    }
  });

  // Private Out-of-Pocket for Freelancers / Uninsured
  if (!claim.personalActive && !claim.employerOnly) {
    choices.push({
      id: "private_oop",
      danger: true,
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
          counterfactual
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
        text: "Pei Shan from the next desk had sudden appendectomy surgery. The studio card hit its RM8,000 cap halfway through, leaving her with a RM12,700 balance. She forces a weak grin when you bring warm Milo.",
        choices: () => [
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
              pushMessage?.("Pei Shan", "Senior Colleague", "🐈", "Seriously Aina, go talk to Thiru at GoodPartner. Company cards sound great until surgery hits RM20k.");
              return {
                summary: "Walking past the hospital billing desk into the humid KL evening, that RM12,700 gap lingers all the way home.",
                impacts: [["Helped Pei Shan", -200, "bad"], ...fundingImpacts(funding), ["Bonds", 10, "good"]]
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
                impacts: [["Snacks", -35, "bad"], ["Bonds", 5, "good"]]
              };
            }
          }
        ]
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
          if (isCoverActive(state, "income")) {
            list.push({
              id: "hibah_calm",
              shield: true,
              label: "🛡️ Cover RM600 & Share Your Hibah Safety Plan",
              meta: "-RM600 · +10 Bonds · -5 Stress",
              desc: "With Income Shield & Hibah active, helping out doesn't put your own survival on a knife edge.",
              resolve: () => {
                state.storyChoices.ch2 = "protected";
                const funding = spend(600, "Family car gearbox share");
                adjust({ bonds: 10, stress: -5, happiness: 5 });
                pushMessage?.("Ibu Leha", "Family Anchor", "❤️", "Thank you Hakim. Hearing you took proper protection for yourself means a lot to Ibu.");
                return {
                  summary: "Ibu Leha insists your younger brother splits the rest. You end the call calm for once.",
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
        title: "Klang Valley Hub Review",
        minDay: 64,
        maxDay: 80,
        text: "Encik Razak invites you into the glass conference room. They are expanding operations and looking for someone steady to step up.",
        choices: () => {
          const ready = maxSkillRank(state) >= 2 || state.careerLevel >= 2;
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
 * V1.1 Randomized KL Event & Dilemma Pool (LIAM/MTA Realistic Hospital Pricing!).
 */
export function buildEvents(ctx) {
  const { state, mode, adjust, gainCash, spend, advanceTime, eventCost, fundingImpacts } = ctx;
  const risk = computeRiskProfile(state);
  const neg = negotiationFactor(state);

  return [
    // --- REAL LIAM/MTA HOSPITAL & ACCIDENT ESCALATION LADDER ---
    {
      id: "dengue",
      type: "major",
      title: "Dengue Fever Ward Stay",
      text: "Three days of aching joints weren't office fatigue. Blood tests show dropping platelets and the doctor orders a 3-day inpatient drip.",
      weight: (state.weather === "dengue_alert" ? 6.5 : 3.8) * risk.multiplier,
      actions: ["shift", "mamak_supper", "mamak_hangout", "date", "relax"],
      cooldown: 55,
      max: 2,
      condition: () => state.day >= 11,
      choices: () => medicalCrisisChoices(ctx, { rawBill: 6500, panelDays: 3, publicDays: 5, healthLoss: 10, isEmergency: false })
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
      choices: () => medicalCrisisChoices(ctx, { rawBill: 8200, panelDays: 4, publicDays: 6, healthLoss: 15, isEmergency: true })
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
      choices: () => medicalCrisisChoices(ctx, { rawBill: 20700, panelDays: 3, publicDays: 6, healthLoss: 14, isEmergency: true })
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
                }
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
              impacts: [["Physiotherapy", -physioCost, "bad"], ...fundingImpacts(funding)]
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
              impacts: [["Pharmacy", -30, "bad"], ["Health", -10, "bad"]]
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
      choices: () => medicalCrisisChoices(ctx, { rawBill: 75000, panelDays: 12, publicDays: 18, healthLoss: 24, critical: true, isEmergency: true })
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
