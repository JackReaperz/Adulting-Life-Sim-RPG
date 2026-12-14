// Adulting V2 Drop B: 5 Diverse Malaysian Confidants (Ranks 1 to 5)
// Pei Shan, Puan Zaleha ("Ibu Leha"), Thiru (Thirumaran), Abang Rigin, Tessa De Cruz.
// Zero em dashes.

export const CONFIDANT_XP_THRESHOLDS = [0, 20, 45, 75, 110, 150];

export const CONFIDANTS = [
  {
    id: "peishan",
    name: "Pei Shan",
    shortName: "Pei Shan",
    age: 31,
    role: "Senior Colleague",
    origin: "Penang · Lives in Cheras",
    avatar: "🐈",
    accent: "teal",
    where: "Workplace & Mamak",
    bio: "Dry humour, survived one ugly agency burnout, and keeps a rescue cat named Teh O. Teaches you how to protect your time and negotiate without shaking.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Coffee Check-in",
        perkDesc: "Workplace shifts feel calmer (-2 extra Stress on weekday shifts).",
        sceneTitle: "5:52 PM at the Pantry",
        sceneText: "Pei Shan slides a paper cup of kopi o across the counter. 'Stop fixing fonts at 6 PM. Nobody remembers who stayed late, only who shipped clean work.'",
        chatText: "Hey, don't stay past 6 tonight. Go eat something that isn't from a vending machine."
      },
      {
        rank: 2,
        perkTitle: "Shift Cover",
        perkDesc: "Once per 15-day cycle, Pei Shan can cover a weekday shift when you're drained (keeps payday safe, 0 Energy).",
        sceneTitle: "Covering the Desk",
        sceneText: "'I burnt out at 27 because I thought taking MC meant failing,' Pei Shan says quietly. 'If you hit a wall this month, ping me. I'll cover one handover for you.'",
        chatText: "Anytime you're wiped out on a weekday, use my Shift Cover at the office. I've got your back."
      },
      {
        rank: 3,
        perkTitle: "Insider Coaching",
        perkDesc: "+10% Promotion & Interview odds. Her studio pass now hangs in your room.",
        sceneTitle: "Rehearsing the Ask",
        sceneText: "Over char kway teow, Pei Shan edits your salary pitch line by line. 'Never say you hope they consider you. Show the revenue you protected.'",
        chatText: "Left you my spare studio guest pass as a lucky charm. Pitch like you belong in the room."
      },
      {
        rank: 4,
        perkTitle: "Bridge Loan",
        perkDesc: "In a tight 15-day bill crunch, borrow RM500 interest-free from Pei Shan (repaid next cycle).",
        sceneTitle: "No-Judgement Backup",
        sceneText: "'KL rent doesn't wait for late invoices,' she shrugs. 'If Bill Day ever corners you, tell me before you look at any shady flyer. RM500, zero interest.'",
        chatText: "If Bill Day ever gets scary, tap my RM500 bridge loan in the envelope. Pay me back next cycle."
      },
      {
        rank: 5,
        perkTitle: "Mentor's Recommendation",
        perkDesc: "Permanent +RM200/mo salary (or +RM25/project) & unlocks the Mentor bond ending.",
        sceneTitle: "The Real Circle",
        sceneText: "Pei Shan introduces you to two creative directors over supper. 'You earned this seat yourself. Just promise you'll pass it to the next rookie.'",
        chatText: "Both directors asked for your number. Proud of how far you've come this quarter."
      }
    ]
  },
  {
    id: "ibuleha",
    name: "Puan Zaleha",
    shortName: "Ibu Leha",
    age: 56,
    role: "Family Anchor",
    origin: "Klang · Retired Clerk & Kuih Seller",
    avatar: "❤️",
    accent: "amber",
    where: "Phone & Home",
    bio: "Raised three kids on a clerk's pay after a family hospital bill drained their savings years ago. She worries loudly because she remembers what being unprotected costs.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Sunday Video Call",
        perkDesc: "Calling Ibu Leha at Home restores extra calm (-5 Stress, +4 Bonds).",
        sceneTitle: "Ceiling Fan & Kuih Seri Muka",
        sceneText: "Ibu Leha tilts the phone camera toward a tray of fresh pandan kuih. 'Your face looks thinner lah. Drink warm water, don't only drink iced coffee.'",
        chatText: "Good to see your face on video today. Call Ibu whenever KL feels too noisy."
      },
      {
        rank: 2,
        perkTitle: "Tupperware Lauk Drop",
        perkDesc: "-RM5/day permanent daily living cost. Her tupperware stack now sits in your room.",
        sceneTitle: "Frozen Rendang by LRT",
        sceneText: "She hands you four labelled containers at Klang Sentral. 'Return the Tupperware, ya! Not the lid only, both pieces.'",
        chatText: "Heat the sambal slowly. That's at least five lunches saved this week!"
      },
      {
        rank: 3,
        perkTitle: "Heartfelt Allowance",
        perkDesc: "Sending Ibu Leha's 15-day allowance gives +8 Happy and -6 Stress.",
        sceneTitle: "The Receipt She Keeps",
        sceneText: "'I don't need much,' Ibu Leha smiles softly. 'Knowing you're standing on your own feet in KL is already enough.'",
        chatText: "Got your transfer. Bought fresh pandan leaves and kept the rest in Tabung Haji."
      },
      {
        rank: 4,
        perkTitle: "Family Calm",
        perkDesc: "Lowers Stress on family crises and softens unexpected household costs.",
        sceneTitle: "Why She Worried",
        sceneText: "She finally tells you about the year your father's ward bill wiped out two years of savings. 'That's why Ibu nagged about protection. I never want you to feel that panic.'",
        chatText: "Thank you for listening today. Seeing your real plan makes Ibu sleep easy."
      },
      {
        rank: 5,
        perkTitle: "Ibu's Blessing",
        perkDesc: "Daily -2 Stress cushion & unlocks the Shared Future family ending branch.",
        sceneTitle: "Proud of Who You Became",
        sceneText: "Ibu Leha packs an extra box of kuih for your friends in KL. 'Go build your life, nak. Whatever happens, this door is always open.'",
        chatText: "Ibu bragged about you to Mak Cik Timah this morning. Don't get a big head, okay?"
      }
    ]
  },
  {
    id: "thiru",
    name: "Thirumaran",
    shortName: "Thiru",
    age: 38,
    role: "Risk Planner",
    origin: "Ipoh · Ex-Hospital Billing Clerk",
    avatar: "🛡️",
    accent: "mint",
    where: "GoodPartner Takaful & Mamak",
    bio: "Used to work at a private hospital billing counter and got tired of watching 25-year-olds cry over RM20,000 discharge slips. Wears a faded polo and tells you when you don't need a plan.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Transparent Risk Math",
        perkDesc: "Reveals exact crisis % & habit triggers inside the Risk Meter.",
        sceneTitle: "Kopi O Kosong, No Sales Pitch",
        sceneText: "Thiru flips a napkin over and draws two boxes. 'Don't buy plans out of fear. Look at your company cap, your savings, and the one bill that would break you.'",
        chatText: "I unlocked the full risk breakdown on your tracker. Numbers beat guesswork every time."
      },
      {
        rank: 2,
        perkTitle: "Clean Underwriting",
        perkDesc: "New Takaful plans activate in 4 days instead of 7.",
        sceneTitle: "No Fine-Print Surprises",
        sceneText: "'Half the people who hate insurance never had anyone explain waiting periods honestly,' Thiru says. 'Let's keep your paperwork spotless so approvals move fast.'",
        chatText: "Your profile is pre-verified now. Any new Takaful plan clears in 4 days instead of 7."
      },
      {
        rank: 3,
        perkTitle: "Preventive Habit",
        perkDesc: "-10% baseline Life Risk score permanently.",
        sceneTitle: "The Billing Desk Story",
        sceneText: "Thiru talks about a 24-year-old designer who ignored fever for four days before dengue hit. 'Prevention is the cheapest policy in Malaysia. Sleep and hydrate.'",
        chatText: "Good habits drop your real risk more than any brochure. Keep Health above 50."
      },
      {
        rank: 4,
        perkTitle: "Fast-Track Guarantee Letter",
        perkDesc: "Private hospital stays take 1 fewer day & add -5 less Stress on claims.",
        sceneTitle: "Direct Hospital Line",
        sceneText: "'When a Guarantee Letter stalls at 2 AM, people panic,' Thiru says, tapping his phone. 'You've got my direct number. I chase the ward desk so you just rest.'",
        chatText: "My direct GL hotline is on your card now. Faster discharge, less ward stress."
      },
      {
        rank: 5,
        perkTitle: "Tabarru' Insider",
        perkDesc: "+25% Tabarru' Surplus cashback every 45 days.",
        sceneTitle: "Shared Shield",
        sceneText: "'Takaful works because everyone chips into one shared pool,' Thiru grins. 'When the community stays healthy, the surplus comes right back to you.'",
        chatText: "Your risk literacy is sharper than half my senior clients. Respect."
      }
    ]
  },
  {
    id: "rigin",
    name: "Abang Rigin",
    shortName: "Abang Rigin",
    age: 47,
    role: "24h Mamak Co-Owner",
    origin: "Kota Kinabalu · 20 Years in KL",
    avatar: "🍜",
    accent: "amber",
    where: "Restoran Mamak",
    bio: "Kadazan-Dusun co-owner of the 24-hour corner stall by the LRT. Knows every rider, startup founder, and agency producer who eats under his awning after 10 PM.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Regular's Price",
        perkDesc: "25% off Mamak meals, lepak sessions, and teh tarik.",
        sceneTitle: "Table Four by the Fan",
        sceneText: "Abang Rigin waves off your extra coins. 'Aiyo, you sit here every week already. Regular's rate for you, bos. Extra kuah banjir on the house.'",
        chatText: "Table four always got space for you. Regular's price from today onwards!"
      },
      {
        rank: 2,
        perkTitle: "Notebook Tab",
        perkDesc: "Eat at Restoran Mamak even at RM0 cash (settles cleanly on next Bill Day).",
        sceneTitle: "The Red-Spine Ledger",
        sceneText: "He taps a worn red notebook behind the counter. 'Before payday, everybody gets tight. Eat first, write your name, settle when salary lands. Nobody goes hungry here.'",
        chatText: "Cash tight before payday? Just eat and put it in my red book. Settle on Bill Day."
      },
      {
        rank: 3,
        perkTitle: "Midnight Word-of-Mouth",
        perkDesc: "Mamak Lepak surprise freelance lead chance jumps from 25% to 45%.",
        sceneTitle: "Who Eats at 11 PM",
        sceneText: "'You see that guy eating tosai? Runs a boutique agency in Bangsar,' Abang Rigin winks. 'Sit nicely, I'll introduce you when he pays.'",
        chatText: "Keep dropping by at night. Half my regulars are always hunting for reliable freelancers."
      },
      {
        rank: 4,
        perkTitle: "Hot Corner Intro",
        perkDesc: "Chatting with Night Regulars grants 2 Inspired charges at once + +5% freelance pay.",
        sceneTitle: "The Kitchen Fire Story",
        sceneText: "Abang Rigin points to a small fire extinguisher by the grill. 'Ten years ago a grease fire nearly closed us. Good friends and proper cover saved the shop.'",
        chatText: "My regulars ask for you by name now. Every night chat gives double Inspired sparks!"
      },
      {
        rank: 5,
        perkTitle: "Corner Table Legend",
        perkDesc: "Bonus +RM200 gig referrals on Abang Rigin's Daily Intents.",
        sceneTitle: "KL Family",
        sceneText: "He pours two frothy teh tarik without asking. 'You came into this city quiet, now half the street knows your work. Proud of you, dik.'",
        chatText: "Whenever you make it big, don't forget where you ate roti banjir at midnight!"
      }
    ]
  },
  {
    id: "tessa",
    name: "Tessa De Cruz",
    shortName: "Tessa",
    age: 26,
    role: "Drafter & Ceramicist",
    origin: "Melaka · Rents in Bangsar South",
    avatar: "🏺",
    accent: "violet",
    where: "Mamak, Mall & Dates",
    bio: "Melaka Serani architectural drafter by day, handmade mug seller at Saturday pasar malam. Values people who actually show up without flaking.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Rainy-Day Coffee",
        perkDesc: "Monsoon weather gives +5 Happy when unwinding or eating out.",
        sceneTitle: "Shared Table in a Downpour",
        sceneText: "Rain hammers the awning while Tessa dries a cardboard box of glazed mugs. 'Thanks for sharing the table. KL monsoon makes strangers fast friends.'",
        chatText: "Still laughing about how soaked we got. Next rainy night, coffee's on me."
      },
      {
        rank: 2,
        perkTitle: "Split-Bill Dates",
        perkDesc: "Dates cost 25% less and relieve extra Stress (-5 Stress).",
        sceneTitle: "Packing Up the Pasar Malam",
        sceneText: "You help her wrap the last six mugs before the rain hits. 'Rule one with me: we split bills fairly so nobody secretly stresses over rent.'",
        chatText: "You actually showed up on time. Rare species in KL! Let's keep splitting bills cleanly."
      },
      {
        rank: 3,
        perkTitle: "Creative Spark",
        perkDesc: "+4 Happy on skill sessions & freelance wins. Her handmade mug sits in your room.",
        sceneTitle: "The Crooked Teal Mug",
        sceneText: "Tessa hands you a speckled ceramic mug. 'Slightly crooked handle, so I couldn't sell it. Keep it on your desk when work gets loud.'",
        chatText: "Put that crooked mug on your desk. Every time you finish a gig, you'll smile."
      },
      {
        rank: 4,
        perkTitle: "Steady Anchor",
        perkDesc: "Frazzled stress penalty on freelance & promotions is cut in half.",
        sceneTitle: "Honest Money Talk",
        sceneText: "Over late-night kopi by the river, you both compare real rent numbers and debt plans. No flexing, no pretending. Your chest feels ten kilos lighter.",
        chatText: "Talking honestly about money felt weirdly romantic. You've got a good head on you."
      },
      {
        rank: 5,
        perkTitle: "Shared Future",
        perkDesc: "Studio rent drops by RM300/mo (shared lease option) & unlocks the Shared Future ending.",
        sceneTitle: "Keys & Clay Dust",
        sceneText: "Tessa grins across the table. 'Whether we're partners or best allies in this wild city, I'm glad we're building our KL chapters side by side.'",
        chatText: "If you ever upgrade to a studio, say the word. Splitting rent beats paying solo!"
      }
    ]
  }
];

