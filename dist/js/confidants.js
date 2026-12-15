// Adulting LifeSim RPG: 5 Diverse Malaysian Confidants (Ranks 1 to 5) + Rotating Time-Aware Dialogue Pools
// Pei Shan, Puan Zaleha ("Ibu Leha"), Firdaus ("Daus", internal key "thiru"), Abang Rigin, Tessa De Cruz.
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
    bio: "Dry humour, survived one ugly agency burnout at 27, and answers to a rescue cat named Teh O. She knows when to grind, when to log off at 6 PM sharp, and how to ask for a raise without your voice shaking.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Pantry Coffee Check-in",
        perkDesc: "Weekday shifts feel calmer (-2 Stress per shift) now that someone actually checks if you ate lunch.",
        sceneTitle: "5:52 PM at the Pantry",
        sceneText: "Pei Shan slides a paper cup of kopi o across the counter. 'Stop nudging pixels at 6 PM. Nobody remembers who stayed late, only who shipped clean work without burning out.'",
        chatText: "Don't stay past 6 tonight. Go eat real rice, not vending machine biscuits."
      },
      {
        rank: 2,
        perkTitle: "Shift Cover",
        perkDesc: "Once every 15-day cycle, Pei Shan can cover a weekday shift when you're wiped out (0 Energy, payday stays safe).",
        sceneTitle: "Covering the Desk",
        sceneText: "'I crashed at 27 because I thought resting meant failing,' Pei Shan says quietly. 'If you hit a wall this cycle, ping me. I'll hold down one handover for you.'",
        chatText: "If a weekday hits like a truck, tap my Shift Cover at the office. I've got your desk."
      },
      {
        rank: 3,
        perkTitle: "Insider Coaching",
        perkDesc: "+10% Promotion and Interview odds from her blunt salary rehearsals. Her spare studio pass now hangs in your room.",
        sceneTitle: "Rehearsing the Ask",
        sceneText: "Over char kway teow in Cheras, Pei Shan redlines your promotion pitch. 'Never say you hope they consider you. Show them the fires you quietly put out.'",
        chatText: "Left you my spare studio guest pass as a lucky charm. Walk into that review like you own the deck."
      },
      {
        rank: 4,
        perkTitle: "No-Judgement Bridge Loan",
        perkDesc: "Cornered on Bill Day? Borrow RM500 interest-free from Pei Shan and settle it next cycle.",
        sceneTitle: "Real Backup",
        sceneText: "'KL rent doesn't wait for slow clients,' she shrugs. 'If Bill Day ever corners you, text me before you even glance at those lamppost loan flyers. RM500, zero interest.'",
        chatText: "If Bill Day ever gets tight, my RM500 bridge loan is right there in your settlement envelope."
      },
      {
        rank: 5,
        perkTitle: "Mentor's Recommendation",
        perkDesc: "Permanent +RM200/mo salary (or +RM25/project) through her studio circle, plus unlocks the Mentor bond ending.",
        sceneTitle: "The Real Circle",
        sceneText: "Pei Shan introduces you to two creative directors over late supper. 'You earned this seat yourself. Just promise you'll pull up the next rookie when it's your turn.'",
        chatText: "Both directors asked for your portfolio before the teh tarik even cooled. Proud of you."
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
    bio: "Raised three kids on a clerk's salary after an uninsured hospital bill wiped out the family savings years ago. She nags loudly because she remembers what being caught unprotected feels like.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Sunday Video Call",
        perkDesc: "Calling Ibu Leha from Home calms the KL noise (-5 extra Stress, +4 Bonds).",
        sceneTitle: "Ceiling Fan & Kuih Seri Muka",
        sceneText: "Ibu Leha tilts her phone camera toward a fresh tray of pandan kuih. 'Your cheeks look thinner lah. Drink warm water, don't survive on iced kopi only.'",
        chatText: "Good to see your face today. Call Ibu whenever KL feels too loud."
      },
      {
        rank: 2,
        perkTitle: "Tupperware Lauk Drop",
        perkDesc: "Cuts daily living costs by RM5/day permanently. Her labelled Tupperware stack now sits proudly in your room.",
        sceneTitle: "Frozen Rendang by LRT",
        sceneText: "She passes you four neatly taped containers at Klang Sentral. 'Return the Tupperware, ya! Not just the lid, both pieces. Ibu counts them.'",
        chatText: "Heat the sambal on low fire. That's five lunches sorted so you stop paying RM22 for sad mall salads."
      },
      {
        rank: 3,
        perkTitle: "Heartfelt Allowance",
        perkDesc: "Sending Ibu Leha's 15-day allowance lifts your mood (+8 Happy, -6 Stress) knowing home is taken care of.",
        sceneTitle: "The Receipt She Keeps",
        sceneText: "'I don't need much,' Ibu Leha smiles softly. 'Just seeing you stand steady on your own two feet in KL is already the best news.'",
        chatText: "Got your transfer, nak. Bought fresh pandan leaves and put the rest straight into Tabung Haji."
      },
      {
        rank: 4,
        perkTitle: "Family Calm",
        perkDesc: "Takes the sting out of family emergencies and keeps household stress from spiralling.",
        sceneTitle: "Why She Worried",
        sceneText: "She finally tells you about the year Ayah's ward bill erased two years of savings in one weekend. 'That's why Ibu nagged about protection. I never want you staring at a bill like that.'",
        chatText: "Thanks for listening today. Knowing you have a real safety net lets Ibu sleep properly."
      },
      {
        rank: 5,
        perkTitle: "Ibu's Blessing",
        perkDesc: "Daily -2 Stress cushion from real peace of mind, plus unlocks the Shared Future family ending branch.",
        sceneTitle: "Proud of Who You Became",
        sceneText: "Ibu Leha packs an extra box of kuih for your KL friends. 'Go build your life, nak. Whatever happens out there, this door in Klang is always open.'",
        chatText: "Ibu bragged about you to Mak Cik Timah at the market this morning. Stay humble, okay?"
      }
    ]
  },
  {
    id: "thiru",
    name: "Firdaus",
    shortName: "Daus",
    age: 36,
    role: "Takaful & Risk Planner",
    origin: "Shah Alam · Ex-Hospital Billing Clerk",
    avatar: "🛡️",
    accent: "mint",
    where: "GoodPartner Takaful & Mamak",
    bio: "Warm, straight-talking Shah Alam guy who spent eight years at a private hospital billing counter watching 25-year-olds panic over RM20,000 discharge slips. Switched to Takaful planning so he can tell you plainly what you need, and what you can skip.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Health & Habit Breakdown",
        perkDesc: "Shows in Stats which daily habits are raising your odds of a clinic or hospital visit, and what is protecting you.",
        sceneTitle: "Teh O Ais Limau, Zero Sales Pitch",
        sceneText: "Daus flips a mamak receipt over and draws two boxes. 'Don't sign up out of fear, bro. Look at your company cap, your actual cash buffer, and the one bill that would break your month.'",
        chatText: "Unlocked the full habit breakdown in your Stats screen. Now you can see what's pushing your clinic odds up, no guesswork."
      },
      {
        rank: 2,
        perkTitle: "First-Claim Waiver & Fast-Track",
        perkDesc: "New Takaful plans clear in 4 days instead of 7, waives up to RM300 on your first medical deductible, and adds RM50 outpatient clinic cashback.",
        sceneTitle: "No Fine-Print Traps",
        sceneText: "'Most people don't hate Takaful, they hate finding out about deductibles and waiting periods at 2 AM in the ER,' Daus says. 'Your file is pre-verified now, plus I've tagged your first-claim waiver and clinic cashback.'",
        chatText: "Your paperwork is spotless now: 4-day approvals, up to RM300 off your first medical deductible, and RM50 clinic cashback."
      },
      {
        rank: 3,
        perkTitle: "Preventive Habit",
        perkDesc: "Permanently trims 10% off your baseline Life Risk score through better daily habits.",
        sceneTitle: "Stories from Counter 3",
        sceneText: "Daus recalls a 24-year-old who brushed off a four-day fever before dengue hit hard. 'Honestly, sleep and water are the cheapest cover in Malaysia. Keep your Health above 50.'",
        chatText: "Good habits beat any glossy brochure. Drink plain water and keep Health above 50."
      },
      {
        rank: 4,
        perkTitle: "Fast-Track Guarantee Letter",
        perkDesc: "Private hospital stays finish 1 day faster and add 5 less Stress when you claim.",
        sceneTitle: "Direct Ward Hotline",
        sceneText: "'When a Guarantee Letter stalls at midnight, people spiral,' Daus says, tapping his phone. 'Save my direct line. I chase the ward desk so you just lie down and rest.'",
        chatText: "My direct GL line is on your card now. Faster discharge, way less ward headache."
      },
      {
        rank: 5,
        perkTitle: "Tabarru' Insider",
        perkDesc: "+25% Tabarru' Surplus cashback every 30 days (Days 30, 60, and 90) when the shared pool stays healthy.",
        sceneTitle: "Shared Shield",
        sceneText: "'Takaful works because everyone chips into one shared tabarru' pool,' Daus grins. 'When the community stays healthy, the surplus comes right back to your pocket every 30 days.'",
        chatText: "You read policy terms sharper than half my senior clients. Respect, bro."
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
    bio: "Kadazan-Dusun co-owner of the 24-hour corner mamak by the LRT. Knows every rider, startup founder, and agency producer who eats under his awning after 10 PM, and never lets a regular go home hungry.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Regular's Price",
        perkDesc: "25% off Mamak meals, lepak nights, and teh tarik.",
        sceneTitle: "Table Four by the Fan",
        sceneText: "Abang Rigin waves back your extra coins. 'Aiyo, you eat here every week already. Regular's rate for you, bos. Extra kuah banjir on the house.'",
        chatText: "Table four under the fan always got space for you. Regular's price from today!"
      },
      {
        rank: 2,
        perkTitle: "Redbook Tab",
        perkDesc: "Eat at Restoran Mamak even with RM0 cash on hand, and settle cleanly on next Bill Day.",
        sceneTitle: "The Red-Spine Ledger",
        sceneText: "He pats a worn red notebook behind the counter. 'Before payday, everybody gets squeezed. Eat first, write your name, pay when salary drops. Nobody goes hungry at my shop.'",
        chatText: "Cash tight before Bill Day? Just eat and put it in my red book. Settle when payday lands."
      },
      {
        rank: 3,
        perkTitle: "Midnight Word-of-Mouth",
        perkDesc: "Mamak Lepak surprise freelance lead odds jump from 25% to 45%.",
        sceneTitle: "Who Eats at 11 PM",
        sceneText: "'See that guy eating tosai? Runs a boutique agency in Bangsar,' Abang Rigin winks. 'Finish your teh tarik nicely, I'll introduce you when he pays.'",
        chatText: "Drop by at night when you're free. Half my regulars are always hunting for reliable freelancers."
      },
      {
        rank: 4,
        perkTitle: "Hot Corner Intro",
        perkDesc: "Chatting with Night Regulars grants 2 Inspired charges at once plus +5% freelance pay.",
        sceneTitle: "The Kitchen Fire Story",
        sceneText: "Abang Rigin points to a tidy fire extinguisher by the grill. 'Ten years back a grease fire nearly closed us. Good friends and proper cover kept the lights on.'",
        chatText: "My late-night regulars ask for you by name now. Every lepak sparks double ideas!"
      },
      {
        rank: 5,
        perkTitle: "Corner Table Legend",
        perkDesc: "Bonus +RM200 gig referrals whenever you show up for Abang Rigin's asks.",
        sceneTitle: "KL Family",
        sceneText: "He pulls two frothy teh tarik without even asking. 'You walked into KL quiet, now half the street knows your name. Proud of you, dik.'",
        chatText: "When you make it big, don't forget where you ate roti banjir at midnight!"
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
    bio: "Melaka Serani architectural drafter by day, crooked-mug ceramicist at Saturday pasar malam. Zero patience for KL flaking, huge soft spot for anyone who actually shows up on time.",
    ranks: [
      {
        rank: 1,
        perkTitle: "Rainy-Day Coffee",
        perkDesc: "Monsoon weather feels cosy instead of gloomy (+5 Happy when unwinding or eating out).",
        sceneTitle: "Shared Table in a Downpour",
        sceneText: "Rain hammers the awning while Tessa rescues a cardboard box of glazed mugs. 'Thanks for sharing the table. KL monsoon makes strangers fast friends.'",
        chatText: "Still laughing about how soaked we got. Next rainy day, coffee's on me."
      },
      {
        rank: 2,
        perkTitle: "Split-Bill Dates",
        perkDesc: "Dates cost 25% less and melt extra Stress (-5 Stress) with zero awkward wallet math.",
        sceneTitle: "Packing Up the Pasar Malam",
        sceneText: "You help her wrap the last six mugs before the rain hits. 'Rule one with me: we split bills cleanly so nobody secretly stresses about rent.'",
        chatText: "You actually showed up on time. Rare species in KL! Clean bill splits from here on."
      },
      {
        rank: 3,
        perkTitle: "Creative Spark",
        perkDesc: "+4 Happy on skill sessions and freelance wins. Her crooked handmade mug sits on your desk.",
        sceneTitle: "The Crooked Teal Mug",
        sceneText: "Tessa slides over a speckled ceramic mug. 'Handle came out slightly crooked, so I couldn't sell it. Keep it on your desk when work gets loud.'",
        chatText: "Put that crooked mug next to your laptop. Good luck charm for every gig."
      },
      {
        rank: 4,
        perkTitle: "Steady Anchor",
        perkDesc: "Cuts Frazzled stress penalties on freelance and promotions in half.",
        sceneTitle: "Honest Money Talk",
        sceneText: "Over late-night kopi by the river, you both compare real rent numbers and savings goals. No flexing, no pretending. Your chest feels ten kilos lighter.",
        chatText: "Talking honestly about rent and savings felt weirdly romantic. You've got a good head on you."
      },
      {
        rank: 5,
        perkTitle: "Shared Future",
        perkDesc: "Studio rent drops by RM300/mo if you upgrade, plus unlocks the Shared Future ending.",
        sceneTitle: "Keys & Clay Dust",
        sceneText: "Tessa grins across the table. 'Whether we're partners or best allies in this wild city, I'm glad we're building our KL chapters side by side.'",
        chatText: "If you ever upgrade to a studio, say the word. Splitting rent beats paying KL prices solo!"
      }
    ]
  }
];

