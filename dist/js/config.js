// Adulting : LifeSim RPG V1.1 Configuration
// 8 High-Contrast Locations, Real KL Weather, Persona-Style Skill Ranks,
// Sentral Mall Upgrades + RM0-Down Myvi Graduate Loan, Zero Em Dashes.

export const SAVE_PREFIX = "adulting-life-v12-slot-";
export const LEGACY_SAVE_PREFIX = "adulting-life-v03-slot-";

export const DEBUG_PIN = "2026";
export const MAX_CAREER_LEVEL = 4;

const DEFAULT_DEBUG_CONSTANTS = Object.freeze({
  dailyLivingCostBase: 42,
  eventChanceMult: 1.0,
  healthDecayMult: 1.0,
  stressGainMult: 1.0,
  investmentReturnMult: 1.0,
  freelancePayMult: 1.0,
  skillSessionMult: 1.0,
  surplusCycleDays: 30
});

export const DEBUG_CONSTANTS = { ...DEFAULT_DEBUG_CONSTANTS };

export function applyDebugOverride(key, value) {
  if (!(key in DEFAULT_DEBUG_CONSTANTS)) return false;
  const num = Number(value);
  if (!Number.isFinite(num)) return false;
  DEBUG_CONSTANTS[key] = num;
  return true;
}