export function freshConfidants() {
  const map = {};
  for (const c of CONFIDANTS) map[c.id] = { xp: 0, rank: 0, shiftCoverCycle: -1 };
  return map;
}

export function ensureConfidants(state) {
  if (!state.confidants) state.confidants = freshConfidants();
  for (const c of CONFIDANTS) {
    if (!state.confidants[c.id]) state.confidants[c.id] = { xp: 0, rank: 0, shiftCoverCycle: -1 };
  }
  return state.confidants;
}

export function confidantRank(state, id) {
  return state?.confidants?.[id]?.rank || 0;
}

export function confidantXP(state, id) {
  return state?.confidants?.[id]?.xp || 0;
}

export function nextRankThreshold(rank) {
  return CONFIDANT_XP_THRESHOLDS[Math.min(5, rank + 1)] || 150;
}

export function getConfidantDef(id) {
  return CONFIDANTS.find(c => c.id === id) || CONFIDANTS[0];
}

export function maxConfidantRank(state) {
  const map = ensureConfidants(state);
  return Math.max(0, ...Object.values(map).map(x => x.rank || 0));
}

export function topConfidant(state) {
  const map = ensureConfidants(state);
  let best = CONFIDANTS[0];
  let bestScore = -1;
  for (const c of CONFIDANTS) {
    const score = (map[c.id].rank || 0) * 1000 + (map[c.id].xp || 0);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return { def: best, rank: map[best.id].rank || 0, xp: map[best.id].xp || 0 };
}

/**
 * Adds Confidant XP (respecting Mamak Diplomat trait +25%).
 * Returns rank-up object { confidant, rankDef } if a new rank was reached, else null.
 */
export function addConfidantXP(state, id, amount) {
  const map = ensureConfidants(state);
  const slot = map[id];
  if (!slot || slot.rank >= 5) return null;
  const mult = state.startingTrait === "mamak_diplomat" ? 1.25 : 1;
  slot.xp += Math.round(amount * mult);
  const need = nextRankThreshold(slot.rank);
  if (slot.xp >= need && slot.rank < 5) {
    slot.rank++;
    const def = getConfidantDef(id);
    const rankDef = def.ranks[slot.rank - 1];
    return { confidant: def, rankDef, newRank: slot.rank };
  }
  return null;
}

export function canUseShiftCover(state) {
  if (confidantRank(state, "peishan") < 2) return false;
  const cycle = Math.floor((Math.max(1, state.totalDays) - 1) / 15);
  return (state.confidants.peishan.shiftCoverCycle ?? -1) !== cycle;
}

export function markShiftCoverUsed(state) {
  ensureConfidants(state);
  state.confidants.peishan.shiftCoverCycle = Math.floor((Math.max(1, state.totalDays) - 1) / 15);
}