/**
 * Non-repeating, grounded KL dialogue pools for all 5 confidants + Shalini (headhunter).
 * Tessa's pool is time-of-day aware (morning / afternoon / evening / night) so dates never clash with the clock.
 */
export const CONFIDANT_DIALOGUE_POOLS = {
  peishan: [
    "Pei Shan slides over a sticky note with a cleaner brief layout. 'There. Now you don't have to stay till 8 PM.'",
    "You and Pei Shan trade dry commentary over pantry kopi while the printer jams for the third time this week.",
    "Pei Shan shows you a photo of Teh O sleeping on her keyboard. 'Honestly, he has better work-life balance than our director.'",
    "'Drink water, stretch your shoulders, and stop saying yes to vague Friday 5 PM asks,' Pei Shan mutters without looking up.",
    "Pei Shan forwards you a tidy template that shaves an hour off your deck. 'Don't tell HR I actually share shortcuts.'",
    "Quick corridor debrief with Pei Shan: ten minutes of honest venting, zero office drama, way lighter shoulders."
  ],
  ibuleha: [
    "Ibu Leha holds the phone way too close to her face while showing you fresh kuih lapis from the kitchen.",
    "Twenty minutes on speakerphone with Ibu Leha: Klang weather report, your cousin's new cat, and a firm reminder to eat vegetables.",
    "'Don't skip breakfast just to save RM5, okay? Clinic bills cost more than nasi lemak,' Ibu Leha says softly.",
    "Ibu Leha laughs at your KL traffic story and tells you she's freezing extra chicken rendang for the next time you drop by.",
    "You walk Ibu Leha through how your month is going. Hearing her relax on the other end of the line takes weight off your chest.",
    "Ibu Leha sends a blurry photo of her bougainvillea blooming in Klang. 'Just checking you're still alive in KL, nak.'"
  ],
  thiru: [
    "Daus sketches a quick breakdown on a napkin: what your company card stops at, and what your own buffer should hold.",
    "'No hard sell today,' Daus laughs over teh o ais limau. 'Just checking your health bar isn't living on iced coffee alone.'",
    "Daus tells a wild story from his old hospital billing counter days, then reminds you that sleep is still the cheapest protection.",
    "Quick chat with Daus about how Tabarru' surplus works. Turns out Takaful makes way more sense when nobody reads off a script.",
    "'Keep your receipts, know your waiting period, and don't wait until the fever hits to ask questions,' Daus says with a grin.",
    "Daus checks in on how your quarter is pacing. Talking money and risk with someone who doesn't judge actually feels refreshing."
  ],
  rigin: [
    "Abang Rigin sets down crispy roti canai before you even finish sitting. 'Extra dhal, boss. You look like you fought the LRT today.'",
    "Under the buzzing ceiling fan, Abang Rigin introduces you to a designer from Bangsar and two delivery riders swapping shortcuts.",
    "'KL moves fast, dik. Sit down twenty minutes, drink teh tarik slow, then go conquer tomorrow,' Abang Rigin says.",
    "A burst of laughter erupts from the corner table as Abang Rigin settles a heated football debate with one eyebrow raise.",
    "Abang Rigin wipes the counter and shares how he survived his first three lean years in KL. Suddenly your Bill Day feels manageable.",
    "The smell of sizzling maggi goreng and cardamom tea resets your whole mood in ten minutes flat."
  ],
  shalini: [
    "Shalini taps her notebook over iced americano. 'Your skill set is underpriced in KL right now. Keep shipping visible work.'",
    "Shalini breaks down what hiring managers actually care about this quarter: proof you can solve messy problems, not buzzwords.",
    "'Never negotiate on an empty stomach or an empty savings account,' Shalini grins. 'Both make you say yes too fast.'",
    "Quick kopi with Shalini: two sharp industry rumours, one honest salary benchmark, and zero corporate fluff.",
    "Shalini glances at your recent wins and nods. 'Good momentum. Two more solid deliveries and you can name your own rate.'",
    "'Even if you're happy where you are, knowing your market value keeps you calm,' Shalini says before heading to her next call."
  ],
  tessa: {
    morning: [
      "Morning kopi and half-boiled eggs with Tessa before KL traffic wakes up. She sketches mug shapes on a napkin while you trade weekend plans.",
      "Tessa meets you at a sunny kopitiam in Bangsar South with clay dust still on her sleeve. Crisp morning air and zero rush.",
      "Early breakfast date with Tessa: kaya toast, hot kopi peng, and laughing over how neither of you is a real morning person.",
      "You walk a quiet morning market loop with Tessa while she hunts for glaze inspiration. Easy conversation, bright start to the day."
    ],
    afternoon: [
      "Lazy afternoon café hop with Tessa while the sun bakes the street outside. She shows you photos of her latest kiln batch.",
      "You and Tessa browse an indie stationery and ceramics pop-up in the afternoon AC, rating overpriced notebooks together.",
      "Afternoon iced matcha and sketchbook swap with Tessa. Two hours disappear like twenty minutes.",
      "Tessa drags you to a hidden heritage kopitiam for afternoon cendol and honest talk about surviving KL rent."
    ],
    evening: [
      "Golden-hour walk by the river with Tessa before grabbing satay at the evening pasar malam. KL actually looks soft at sunset.",
      "Evening dinner date with Tessa: clean bill split, warm lighting, and trading stories from the week without checking work phones.",
      "You help Tessa pack up a few ceramic orders as the evening breeze kicks in, then grab banana leaf rice down the road.",
      "Sunset kopi and people-watching with Tessa after the rain clears. Your shoulders drop two inches just sitting across from her."
    ],
    night: [
      "Late-night mamak supper date with Tessa: teh halia, crispy tosai, and quiet KL streets once the rush hour finally dies down.",
      "Midnight dessert run with Tessa for warm apam balik and unhurried conversation under the streetlights.",
      "You and Tessa claim a quiet corner booth late at night, comparing playlists and laughing at your worst client stories.",
      "Cool late-night breeze, two cups of hot Milo, and Tessa's dry Melaka humour making the whole week feel lighter."
    ]
  }
};