export function resetDebugConstants() {
  Object.assign(DEBUG_CONSTANTS, DEFAULT_DEBUG_CONSTANTS);
  return { ...DEBUG_CONSTANTS };
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const WEATHER_POOL = [
  { id: "sunny", icon: "☀️", label: "Sunny KL", tip: "Clear skies across the valley. Easy commute.", riskMod: 0 },
  { id: "monsoon", icon: "🌧️", label: "Monsoon Rain", tip: "Slick roads (+road risk). Mamak & home feel extra cozy (+Happy).", riskMod: 8 },
  { id: "haze", icon: "🌫️", label: "Afternoon Haze", tip: "Thick skies outside. Gym indoors beats outdoor walks today.", riskMod: 6 },
  { id: "dengue_alert", icon: "🦟", label: "Dengue Alert", tip: "Health clinics flagged a local cluster. Keep Health up & stay covered.", riskMod: 16 }
];

export const HIGH_TICKET_GIGS = [
  {
    id: "retainer_pitch",
    icon: "📑",
    title: "Monthly Retainer Pitch",
    minSkillRank: 1,
    hours: 5,
    energy: 22,
    minPay: 1500,
    maxPay: 2600,
    baseOdds: 0.48,
    stress: 7,
    desc: "High-stakes client retainer proposal (RM1,500 to RM2,600). Needs Skill Rank 1+ and steady nerves."
  },
  {
    id: "enterprise_pitch",
    icon: "🏢",
    title: "Enterprise Sprint Pitch",
    minSkillRank: 2,
    hours: 6,
    energy: 28,
    minPay: 3200,
    maxPay: 6200,
    baseOdds: 0.36,
    stress: 10,
    desc: "Big KL corporate brief (RM3,200 to RM6,200). Needs Skill Rank 2+; Pro Workstation boosts close odds."
  }
];

export const ACTION_RULES = {
  shift: { daily: 1, reason: "Today's shift is already logged" },
  overtime: { daily: 1, reason: "Overtime already logged today" },
  side: { daily: 1, reason: "One side gig per day on a day job" },
  retainer_pitch: { cooldown: 4 },
  enterprise_pitch: { cooldown: 6 },
  network: { cooldown: 7 },
  mamak_supper: { daily: 1 },
  mamak_hangout: { daily: 1 },
  mamak_leads: { cooldown: 2 },
  date: { cooldown: 2 },
  call: { daily: 1 },
  movie: { daily: 1 },
  relax: { diminish: true }
};

export const SOCIAL_DIALOGUE = {
  network: [
    "The recruiter flips your portfolio shut over teh o ais. 'Strong craft here. Get one specialty to Rank 2 and hiring managers stop lowballing you.'",
    "'KL agencies move fast when someone actually ships,' they smile. 'Keep me posted next cycle.'",
    "'Half the people who message me only start networking when they hate their boss. You're doing it smart.'"
  ],
  date: [
    "You and Tessa end up talking past closing time while rain taps the awning outside. Nobody checked a single work email.",
    "Halfway through teh tarik and crispy roti tisu, Tessa sketches a mug glaze on a napkin and the whole week's tension drops off your shoulders.",
    "You walk slowly back past the glowing LRT pillars with Tessa, trading awful landlord stories and laughing way too loud."
  ],
  call: [
    "Ibu Leha picks up on the second ring. 'Don't tell me, you're staring at your ceiling fan again.' Twenty minutes fly by.",
    "Talking out loud with Ibu Leha makes a messy week feel half its size. You hang up smiling.",
    "'Remember to eat actual vegetables once this week, okay?' Ibu Leha laughs before signing off."
  ],
  movie: [
    "Phone face-down on the desk, fan on medium, lights dimmed. Two hours off duty with zero notifications.",
    "You stay for the full credits with a cold drink in hand. Sometimes doing nothing is the smartest move.",
    "A comfort rewatch and a quiet room. Small reset, big sanity boost."
  ],
  mamak_hangout: [
    "Plastic chairs on the five-foot way, teh tarik foam settling, and Abang Rigin waving from the grill while a match roars behind you.",
    "You and Pei Shan split a plate of maggi goreng while the warm night breeze carries grilled roti smoke from the corner.",
    "'Say what you want about KL traffic,' Pei Shan grins, nodding at Abang Rigin's counter. 'Nowhere else feeds you crispy tosai at 11 PM for RM5.'"
  ]
};

/**
 * Persona-Style Multi-Session Skill Tracks (Asia Perfect College).
 * 4 sessions -> Rank 1, 5 sessions -> Rank 2, 6 sessions -> Rank 3.
 */
export const SKILL_TRACKS = [
  {
    id: "data",
    name: "Data & Systems",
    icon: "📊",
    summary: "Automate messy workflows, cut work stress, and unlock consulting gig rates.",
    sessionCost: [80, 130, 180],
    sessionHours: 3,
    sessionEnergy: 15,
    sessionsPerRank: [4, 5, 6],
    ranks: [
      {
        rank: 1,
        title: "Spreadsheet Fluency",
        perkLabel: "+RM250/mo salary (or +12% project pay)",
        unlockText: "Clean models and zero broken formulas make managers notice fast."
      },
      {
        rank: 2,
        title: "Workflow Automation",
        perkLabel: "-2 Stress on every work shift & overtime",
        unlockText: "Your dashboards answer routine questions before anyone pings your phone."
      },
      {
        rank: 3,
        title: "Systems Architect",
        perkLabel: "+35% Freelance pay & +12% promotion odds",
        unlockText: "Clients happily pay serious rates when you untangle their messy operations."
      }
    ]
  },
  {
    id: "creative",
    name: "Creative Craft",
    icon: "🎨",
    summary: "Sharpen your portfolio, boost freelance hit-rates, and earn senior pay.",
    sessionCost: [80, 125, 175],
    sessionHours: 3,
    sessionEnergy: 15,
    sessionsPerRank: [4, 5, 6],
    ranks: [
      {
        rank: 1,
        title: "Visual Polish",
        perkLabel: "+RM250/mo salary (or +12% project pay)",
        unlockText: "Cleaner taste turns rough drafts into work people actually share."
      },
      {
        rank: 2,
        title: "Brand Direction",
        perkLabel: "Freelance gigs pay +20% more & give +4 Happy",
        unlockText: "Clients start booking you for creative direction, not just cheap edits."
      },
      {
        rank: 3,
        title: "Creative Lead",
        perkLabel: "+RM400/mo salary & +12% promotion odds",
        unlockText: "You can carry an entire launch campaign from pitch deck to billboard."
      }
    ]
  },
  {
    id: "communication",
    name: "Communication",
    icon: "🎤",
    summary: "Ace promotions, grow real allies, and negotiate down surprise invoices.",
    sessionCost: [75, 120, 165],
    sessionHours: 3,
    sessionEnergy: 14,
    sessionsPerRank: [4, 5, 6],
    ranks: [
      {
        rank: 1,
        title: "Clear Pitching",
        perkLabel: "+15% Promotion & Interview odds",
        unlockText: "You hold the room calmly when senior management asks tough questions."
      },
      {
        rank: 2,
        title: "Warm Networking",
        perkLabel: "Recruiter cooldown 7d to 4d & +3 Bonds on hangouts",
        unlockText: "Casual teh tarik catch-ups turn into real career leads."
      },
      {
        rank: 3,
        title: "Negotiation Mastery",
        perkLabel: "+RM350/mo salary & 15% off repair/service bills",
        unlockText: "You stop accepting the first quote on raises, contracts, or repairs."
      }
    ]
  },
  {
    id: "finance",
    name: "Personal Finance",
    icon: "📘",
    summary: "Plug daily spending leaks, invest steadily, and unlock Takaful rebates.",
    sessionCost: [70, 115, 155],
    sessionHours: 2,
    sessionEnergy: 12,
    sessionsPerRank: [4, 5, 6],
    ranks: [
      {
        rank: 1,
        title: "Budget Clarity",
        perkLabel: "-RM6/day permanent daily living cost",
        unlockText: "Quiet subscription leaks disappear and every payday stretches further."
      },
      {
        rank: 2,
        title: "Steady Investing",
        perkLabel: "Stronger investment growth & softer market dips",
        unlockText: "Red market days stop tempting you into panic selling."
      },
      {
        rank: 3,
        title: "Risk Strategist",
        perkLabel: "15% Takaful Wellness Rebate & boosted Tabarru' surplus",
        unlockText: "You structure cash buffers, deductibles, and protection like a pro."
      }
    ]
  }
];

/**
 * Sentral Mall Upgrades + Iconic Malaysian Perodua Myvi RM0-Down Graduate Loan!
 */
export const UPGRADES = [
  {
    id: "mattress",
    category: "Home Comfort",
    icon: "🛏️",
    name: "Orthopedic Mattress",
    cost: 650,
    monthlyCost: 0,
    perk: "+10 Energy on every full night's sleep",
    desc: "Replaces the squeaky rental mattress. Waking up at 7 AM stops hurting."
  },
  {
    id: "desk",
    category: "Home Comfort",
    icon: "🪑",
    name: "Ergonomic Desk & Chair",
    cost: 850,
    monthlyCost: 0,
    perk: "Freelance gigs cost -4 Energy & -2 Stress; lowers back-strain risk",
    desc: "Real lumbar support and desk space. Your spine thanks you immediately."
  },
  {
    id: "laptop",
    category: "Work Gear",
    icon: "💻",
    name: "Pro Workstation Laptop",
    cost: 1900,
    monthlyCost: 0,
    perk: "+30% Freelance & Project pay; cuts laptop crash odds by 70%",
    desc: "Fast renders, cool fans, and higher odds of landing premium freelance and enterprise clients."
  },
  {
    id: "motorbike",
    category: "Transport",
    icon: "🛵",
    name: "Used Kapcai Motorbike",
    cost: 2400,
    monthlyCost: 0,
    perk: "-RM8/day commute cost & -3 Energy on shifts (Trade-off: +road risk)",
    desc: "Weaves past KL jams with zero monthly car loan. Just respect wet tarmac and stay protected."
  },
  {
    id: "myvi",
    category: "Car Financing (Graduate Scheme)",
    icon: "🚗",
    name: "Perodua Myvi (RM0 Down Loan)",
    cost: 0,
    monthlyCost: 580,
    isLoanTrap: true,
    perk: "RM0 upfront! -RM10/day transport, -4 shift Energy, +12 Happy (Adds RM290 every 15d bill!)",
    desc: "Fresh-grad 100% full loan! Feels amazing in monsoon rain, though RM580/mo squeezes your Debt Service Ratio hard."
  },
  {
    id: "studio",
    category: "Housing",
    icon: "🏢",
    name: "Studio Apartment Deposit",
    cost: 2400,
    monthlyCost: 650, // extra RM650/mo above the RM850 room
    perk: "Daily -5 Stress & +5 Happy + better sleep recovery (Rent RM1,500/mo)",
    desc: "Your own quiet studio by the LRT. Real breathing room every evening, bigger 15-day rent bill."
  }
];

export const CHARACTERS = [
  {
    id: "aina",
    name: "Aina",
    age: 23,
    job: "Junior Designer",
    nextJob: "Senior Designer",
    leadJob: "Art Director",
    careerLadder: ["Junior Designer", "Senior Designer", "Art Director", "Creative Director"],
    workplace: "Pizney Dixar Studio",
    salaried: true,
    monthlyNet: 2700,
    employerMedicalCap: 8000,
    employerMedicalLabel: "Studio Group Card (RM8,000 cap)",
    defaultMakAllowance: false,
    cash: 1100,
    savings: 800,
    debt: 4500,
    debtName: "PTPTN & laptop loan",
    debtRate: 0.9,
    stats: { health: 78, energy: 80, stress: 24, happiness: 64, skill: 20, bonds: 42 },
    advantage: "Creative Flow: Faster craft mastery",
    challenge: "Client Revisions: Shifts add slightly more Stress",
    trait: "creative",
    goal: {
      type: "savings",
      target: 5000,
      title: "Build a RM5,000 Safety Buffer",
      story: "Save enough breathing room so one surprise bill stops shaking your whole month."
    },
    chapter: "Prove creative work can build a real life",
    intro: "You took the studio offer because making things felt alive. Starting pay is tight in KL, and your RM4,500 PTPTN and laptop loan sits quietly in the background. Over the next three months, you want real savings without burning out."
  },
  {
    id: "hakim",
    name: "Hakim",
    age: 24,
    job: "Operations Executive",
    nextJob: "Senior Operations Exec",
    leadJob: "Operations Lead",
    careerLadder: ["Operations Executive", "Senior Operations Exec", "Operations Lead", "Head of Operations"],
    workplace: "Meridian Logistics Sdn Bhd",
    salaried: true,
    monthlyNet: 3200,
    employerMedicalCap: 10000,
    employerMedicalLabel: "Company Group Card (RM10,000 cap)",
    defaultMakAllowance: true,
    cash: 1400,
    savings: 1200,
    debt: 7500,
    debtName: "Family car & personal loan",
    debtRate: 1.0,
    stats: { health: 74, energy: 82, stress: 32, happiness: 58, skill: 18, bonds: 36 },
    advantage: "Reliable Lead: +20% Career XP",
    challenge: "Family Support: Starts with Mak Allowance ON & higher Stress",
    trait: "driven",
    goal: {
      type: "debt",
      target: 3500,
      start: 7500,
      title: "Cut Debt Down to RM3,500",
      story: "Knock RM4,000 off your loan so payday stops feeling pre-spent."
    },
    chapter: "Carry your weight without breaking down",
    intro: "You are the one people call when something goes wrong: family car repairs, weekend handovers, urgent calls. That reliability earned respect alongside RM7,500 in debt. Over the next three months, you want that promotion and real breathing room."
  },
  {
    id: "mei",
    name: "Mei",
    age: 24,
    job: "Freelance Editor",
    nextJob: "Senior Freelance Producer",
    leadJob: "Independent Studio Owner",
    careerLadder: ["Freelance Editor", "Senior Freelance Producer", "Boutique Studio Founder", "Creative Agency Principal"],
    workplace: "Rent-A-Desk Coworking",
    salaried: false,
    monthlyNet: 0,
    projectBasePay: 195,
    employerMedicalCap: 0,
    employerMedicalLabel: "No Employer Medical Cover",
    defaultMakAllowance: false,
    cash: 1800,
    savings: 900,
    debt: 2200,
    debtName: "Credit card & software setup",
    debtRate: 1.25,
    stats: { health: 76, energy: 76, stress: 26, happiness: 68, skill: 24, bonds: 40 },
    advantage: "Independent Hustle: +25% Freelance payout",
    challenge: "No Fixed Payday & Zero Employer Medical Cover",
    trait: "flexible",
    goal: {
      type: "buffer",
      target: 7000,
      title: "Build a RM7,000 Freedom Buffer",
      story: "Keep enough cash and savings that a quiet client week feels calm, not scary."
    },
    chapter: "Turn freelance freedom into stability",
    intro: "Leaving full-time office life gave you your mornings back, along with irregular invoices and zero company benefits. Over the next three months, you want steady retainers, real protection, and proof that independence can feel safe."
  },
  {
    id: "badrul",
    name: "Badrul",
    age: 25,
    unlockable: true,
    job: "Full-Time Delivery Rider",
    nextJob: "Fleet Lead Rider",
    leadJob: "Logistics Sub-Contractor",
    careerLadder: ["Full-Time Delivery Rider", "Fleet Lead Rider", "Logistics Sub-Contractor", "Regional Fleet Partner"],
    workplace: "KL Central Dispatch Hub",
    salaried: false,
    monthlyNet: 0,
    projectBasePay: 185,
    employerMedicalCap: 0,
    employerMedicalLabel: "No Employer Medical Cover (Gig Rider)",
    defaultMakAllowance: true,
    cash: 950,
    savings: 600,
    debt: 3200,
    debtName: "Kapcai loan & phone plan",
    debtRate: 1.1,
    stats: { health: 80, energy: 86, stress: 28, happiness: 66, skill: 16, bonds: 48 },
    advantage: "Street Smarts: Instant daily cash & high starting Energy",
    challenge: "High KL Road Risk & Zero Employer Medical Cover",
    trait: "rider",
    goal: {
      type: "savings",
      target: 4500,
      title: "Build a RM4,500 Rainy-Day Buffer",
      story: "Keep enough cash and protection so one wet slip road never ends your KL run."
    },
    chapter: "Stay upright on KL's rain-slick roads",
    intro: "You know every shortcut from Bangsar to Cheras and you cash out every evening. The downside is brutal: zero employer medical card, and monsoon rain turns every shift into a roll of the dice."
  },
  {
    id: "shafinaz",
    name: "Shafinaz",
    age: 26,
    unlockable: true,
    job: "Contract Clinic Nurse",
    nextJob: "Senior Ward Nurse",
    leadJob: "Clinical Care Lead",
    careerLadder: ["Contract Clinic Nurse", "Senior Ward Nurse", "Clinical Care Lead", "Nursing Operations Manager"],
    workplace: "Klinik Sentral Utama",
    salaried: true,
    monthlyNet: 3400,
    employerMedicalCap: 9000,
    employerMedicalLabel: "Clinic Staff Card (RM9,000 cap)",
    defaultMakAllowance: true,
    cash: 1500,
    savings: 1400,
    debt: 6000,
    debtName: "Nursing college & family support",
    debtRate: 0.9,
    stats: { health: 72, energy: 76, stress: 36, happiness: 60, skill: 22, bonds: 44 },
    advantage: "Strong Pay & Calm Hands: High starting salary & Skill",
    challenge: "Heavy Shift Stress & Family Expectations",
    trait: "driven",
    goal: {
      type: "debt",
      target: 2500,
      start: 6000,
      title: "Cut Debt Down to RM2,500",
      story: "Clear your study loan without burning out on double clinic shifts."
    },
    chapter: "Care for everyone else without forgetting yourself",
    intro: "You spend all day patching up KL's exhausted workers, which means you know firsthand what hospital bills do to families. Now you have 90 days to cut your own debt without letting burnout catch you first."
  }
];

export const MODES = [
  { id: "relaxed", name: "Relaxed", days: 90, reward: 1.15, cost: 0.9, event: 0.30, severity: 0.85, desc: "3 months · gentler bills & higher pay" },
  { id: "standard", name: "Standard", days: 90, reward: 1.0, cost: 1.0, event: 0.34, severity: 1.0, desc: "3 months · true KL balance" },
  { id: "challenging", name: "Tight Budget", days: 90, reward: 0.92, cost: 1.12, event: 0.38, severity: 1.15, desc: "3 months · tighter margins & sharper shocks" }
];

/**
 * 8 High-Contrast, Zero-Filler Diegetic Locations with Per-Zone Accent Signatures.
 */
export const LOCATION_INFO = {
  home: {
    title: "Your Crib",
    kicker: "HOME · SLEEP & FREELANCE DESK",
    subtitle: "Low-cost recovery and medium-risk freelance gigs anytime.",
    open: [0, 24],
    scene: "interior-home.webp",
    accent: "amber",
    label: "Your Crib"
  },
  office: {
    title: "Workplace",
    kicker: "CAREER · SAFE STEADY PAYDAY",
    subtitle: "Low-risk weekday shifts toward Day 15 payday, overtime, and promotions.",
    open: [0, 24],
    scene: "interior-office.webp",
    accent: "teal",
    label: "Workplace"
  },
  college: {
    title: "Asia Perfect College",
    kicker: "COURSES & SKILLS · 8 AM TO 9 PM",
    subtitle: "Invest time and fees across sessions to unlock permanent Rank 1 to 3 perks.",
    open: [8, 21],
    scene: "interior-college.webp",
    accent: "teal",
    label: "Asia Perfect College"
  },
  gym: {
    title: "UltraSoldier Gym",
    kicker: "FITNESS · LOWER LIFE RISK",
    subtitle: "Spend Energy now to build Max Energy and push your Risk Meter down.",
    open: [0, 24],
    scene: "interior-gym.webp",
    accent: "mint",
    label: "UltraSoldier Gym"
  },
  bank: {
    title: "Conservative Bankz",
    kicker: "BANKING · SAVINGS, DEBT & EPF AKAUN 3",
    subtitle: "Manage cash buffers, investments, loan payments, and EPF Akaun Fleksibel.",
    open: [0, 24],
    scene: "interior-bank.webp",
    accent: "mint",
    label: "Conservative Bankz"
  },
  adviser: {
    title: "GoodPartner Takaful",
    kicker: "PROTECTION · 9 AM TO 6 PM (0 ENERGY REVIEW)",
    subtitle: "Fill company medical caps, unlock BNM emergency waivers, and share Tabarru' surplus.",
    open: [9, 18],
    scene: "interior-insurance.webp",
    accent: "mint",
    label: "GoodPartner Takaful"
  },
  mall: {
    title: "Sentral Mall",
    kicker: "SHOPPING & GEAR · 10 AM TO 10 PM",
    subtitle: "Buy permanent room, laptop, and transport upgrades, or face the Myvi loan temptation.",
    open: [10, 22],
    scene: "interior-mall.jpg",
    accent: "violet",
    label: "Sentral Mall"
  },
  mamak: {
    title: "Restoran Mamak",
    kicker: "24H FOOD, FRIENDS & NIGHT LEADS",
    subtitle: "Abang Rigin's 24h corner stall: cheap supper, Pei Shan & recruiter catch-ups, dates with Tessa, and freelance leads.",
    open: [0, 24],
    scene: "interior-mamak.jpg",
    accent: "amber",
    label: "Restoran Mamak"
  }
};

export const CHARACTER_ASSETS = {
  aina: "assets/character-aina.webp",
  hakim: "assets/character-hakim.webp",
  mei: "assets/character-mei.webp",
  badrul: "assets/character-badrul.jpg",
  shafinaz: "assets/character-shafinaz.jpg"
};