const fallbackSeen = {};

function resolveTimePeriod(state, explicitPeriod) {
  if (explicitPeriod && ["morning", "afternoon", "evening", "night"].includes(explicitPeriod)) {
    return explicitPeriod;
  }
  const mins = typeof state?.minutes === "number" ? state.minutes : 720;
  const h = mins / 60;
  if (h >= 5 && h < 11) return "morning";
  if (h >= 11 && h < 17) return "afternoon";
  if (h >= 17 && h < 20) return "evening";
  return "night";
}

/**
 * Picks a non-repeating dialogue line for a confidant (or "shalini").
 * For Tessa, automatically selects the time-of-day pool (morning/afternoon/evening/night).
 */
export function pickConfidantLine(state, confidantId, opts = {}) {
  const id = confidantId || "rigin";
  let pool = CONFIDANT_DIALOGUE_POOLS[id];
  let poolKey = id;

  if (id === "tessa" && pool && !Array.isArray(pool)) {
    const p = resolveTimePeriod(state, opts.period);
    pool = pool[p] || pool.evening;
    poolKey = `tessa_${p}`;
  }

  if (!Array.isArray(pool) || pool.length === 0) {
    return "Good conversation, zero drama, and a solid reset before the next task.";
  }

  const tracker = state ? (state._dialogueSeen || (state._dialogueSeen = {})) : fallbackSeen;
  const used = Array.isArray(tracker[poolKey]) ? tracker[poolKey] : [];
  let available = pool.map((_, idx) => idx).filter(idx => !used.includes(idx));

  if (available.length === 0) {
    const lastIdx = used[used.length - 1];
    tracker[poolKey] = [];
    available = pool.map((_, idx) => idx).filter(idx => pool.length === 1 || idx !== lastIdx);
  }

  const chosenIdx = available[Math.floor(Math.random() * available.length)];
  tracker[poolKey] = [...(tracker[poolKey] || []), chosenIdx];
  return pool[chosenIdx];
}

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
 * Returns rank-up object { confidant, rankDef, newRank } if a new rank was reached, else null.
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
