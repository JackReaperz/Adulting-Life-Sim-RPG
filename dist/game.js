"use strict";

const SAVE_PREFIX="adulting-life-v03-slot-";
const ACTION_RULES={
  shift:{daily:1,legacy:"lastShiftDay",reason:"Normal shift already completed today"},
  overtime:{daily:1,legacy:"lastOvertimeDay",reason:"Overtime already completed today"},
  side:{daily:1,legacy:"lastSideHustleDay",reason:"No more client work today"},
  network:{cooldown:7},friend:{daily:1},date:{cooldown:2},
  excel:{daily:1},powerbi:{daily:1},sculpt:{daily:1},communication:{daily:1},
  call:{daily:1},movie:{daily:1},relax:{diminish:true},park:{diminish:true}
};
const SOCIAL_DIALOGUE={
  friend:["Best Friend: You look tired.\nYou: Yeah. We are working on it.","Best Friend: Are you eating properly?\nYou: Financially or nutritionally?","Best Friend: You can ask for help.\nYou: Thanks. Remembering is the hard part."],
  network:["Recruiter: Send me your updated résumé.\nYou: Updated. That is the important word.","Recruiter: What would you like to learn next?\nYou: Something that pays and lets me sleep.","Recruiter: Keep building your portfolio.\nYou: One sensible step at a time."],
  date:["Your date: What do you do for fun?\nYou: Recently? Budgeting defensively.","You found a shared favourite movie. The conversation finally stopped feeling like an interview.","Dinner ran out before the conversation did. That feels like a good sign."],
  call:["Your friend picked up. One ordinary chat made the evening feel less heavy.","You compared your days. Neither was glamorous, but you both felt better.","A quick catch-up turned into a few good laughs. The dishes can wait an hour."],
  movie:["You gave the evening to a game. One small win, no meeting invitation.","Movie night complete. You stayed for the credits because nobody needed an email.","A familiar favourite, a quiet room and two hours off duty. That helped."]
};
const $=id=>document.getElementById(id);
const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
const random=(min,max)=>Math.random()*(max-min)+min;
const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
const fmt=n=>new Intl.NumberFormat("en-MY",{style:"currency",currency:"MYR",maximumFractionDigits:0}).format(Math.round(n)).replace("MYR","RM");
const esc=s=>String(s).replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));

const CHARACTERS=[
  {id:"aina",name:"Aina",job:"Junior Designer",workplace:"Pizney Dixar Studio",color:"#df934f",dailyPay:145,cash:3800,savings:1200,debt:7000,debtName:"Education and equipment loan",debtRate:1.15,debtDue:12,stats:{health:78,energy:76,stress:25,happiness:64,skill:24,bonds:42},advantage:"Creative: Skill gains +20%",challenge:"Deadline Brain: Work Stress +20%",trait:"creative",goal:{type:"savings",target:10000,title:"Build breathing room",story:"You want one emergency to stop feeling like the end credits."},chapter:"Prove creativity can also pay rent",intro:"You studied design because making things felt alive. The equipment, course fees and first shaky months created a RM7,000 reminder that passion still receives invoices. Your family wants you to find something safer. You want to prove that creative work can become a stable life without sanding away everything you enjoy."},
  {id:"hakim",name:"Hakim",job:"Operations Executive",workplace:"Operationally Fine Sdn Bhd",color:"#4d7fc1",dailyPay:170,cash:5100,savings:2400,debt:12000,debtName:"Family car and personal loan",debtRate:1.25,debtDue:10,stats:{health:73,energy:80,stress:34,happiness:58,skill:19,bonds:34},advantage:"Corporate Ladder: Career XP +20%",challenge:"Inbox Poisoning: Stress grows faster",trait:"driven",goal:{type:"debt",target:6000,start:12000,title:"Buy back your freedom",story:"Cut the debt in half so every salary stops arriving pre-spent."},chapter:"Be dependable without becoming furniture",intro:"You are the dependable one: the person family calls, coworkers rely on and managers reward with additional work. A family car repair and a personal loan left RM12,000 hanging over every payday. You want a promotion, but you also want enough of yourself left to enjoy it. For the next 90 days or more, stability must stop meaning exhaustion."},
  {id:"mei",name:"Mei",job:"Freelance Editor",workplace:"Rent-A-Desk Coworking",color:"#8f73ce",dailyPay:150,cash:6200,savings:900,debt:2500,debtName:"Credit card and business expenses",debtRate:1.35,debtDue:18,stats:{health:76,energy:72,stress:28,happiness:68,skill:28,bonds:38},advantage:"Flexible: Side-gig income +25%",challenge:"Freelance Reality: Work income fluctuates",trait:"flexible",goal:{type:"buffer",target:12000,title:"Make freedom feel safe",story:"Build a RM12,000 cash buffer so one quiet month stops feeling like a prophecy."},chapter:"Turn freedom into something sustainable",intro:"You left office life for flexibility and discovered that freedom sends irregular payments. A new tablet, software subscriptions and a quiet client month created RM2,500 in credit-card debt. You love choosing your own hours. You would also enjoy knowing next month's rent exists. The goal is stability without crawling back into a cubicle."}
];

const MODES=[
  {id:"easy",name:"Easy",days:90,reward:1.25,cost:.85,event:.24,severity:.72,desc:"Fast gains · gentler shocks"},
  {id:"normal",name:"Normal",days:180,reward:1,cost:1,event:.17,severity:1,desc:"Baseline adult nonsense"},
  {id:"hard",name:"Hard",days:270,reward:.9,cost:1.1,event:.13,severity:1.15,desc:"Tighter money · slower gains"},
  {id:"realistic",name:"Realistic",days:360,reward:.82,cost:1.2,event:.1,severity:1.28,desc:"Full year · no training wheels"}
];

const LOCATION_INFO={
  home:{title:"Your Crib",kicker:"HOME · OPEN 24 HOURS",subtitle:"Rented room, caffeine lab and occasional workplace. We contain multitudes.",open:[0,24],scene:"interior-home.webp",label:"Your Crib · Rental room"},
  office:{title:"Workplace",kicker:"OPEN 24 HOURS",subtitle:"Normal shifts by day. Overtime after hours. The printer judges both equally.",open:[0,24],scene:"interior-office.webp",label:"Work by day · overtime by night"},
  college:{title:"Asia Perfect College",kicker:"COLLEGE · OPEN 8 AM–9 PM",subtitle:"Courses, skills and expensive rectangles. Pick what future us can actually use.",open:[8,21],scene:"interior-college.webp",label:"Courses, skills and suspicious optimism"},
  gym:{title:"UltraSoldier Gym",kicker:"GYM · OPEN 24 HOURS",subtitle:"Spend some Energy now so future us has more of it. For socialism, apparently.",open:[0,24],scene:"interior-gym.webp",label:"Fitness, recovery and ideological squats"},
  bank:{title:"Conservative Bankz",kicker:"ONLINE BANKING · OPEN 24 HOURS",subtitle:"Savings, investments and debt from your phone. Online banking stays open.",open:[0,24],scene:"interior-bank.webp",label:"The building that remembers everything"},
  adviser:{title:"GoodPartner Insurance",kicker:"INSURANCE · OPEN 9 AM–6 PM",subtitle:"They’re good. You’re good. Some applications remain pending for seven days.",open:[9,18],scene:"interior-insurance.webp",label:"Protection before life gets expensive"},
  cafe:{title:"BlueRiver Café & Park",kicker:"CAFÉ & PARK · OPEN 7 AM–11 PM",subtitle:"Friends, recovery and no picnics above 37°C. We have standards.",open:[7,23],scene:"interior-cafe.webp",label:"People, caffeine and public greenery"},
  airport:{title:"Light Wings Airport",kicker:"AIRPORT · OPEN 24 HOURS",subtitle:"Domestic trips, international travel and food prices that know you are trapped.",open:[0,24],scene:"interior-airport.webp",label:"Departures, arrivals and financial turbulence"}
};

const COVERS={
  medical:{title:"Medical Card",icon:"🏥",premium:160,benefit:"Pays 80% of eligible hospital costs after RM500"},
  ci:{title:"Critical Illness",icon:"🫀",premium:110,benefit:"RM100,000 lump sum on qualifying critical illness"},
  life:{title:"Life / TPD",icon:"🏠",premium:70,benefit:"Full benefit triggers arrive with the V0.4 disability system",available:false}
};

const CHARACTER_ASSETS={aina:"assets/character-aina.webp",hakim:"assets/character-hakim.webp",mei:"assets/character-mei.webp"};
const STORY_BEATS={
  aina:[
    {id:"aina_deadline",title:"The Client Has Notes",condition:()=>state.day>=4&&(state.actionCounts.shift||0)>=2,text:"A client sends seventeen revisions and calls them ‘small changes.’ We can rush the work, or slow down and protect Aina's Energy. Either way, this is the first real test.",effect:()=>{adjust({skill:2,stress:3});return[["Skill",2,"good"],["Stress",3,"bad"]]}},
    {id:"aina_family",title:"The Safer Job Conversation",condition:()=>state.day>=18&&state.stats.skill>=28,text:"Aina's family asks whether design is becoming stable yet. They mean well. It still lands like a brick. The progress is real, even if the bank balance has not learned dramatic timing.",effect:()=>{adjust({bonds:2,happiness:-2,stress:3});return[["Bonds",2,"good"],["Stress",3,"bad"]]}},
    {id:"aina_project",title:"A Bigger Creative Project",condition:()=>state.day>=38&&(state.actionCounts.sculpt||0)+(state.actionCounts.powerbi||0)>=1,text:"A small business offers Aina a proper campaign project. The work is bigger, the deadline is rude, and the portfolio value is exactly what we needed.",effect:()=>{gainCash(650*mode().reward,"Creative project");adjust({skill:4,happiness:5,stress:4},5);return[["Project income",650*mode().reward,"good"],["Skill",4,"good"]]}}
  ],
  hakim:[
    {id:"hakim_extra",title:"Reliable Person Tax",condition:()=>state.day>=4&&(state.actionCounts.shift||0)>=2,text:"Hakim fixes a process problem, so management rewards him with ownership of the process problem. Good news: they noticed. Bad news: they noticed.",effect:()=>{adjust({skill:2,stress:4},5);return[["Career XP",5,"good"],["Stress",4,"bad"]]}},
    {id:"hakim_family",title:"The Family Car Calls Again",condition:()=>state.day>=18,text:"Another repair is coming. Family asks whether Hakim can help. He can, but the debt was supposed to be going the other direction.",effect:()=>{spend(350*mode().severity,"Family car repair");adjust({bonds:4,stress:4});return[["Repair cost",-350*mode().severity,"bad"],["Bonds",4,"good"]]}},
    {id:"hakim_review",title:"Promotion Review",condition:()=>state.day>=38&&state.careerXP>=20,text:"Hakim gets called into a review. His work is solid. The real question is whether we built a career or quietly turned him into office equipment.",effect:()=>{adjust({happiness:4,stress:2},8);return[["Career XP",8,"good"],["Happiness",4,"good"]]}}
  ],
  mei:[
    {id:"mei_ghosted",title:"Client Has Left the Chat",condition:()=>state.day>=4&&(state.actionCounts.shift||0)>=2,text:"A client approves the work, receives the final files and becomes spiritually unavailable when payment comes up. Freelance freedom has entered the room.",effect:()=>{adjust({stress:4,happiness:-2});return[["Stress",4,"bad"],["Happiness",-2,"bad"]]}},
    {id:"mei_contract",title:"A Stable Contract Appears",condition:()=>state.day>=18&&state.stats.skill>=30,text:"A long-time client offers Mei a recurring editing contract. It pays less per project, but it arrives every month. Stability is flirting with us now.",effect:()=>{gainCash(420*mode().reward,"Recurring contract");adjust({happiness:4,stress:-3},4);return[["Contract income",420*mode().reward,"good"],["Stress",-3,"good"]]}},
    {id:"mei_rates",title:"Raise the Rate",condition:()=>state.day>=38&&(state.actionCounts.communication||0)>=1,text:"A long-term client asks for more work. Mei finally quotes a higher rate and waits through the longest six minutes in recorded history. They accept.",effect:()=>{state.dailyPay+=20;adjust({happiness:6,skill:3});return[["Shift pay","+RM20","good"],["Happiness",6,"good"]]}}
  ]
};

let selectedCharacter="aina",selectedMode="easy",selectedSlot=1,state=null,pendingAfterActivity=null,pendingReturnLocation=null,activityFunding=[],sleepNotes=[];

function newState(characterId,modeId,name,slot){
  const c=CHARACTERS.find(x=>x.id===characterId);
  return {version:3,rulesVersion:6,slot,name:name||c.name,characterId,modeId,year:1,age:23,day:1,totalDays:1,minutes:420,at:"home",cash:c.cash,savings:c.savings,investments:0,debt:c.debt,dailyPay:c.dailyPay,job:c.job,stats:{...c.stats},maxEnergy:100,careerXP:0,careerLevel:1,relationship:"Single",dateCount:0,relationshipStartedDay:null,partnerEstablished:false,actionUsage:{},activityReceipt:null,preExisting:false,dailyCostExtra:0,caffeineToday:0,pendingCaffeinePenalty:0,supplementToday:false,lastSideHustleDay:0,lastJobSearchDay:-999,lastShiftDay:-999,lastOvertimeDay:-999,lastBurnoutDay:0,eventHistory:{},pendingOutcome:null,goalCompleted:false,cover:{medical:"off",ci:"off",life:"off"},coverActivate:{medical:null,ci:null,life:null},reportedAt:0,ledger:[],actionCounts:{},storySeen:{},totals:{earned:0,spent:0,saved:0,invested:0,investmentGains:0,debtPaid:0,premiums:0,claims:0,actions:0,events:0},createdWorth:c.cash+c.savings-c.debt,lastNarrator:"The town is awake. The bills beat you to it.",updatedAt:Date.now()};
}

function character(){return CHARACTERS.find(c=>c.id===state.characterId)}
function mode(){return MODES.find(m=>m.id===state.modeId)}
function hour(){return state.minutes/60}
function period(){const h=hour();return h>=5&&h<11?"morning":h>=11&&h<17?"afternoon":h>=17&&h<20?"evening":"night"}
function clockText(){let h=Math.floor(hour())%24,m=Math.round(state.minutes%60),suffix=h>=12?"PM":"AM";h=h%12||12;return `${h}:${String(m).padStart(2,"0")} ${suffix}`}
function hourLabel(h){const n=h%24,s=n>=12?"PM":"AM",v=n%12||12;return `${v} ${s}`}
function activeCover(id){return state.cover[id]==="active"}
function pendingCover(id){return state.cover[id]==="pending"}
function monthlyPremium(){return Object.keys(COVERS).reduce((s,id)=>s+(activeCover(id)?COVERS[id].premium:0),0)}
function netWorth(){return state.cash+state.savings+state.investments-state.debt}
function slotKey(slot){return SAVE_PREFIX+slot}
function getSlot(slot){try{const s=JSON.parse(localStorage.getItem(slotKey(slot)));return s&&s.version===3?s:null}catch(_e){return null}}

function openOverlay(id){$(id).classList.add("open")}
function closeOverlay(id){$(id).classList.remove("open")}
function closeAll(){document.querySelectorAll(".overlay.open").forEach(x=>x.classList.remove("open"))}
function characterAsset(id){return CHARACTER_ASSETS[id]||CHARACTER_ASSETS.aina}
function setCharacterArt(target,id){const el=typeof target==="string"?$(target):target;if(!el)return;const img=el.tagName==="IMG"?el:el.querySelector("img");if(img)img.src=characterAsset(id)}
function preloadAssets(){if(typeof Image==="undefined")return;const warm=src=>new Promise(resolve=>{const img=new Image();img.decoding="async";img.onload=img.onerror=resolve;img.src=src}),priority=[...Object.values(CHARACTER_ASSETS),"assets/interior-home.webp"],later=[...Object.values(LOCATION_INFO).filter(x=>x.scene&&x.scene!=="interior-home.webp").map(x=>`assets/${x.scene}`)];priority.forEach(warm);const queue=async()=>{for(const src of [...new Set(later)])await warm(src)};if(typeof requestIdleCallback==="function")requestIdleCallback(queue,{timeout:1800});else setTimeout(queue,500)}

function save(){if(state){state.updatedAt=Date.now();try{localStorage.setItem(slotKey(state.slot),JSON.stringify(state))}catch(_error){toast("Save failed","Browser storage is blocked or full. This session still works, but progress may not survive a refresh.","bad")}}updateSaveUI()}
function loadSlot(slot){const s=getSlot(slot);if(!s)return false;state=s;state.slot=slot;normalise();resolveLoadedConsequences(true);return true}
function updateSaveUI(){
  const saves=[1,2,3].map(getSlot).filter(Boolean),has=saves.length>0;
  $("loadBtn").classList.toggle("has-save",has);
  $("loadSubmessage").textContent=has?`${saves.length} saved ${saves.length===1?"life":"lives"} on this device`:"No Saved Life on this device currently";
}
function showMenu(){closeAll();$("game").classList.add("hidden");$("mainMenu").classList.remove("hidden");updateSaveUI()}
function enterGame(){closeAll();$("mainMenu").classList.add("hidden");$("game").classList.remove("hidden");render();centreMobileMap();if(state.activityReceipt)setTimeout(restoreActivityReceipt,0);else if(state.pendingOutcome)setTimeout(showPendingOutcome,0)}

function renderLoadSlots(){
  $("saveSlotList").innerHTML=[1,2,3].map(slot=>{const s=getSlot(slot);if(!s)return `<button class="save-slot" disabled><span class="slot-number">SLOT ${slot}</span><span><b>EMPTY SLOT</b><small>Start a New Game to place a life here.</small></span><em>EMPTY</em></button>`;const c=CHARACTERS.find(x=>x.id===s.characterId),m=MODES.find(x=>x.id===s.modeId);return `<button class="save-slot" data-load-slot="${slot}"><span class="slot-number">SLOT ${slot}</span><span><b>${esc(s.name)}</b><small>${esc(s.job)} · Day ${s.day}/${m?.days||"?"} · ${fmt(s.cash)} cash</small></span><em>LOAD →</em></button>`}).join("");
}

function renderSetup(){
  $("characterGrid").innerHTML=CHARACTERS.map(c=>`<button class="character-card ${selectedCharacter===c.id?"selected":""}" data-character="${c.id}"><div class="char-crop character-mini"><img src="${characterAsset(c.id)}" alt="Pixel character portrait for ${c.name}"></div><div><h4>${c.name}</h4><p><b>${c.job}</b> · ${fmt(c.dailyPay)}/shift</p><span class="tag">${c.advantage}</span><span class="tag bad">${c.challenge}</span><p class="emotional">${c.goal.story}</p></div></button>`).join("");
  $("modeGrid").innerHTML=MODES.map(m=>`<button class="mode-card ${selectedMode===m.id?"selected":""}" data-mode="${m.id}"><b>${m.name}</b><strong>${m.days}</strong><span>DAYS</span><span>${m.desc}</span></button>`).join("");
  $("slotPicker").innerHTML=[1,2,3].map(slot=>{const s=getSlot(slot);return `<button class="slot-pick ${selectedSlot===slot?"selected":""}" data-slot="${slot}"><b>SLOT ${slot}</b><small>${s?`${esc(s.name)} · Day ${s.day} · WILL BE REPLACED`:"Empty · ready for a new life"}</small></button>`}).join("");
  const c=CHARACTERS.find(x=>x.id===selectedCharacter),m=MODES.find(x=>x.id===selectedMode),occupied=getSlot(selectedSlot);
  $("selectionSummary").innerHTML=`<b>${c.job}</b><br>${m.name} · Report at Day ${m.days} · Save Slot ${selectedSlot}`;
  $("beginBtn").textContent=occupied?"REPLACE SLOT & START":"START DAY 1";
}

function renderIntro(){
  const c=character(),m=mode();setCharacterArt("introCharacterImage",c.id);$("introTitle").textContent=`Meet ${state.name}`;
  $("introBody").innerHTML=`<h3>${esc(c.job)} · Age ${state.age}</h3><p>${esc(c.intro)}</p><div class="story-facts"><span>YOUR PROBLEM<b>${esc(c.debtName)} · ${fmt(state.debt)}</b></span><span>YOUR TIME<b>${m.days} days until your report</b></span><span>YOUR ADVANTAGE<b>${esc(c.advantage)}</b></span><span>YOUR CHALLENGE<b>${esc(c.challenge)}</b></span></div><div class="story-goal"><b>YOUR GOAL: ${esc(c.goal.title)}</b><br>${esc(c.goal.story)}</div><div class="event-warning"><b>LIFE WILL INTERRUPT US</b>Random events can happen after activities. Some help, some hurt, and some will absolutely mess with the plan we just made. We will deal with whatever shows up.</div>`;
  openOverlay("introOverlay");
}

function statusEffects(){
  const s=Object.fromEntries(Object.entries(state.stats).map(([key,value])=>[key,Math.round(value)])),e=[];
  if(s.health>=75)e.push({name:"Healthy",text:"Better recovery from long sleep",type:"good"});
  if(s.health<=25)e.push({name:"Unwell",text:"Workouts and overtime unavailable",type:"bad"});
  if(s.energy<=20)e.push({name:"Exhausted",text:"Long activities unavailable",type:"bad"});
  if(s.stress>=80)e.push({name:"Burned Out",text:"No overtime or side hustles; slower learning",type:"bad"});
  else if(s.stress>=60)e.push({name:"Stress Warning",text:"Time to take a break",type:"bad"});
  if(s.stress<=25)e.push({name:"Calm",text:"Better recovery from long sleep",type:"good"});
  if(s.happiness>=75)e.push({name:"Good Mood",text:"Stronger social connections",type:"good"});
  if(state.caffeineToday>=4)e.push({name:"Caffeine Limit",text:"Sleep before more caffeine; crash due",type:"bad"});
  else if(state.caffeineToday>2||state.pendingCaffeinePenalty)e.push({name:"Caffeine Crash Due",text:"Next main sleep ends with an Energy crash",type:"bad"});
  if(!e.length)e.push({name:"Steady",text:"No active restrictions or bonuses",type:"neutral"});
  return e;
}
function explainEffects(){
  $("effectsExplanation").innerHTML=[
    ["Recovery","Health 75 or higher and Stress 25 or lower each add 8 Energy to sleep lasting at least six hours."],
    ["Restrictions","At 20 Energy or less, activities lasting four hours or more are unavailable, except recovery trips. At 25 Health or less, workouts and overtime are unavailable."],
    ["Stress","At 60 Stress, take a recovery break. At 80, overtime and side hustles stop; Skill gains lose 2 points (at least 1 remains), and adjusted Career XP gains lose 2 (at least 0 remains). When Stress displays 100, one-day recovery lowers it to 68, limits Energy to 20, and costs 6 Health and 5 Happiness."],
    ["Mood","At 75 Happiness or higher, positive Bonds gains receive 2 extra points."],
    ["Caffeine","All locations share one allowance. Pills count as two doses. The third dose queues a provisional 20-Energy crash after your next main sleep recovers Energy. Four doses is the limit. Midnight and short rests do not reset use; main sleep does."],
    ["Relationships","First date: Seeing Someone. New partners need at least five dates and ten elapsed days since the first date. Dates have a two-day cooldown. Existing partners keep their status."],
    ["Career","Promotion requires Skill 30 and the displayed Career XP goal. Skill and XP improve the chance; Stress lowers it. Job searches require Skill 25; Skill and Bonds improve the chance."],
    ["3 AM boundary","Finish your activity, then sleep until the next 7 AM. Multi-day recovery trips and hospital recovery already include rest."]
  ].map(([title,text])=>`<article><b>${title}</b><span>${text}</span></article>`).join("");openOverlay("effectsOverlay");
}

function repetitionCount(id){const h=state.actionUsage?.[id];return h?.lastDay===state.totalDays?h.count:0}
function repetitionScale(id){return ACTION_RULES[id]?.diminish?(repetitionCount(id)===0?1:repetitionCount(id)===1?.5:.25):1}
function repetitionRestriction(a){const rule=ACTION_RULES[a.id],h=state.actionUsage?.[a.id];if(!rule)return null;if(rule.daily&&(repetitionCount(a.id)>=rule.daily||(rule.legacy&&state[rule.legacy]===state.totalDays)))return rule.reason||`${a.title} already completed today · Available tomorrow`;if(rule.cooldown&&h){const left=rule.cooldown-(state.totalDays-h.lastDay);if(left>0)return`${a.id==="date"?"Give the relationship time":"Recruiter cooldown"} · Available in ${left} day${left===1?"":"s"}`}return null}
function recordActionUse(id){if(!ACTION_RULES[id])return;const count=repetitionCount(id);state.actionUsage[id]={lastDay:state.totalDays,count:count+1};const legacy=ACTION_RULES[id].legacy;if(legacy)state[legacy]=state.totalDays}
function socialDialogue(id){return SOCIAL_DIALOGUE[id][(state.actionCounts[id]||0)%SOCIAL_DIALOGUE[id].length]}
function relationshipStage(){return state.partnerEstablished||(state.dateCount>=5&&state.relationshipStartedDay!==null&&state.totalDays-state.relationshipStartedDay>=10)?"Dating":state.dateCount>=1?"Seeing Someone":"Single"}
function dateTitle(){return state.relationship==="Dating"?"Dinner with Partner":state.relationship==="Seeing Someone"?"Dinner with Someone You're Seeing":"Date with App Match"}
function dailyLivingCost(){return (72+state.dailyCostExtra)*mode().cost}
function expectedPay(mult=1){const amount=state.dailyPay*mult*mode().reward;return character().id==="mei"?`${fmt(amount*.85)}–${fmt(amount*1.15)}`:fmt(amount)}
function promotionChance(){return clamp(.25+state.stats.skill/200+state.careerXP/150-state.stats.stress/300,.15,.88)}
function jobSearchChance(){return clamp(.18+state.stats.skill/150+state.stats.bonds/350,.18,.78)}
function chanceText(value){return (value*100).toFixed(1)+"%"}
function productivity(){return mode().reward}
function promotionXPRequirement(){return 30+(Math.max(1,state.careerLevel)-1)*10}

function render(){
  if(!state)return;normalise();resolveLoadedConsequences();const c=character(),m=mode(),p=period(),progress=clamp(state.day/m.days*100);
  setCharacterArt("hudPortraitImage",c.id);setCharacterArt("sceneCharacterImage",c.id);if(!$("activityCharacter").classList.contains("sleeping"))setCharacterArt("activityCharacterImage",c.id);
  $("playerName").textContent=state.name;$("jobLabel").textContent=`${state.job} · Age ${state.age}`;$("chapterLabel").textContent=`Chapter: ${c.chapter}`;$("officeMapLabel").textContent=c.workplace.toUpperCase();
  const xpNeed=promotionXPRequirement();$("careerLevelLabel").textContent=`CAREER LV ${state.careerLevel}`;$("careerXpLabel").textContent=`${Math.round(state.careerXP)}/${xpNeed} XP`;$("careerFill").style.width=clamp(state.careerXP/xpNeed*100)+"%";
  $("dayLabel").textContent=`DAY ${state.day} / ${m.days}`;$("clockLabel").textContent=clockText();$("periodLabel").textContent=p.toUpperCase();$("modeLabel").textContent=`${m.name} · ${m.days}-day campaign`;$("yearFill").style.width=progress+"%";$("mapFrame").dataset.period=p;
  const statDefs=[["health","❤️","Health"],["energy","⚡","Energy"],["stress","🌡️","Stress"],["happiness","🙂","Happy"],["skill","🛠️","Skill"],["bonds","🤝","Bonds"]];
  $("statbar").innerHTML=statDefs.map(([id,icon,label])=>{const v=Math.round(state.stats[id]),inv=id==="stress",bad=inv?v>=80:v<=25,warn=inv?v>=60:v<=45,color=bad?"var(--red)":warn?"var(--gold)":"var(--mint)";return `<article class="stat"><div class="stat-head"><span><i class="ui-icon" aria-hidden="true">${icon}</i> ${label}</span><b>${v}/${id==="energy"?state.maxEnergy:100}</b></div><div class="stat-track"><i style="width:${v/(id==="energy"?state.maxEnergy:100)*100}%;background:${color}"></i></div></article>`}).join("");
  $("cashLabel").textContent=fmt(state.cash);$("savingsLabel").textContent=fmt(state.savings);$("investLabel").textContent=fmt(state.investments);$("debtLabel").textContent=fmt(state.debt);$("worthLabel").textContent=fmt(netWorth());const debtDays=30-state.totalDays%30,debtInterest=state.debt*(c.debtRate/100);$("debtCycleLabel").textContent=state.debt>0?`Next debt interest in ${debtDays}d · est. +${fmt(debtInterest)}`:"Debt cleared. The bank has lost one hobby.";
  $("incomeDetails").innerHTML=[[c.id==="mei"?"Base Project Pay":"Base Shift Pay",fmt(state.dailyPay)],[c.id==="mei"?"Expected project":"Expected normal shift",expectedPay()],[c.id==="mei"?"Expected rush work":"Expected overtime",expectedPay(6*1.5/8)],["Daily living cost",fmt(dailyLivingCost())],["Active protection / month",fmt(monthlyPremium())]].map(([label,value])=>`<div><span><i class="ui-icon" aria-hidden="true">${label.includes("Pay")||label.includes("Expected")?"💵":label.includes("protection")?"🛡️":"🧾"}</i> ${label}</span><b>${value}</b></div>`).join("");
  const goal=goalProgress();$("goalTitle").textContent=c.goal.title;$("goalStory").textContent=c.goal.story;$("goalPercent").textContent=Math.round(goal.pct)+"%";$("goalFill").style.width=goal.pct+"%";$("goalDetail").textContent=goal.detail;$("subgoalBox").innerHTML=subgoalHTML();
  $("effectsList").innerHTML=statusEffects().map(e=>`<article class="effect ${e.type}"><i class="ui-icon" aria-hidden="true">${e.name.includes("Caffeine")?"☕":e.name==="Exhausted"?"⚡":e.name.includes("Stress")||e.name==="Burned Out"?"🌡️":e.name==="Good Mood"?"🙂":e.name==="Healthy"||e.name==="Unwell"?"❤️":"🧘"}</i><div><b>${esc(e.name)}</b><span>${esc(e.text)}</span></div></article>`).join("");
  $("coverRow").innerHTML=Object.entries(COVERS).map(([id,x])=>{const future=x.available===false,unavailable=state.preExisting&&state.cover[id]==="off"&&(id==="medical"||id==="ci"),days=pendingCover(id)?Math.max(0,state.coverActivate[id]-state.totalDays):0,status=future?"V0.4":unavailable?"UNAVAILABLE":activeCover(id)?"ACTIVE":pendingCover(id)?`PENDING · ${days}D`:"OFF",cls=future||unavailable?"unavailable":activeCover(id)?"active":pendingCover(id)?"pending":"";return `<span class="cover-pill ${cls}">${x.icon}<br>${status}</span>`}).join("");
  updateHotspots();save();
}

function goalProgress(){const g=character().goal;if(g.type==="savings")return{pct:clamp(state.savings/g.target*100),detail:`${fmt(state.savings)} / ${fmt(g.target)}`};if(g.type==="debt")return{pct:clamp((g.start-state.debt)/(g.start-g.target)*100),detail:`${fmt(state.debt)} remaining · Target ${fmt(g.target)}`};const buffer=state.cash+state.savings;return{pct:clamp(buffer/g.target*100),detail:`${fmt(buffer)} / ${fmt(g.target)}`}}
function subgoalHTML(){const work=state.actionCounts.shift||0,study=(state.actionCounts.excel||0)+(state.actionCounts.powerbi||0)+(state.actionCounts.sculpt||0)+(state.actionCounts.communication||0);if(work<3)return `<b>NEXT STEP</b>Complete ${3-work} more normal ${3-work===1?"shift":"shifts"}.`;if(study<1)return `<b>NEXT STEP</b>Complete one course at College.`;if(state.stats.bonds<50)return `<b>NEXT STEP</b>Raise Bonds to 50. People are useful beyond networking.`;return `<b>NEXT STEP</b>Keep moving toward your main goal.`}

function isOpen(location){const [start,end]=LOCATION_INFO[location].open,h=hour();return h>=start&&h<end}
function updateHotspots(){document.querySelectorAll(".hotspot,.mobile-map-pin").forEach(b=>{const id=b.dataset.location,info=LOCATION_INFO[id],[start,end]=info.open,open=isOpen(id);b.classList.toggle("closed",!open);b.dataset.hours=start===0&&end===24?"OPEN 24 HOURS":open?`OPEN NOW · Closes at ${hourLabel(end)}`:`CLOSED · Opens ${hourLabel(start)}–${hourLabel(end)}`})}
function locationStatus(location){const info=LOCATION_INFO[location],[start,end]=info.open,hours=start===0&&end===24?"OPEN 24 HOURS":`${hourLabel(start)}–${hourLabel(end)}`;return `<span class="status-chip">◷ ${clockText()}</span><span class="status-chip">⚡ ${Math.round(state.stats.energy)}/${state.maxEnergy}</span><span class="status-chip">${isOpen(location)?"● OPEN":"× CLOSED"} · ${hours}</span>`}

function setScene(location,target="locationScene"){
  const info=LOCATION_INFO[location],panel=$(target),imageId=target==="locationScene"?"locationSceneImage":"activitySceneImage",img=$(imageId),asset=info.scene?`assets/${info.scene}`:"assets/pixel-town.webp";panel.classList.toggle("generic",!info.scene);img.classList.add("loading");img.onload=()=>img.classList.remove("loading");img.onerror=()=>{img.classList.remove("loading");toast("Scene did not load","The location is still usable while we fix the wallpaper.","bad")};img.src=asset;if(img.complete)img.classList.remove("loading");if(target==="locationScene")$("sceneLabel").textContent=info.label;
}
function openLocation(location){
  if(!isOpen(location))return toast(`${LOCATION_INFO[location].title} is closed`,hotspotHours(location),"bad");
  if(location==="bank"){state.at="bank";renderBank();openOverlay("bankOverlay");render();return}
  const info=LOCATION_INFO[location];state.at=location;$("locationKicker").textContent=info.kicker;$("locationTitle").textContent=location==="office"?character().workplace:info.title;$("locationSubtitle").textContent=info.subtitle;$("locationStatus").innerHTML=locationStatus(location);setScene(location);renderActions(location);openOverlay("locationOverlay");render();
}
function hotspotHours(location){const [s,e]=LOCATION_INFO[location].open;return s===0&&e===24?"Open 24 hours.":`Come back between ${hourLabel(s)} and ${hourLabel(e)}.`}

function caffeineActions(){return [{id:"coffee",icon:"☕",title:"Coffee",desc:"Instant Energy. Returns diminish when your bloodstream starts recognising the pattern.",hours:0,energy:0,cost:8,consumable:true,burst:"+⚡",run:coffee},
      {id:"tea",icon:"🫖",title:"Strong tea",desc:"Gentler instant Energy with less Stress than coffee.",hours:0,energy:0,cost:5,consumable:true,burst:"+⚡",run:()=>{takeCaffeine(1);adjust({energy:9,stress:1})}},
      {id:"drink",icon:"🥤",title:"Energy drink",desc:"The can promises focus. The can has no medical licence.",hours:0,energy:0,cost:6,consumable:true,burst:"+⚡",run:()=>{const gain=Math.max(8,20-state.caffeineToday*3);takeCaffeine(1);adjust({energy:gain,health:-1,stress:4})}},
      {id:"pill",icon:"💊",title:"Caffeine pills",desc:"Counts as two stimulant doses. We are not turning the circulatory system into a speedrun.",hours:0,energy:0,cost:12,consumable:true,burst:"!!",run:()=>{const gain=Math.max(10,28-state.caffeineToday*4);takeCaffeine(2);adjust({energy:gain,health:-2,stress:6})}}].map(a=>({...a,desc:a.desc+` ${state.caffeineToday} of 4 doses used since sleep.${state.caffeineToday+(a.id==="pill"?2:1)>2?" This queues a 20-Energy crash after your next main sleep.":" Third dose queues an Energy crash after sleep."}`}))}
function takeCaffeine(doses){state.caffeineToday+=doses;if(state.caffeineToday>2)state.pendingCaffeinePenalty=20}
function actionData(location){
  const c=character(),workNames=c.id==="aina"?["Design shift","Client revisions","Pitch for senior role","Freelance logo job"]:c.id==="hakim"?["Office shift","After-hours overtime","Ask for promotion","Network upstairs"]:["Client project","Rush project","Raise your rates","Pitch new clients"];
  const common={
    home:[
      {id:"sleep",icon:"🛏️",title:"Sleep until 7 AM",desc:"Restores about 8 Energy per hour, capped at 58. Healthy and Calm bonuses need at least six hours.",hours:0,energy:0,burst:"Zzz",run:sleep},
      {id:"relax",icon:"🧘",title:"Relax",desc:`Energy +${Math.round(18*repetitionScale("relax"))}, Stress −${Math.round(8*repetitionScale("relax"))}, Happiness +${Math.round(4*repetitionScale("relax"))}. Daily rewards: full, then 50%, then 25%.`,hours:2,energy:-18*repetitionScale("relax"),burst:"...",run:()=>adjust({energy:18,stress:-8,happiness:4},0,"",repetitionScale("relax"))},
      {id:"side",icon:"💻",title:"Side hustle",desc:"One client job per day. Flexible income, but your main career still pays in XP.",hours:4,energy:24,burst:"RM",run:()=>{const earn=state.dailyPay*random(.35,.65)*(c.trait==="flexible"?1.25:1)*mode().reward;gainCash(earn,"Side hustle");adjust({skill:2,stress:4})}},
      {id:"call",icon:"📞",title:"Call a Friend",desc:"6 PM–1 AM · Once per day. Energy −3, Bonds +4, Stress −3; A good mood improves Bonds.",hours:1,energy:3,burst:"CHAT",lock:()=>hour()>=18||hour()<1?null:"Calls are available 6 PM–1 AM",run:()=>{adjust({bonds:4,stress:-3});state.lastDialogue=socialDialogue("call")}},
      {id:"movie",icon:"🎮",title:"Movie or Game Night",desc:"7 PM–midnight · Once per day. Energy +6, Happiness +6, Stress −4.",hours:2,energy:-6,burst:"PLAY",lock:()=>hour()>=19?null:"Movie or Game Night starts at 7 PM",run:()=>{adjust({energy:6,happiness:6,stress:-4});state.lastDialogue=socialDialogue("movie")}},
      ...caffeineActions(),
      {id:"supplement",icon:"🧴",title:"Daily supplement",desc:"Small Health and Energy support. No transformation montage included.",hours:0,energy:0,cost:10,consumable:true,burst:"+",lock:()=>state.supplementToday?"Already taken today":null,run:()=>{state.supplementToday=true;adjust({energy:6,health:1})}}
    ],
    office:[
      {id:"shift",icon:"🧑‍💼",title:workNames[0],desc:`One eight-hour ${c.id==="mei"?"project":"shift"} per day, starting 7–10 AM. Expected income ${expectedPay()}.`,hours:8,energy:18,burst:"WORK",lock:()=>hour()<7||hour()>10?"Normal shifts start between 7 and 10 AM":null,run:()=>workReward(1,4,4)},
      {id:"overtime",icon:"🌙",title:workNames[1],desc:`One six-hour block per day from 6 PM. Expected income ${expectedPay(6*1.5/8)}.`,hours:6,energy:24,burst:"OT",lock:()=>hour()<18?"Overtime starts after 6 PM":null,run:()=>workReward(6*1.5/8,5,8)},
      {id:"promote",icon:"📈",title:workNames[2],desc:`Adds RM20 base pay. Needs Skill 30 and ${promotionXPRequirement()} Career XP. Skill and experience help; Stress makes it harder.`,hours:3,energy:12,burst:"?",lock:()=>Math.round(state.stats.skill)<30?"Requires Skill 30":Math.round(state.careerXP)<promotionXPRequirement()?`Requires Career XP ${promotionXPRequirement()}`:hour()<7||hour()>=18?"Management is here 7 AM–6 PM":null,run:attemptPromotion},
      {id:"search",icon:"🔎",title:workNames[3],desc:"Adds RM10 base pay. Needs Skill 25; applications reopen after 14 days. Skill and Bonds help.",hours:5,energy:16,burst:"→",lock:()=>Math.round(state.stats.skill)<25?"Requires Skill 25":state.totalDays-state.lastJobSearchDay<14?`Try again in ${14-(state.totalDays-state.lastJobSearchDay)} days`:null,run:jobSearch}
    ],
    college:[
      {id:"excel",icon:"📊",title:"Excel & Spreadsheet Systems",desc:"Practical organisation, formulas and the power to frighten coworkers with pivots.",hours:4,energy:14,cost:160,burst:"Σ",run:()=>{skillGain(c.id==="hakim"?9:7);state.careerXP+=c.id==="hakim"?5:2}},
      {id:"powerbi",icon:"📉",title:"Power BI & Data Stories",desc:"Turn messy data into clean decisions and colourful rectangles.",hours:6,energy:20,cost:320,burst:"BI",lock:()=>Math.round(state.stats.skill)<22?"Requires Skill 22":null,run:()=>{skillGain(c.id==="hakim"?12:10);state.careerXP+=4}},
      {id:"sculpt",icon:"🗿",title:"Sculpting & Visual Form",desc:"Creative training. Surprisingly useful for design, patience and thinking in shapes.",hours:4,energy:16,cost:220,burst:"✦",run:()=>{skillGain(c.id==="aina"?11:7);adjust({happiness:4,stress:-2})}},
      {id:"communication",icon:"🎤",title:"Communication Lab",desc:"Present, negotiate and speak without your thoughts leaving through the fire exit.",hours:5,energy:18,cost:260,burst:"...",run:()=>{skillGain(8);adjust({bonds:5,stress:1},5)}}
    ],
    gym:[
      {id:"walk",icon:"🚶",title:"Walk and stretch",desc:"Low drama. High usefulness.",hours:1,energy:6,burst:"STEP",run:()=>adjust({health:3,stress:-3,happiness:1})},
      {id:"workout",icon:"🏋️",title:"Full workout",desc:"Spend Energy to eventually own more Energy.",hours:2,energy:20,burst:"REP",run:()=>{state.maxEnergy=clamp(state.maxEnergy+1,100,120);adjust({health:7,stress:-4,happiness:2})}},
      {id:"recovery",icon:"🧖",title:"Recovery session",desc:"Professional assistance with being made of meat.",hours:1,energy:-20,cost:80,burst:"BREATHE",run:()=>adjust({energy:20,stress:-6,health:2})}
    ],
    adviser:Object.entries(COVERS).map(([id,x])=>({id:"cover-"+id,icon:x.icon,title:x.available===false?`${x.title} · V0.4`: `${state.cover[id]==="off"?"Apply for":state.cover[id]==="pending"?"Cancel pending":"Cancel"} ${x.title} Insurance`,desc:x.available===false?`${x.benefit}. No premium is charged in V0.3.6.`:`${x.benefit}. ${fmt(x.premium)}/month. We can review the other plans after this.`,hours:1,energy:2,burst:"COVER",returnToLocation:true,lock:()=>x.available===false?"Life / TPD events arrive in V0.4":state.preExisting&&state.cover[id]==="off"&&(id==="medical"||id==="ci")?"New application unavailable after major diagnosis":null,run:()=>toggleCover(id)})),
    cafe:[
      ...caffeineActions(),
      {id:"friend",icon:"☕",title:"Lunch with Best Friend",desc:"Once per day. Bonds +9, Happiness +6, Stress −3; A good mood improves Bonds. RM35 buys lunch, not friendship.",hours:2,energy:8,cost:35,burst:"CHAT",run:()=>{adjust({bonds:9,happiness:6,stress:-3});state.lastDialogue=socialDialogue("friend")}},
      {id:"network",icon:"🤝",title:"Coffee with Recruiter",desc:"Occasional networking, once every 7 days. Bonds +4, Skill +1, Stress +1, base Career XP +2 before mode, trait and burnout modifiers.",hours:2,energy:10,cost:25,burst:"LINK",run:()=>{adjust({bonds:4,skill:1,stress:1},2);state.lastDialogue=socialDialogue("network")}},
      {id:"park",icon:"🌳",title:"Sit in the Park",desc:`Free. Energy +${Math.round(10*repetitionScale("park"))}, Happiness +${Math.round(4*repetitionScale("park"))}, Stress −${Math.round(5*repetitionScale("park"))}. Daily rewards: full, then 50%, then 25%.`,hours:1,energy:-10*repetitionScale("park"),burst:"...",run:()=>adjust({energy:10,happiness:4,stress:-5},0,"",repetitionScale("park"))},
      {id:"date",icon:"❤️",title:dateTitle(),desc:`${state.relationship} · Needs Bonds 35. Allow two days between dates. Bonds +12, Happiness +9, Stress −2.`,hours:3,energy:12,cost:80,burst:"♥",lock:()=>Math.round(state.stats.bonds)<35?"Requires Bonds 35":null,run:()=>{if(state.relationshipStartedDay===null)state.relationshipStartedDay=state.totalDays;state.dateCount++;state.relationship=relationshipStage();if(state.relationship==="Dating")state.partnerEstablished=true;state.lastDialogue=socialDialogue("date");adjust({bonds:12,happiness:9,stress:-2})}}
    ],
    airport:[
      {id:"watch",icon:"👀",title:"People-watch",desc:"Free. Sit down and observe reunions, arguments and one man sprinting toward Gate C.",hours:1,energy:-5,burst:"...",run:()=>{adjust({energy:5,happiness:3,stress:-3,skill:1});state.lastDialogue="A child waves at every arriving passenger. Three strangers wave back. Okay, that was nice."}},
      {id:"weekend",icon:"🧳",title:"Weekend trip",desc:"Three days elsewhere. Your laundry remains local.",hours:72,energy:6,cost:450,burst:"AWAY",recovery:true,lock:()=>state.cash<450?"Need RM450 cash":null,run:()=>adjust({energy:62,happiness:12,stress:-16})},
      {id:"domestic",icon:"✈️",title:"Five-day vacation",desc:"Proper recovery with airport food pricing.",hours:120,energy:8,cost:1500,burst:"HOLIDAY",recovery:true,lock:()=>state.cash<1500?"Need RM1,500 cash":null,run:()=>adjust({energy:100,happiness:18,stress:-22,health:3})},
      {id:"bigtrip",icon:"🌏",title:"Ten-day holiday",desc:"Your bank app will also experience a change of scenery.",hours:240,energy:10,cost:3500,burst:"FAR",recovery:true,lock:()=>state.cash<3500?"Need RM3,500 cash":null,run:()=>adjust({energy:100,happiness:26,stress:-32,health:5})}
    ]
  };return (common[location]||[]).map(a=>location==="college"?{...a,desc:a.desc+" Once per named course per day; finish by 9 PM."}:a);
}

function actionRestriction(a,location=""){const repeat=repetitionRestriction(a);if(repeat)return repeat;const own=a.lock?.();if(own)return own;const dose=a.id==="pill"?2:["coffee","tea","drink"].includes(a.id)?1:0;if(dose&&state.caffeineToday+dose>4)return state.caffeineToday>=4?"Caffeine allowance used up. Main sleep resets it":`This needs ${dose} caffeine doses; only ${4-state.caffeineToday} remains. Main sleep resets the allowance`;if(location==="college"&&hour()+a.hours>LOCATION_INFO.college.open[1])return`Course would finish after ${hourLabel(LOCATION_INFO.college.open[1])}`;if(Math.round(state.stats.stress)>=80&&["overtime","side"].includes(a.id))return"You are burned out. Recover before overtime or side hustles";if(Math.round(state.stats.health)<=25&&["overtime","workout"].includes(a.id))return"Your Health is too low for a workout or overtime";if(Math.round(state.stats.energy)<=20&&a.hours>=4&&!a.recovery)return"You are exhausted. Recover before a four-hour or longer activity";return null}
function renderActions(location){const open=isOpen(location),actions=actionData(location);$("actionList").innerHTML=actions.map(a=>{const reason=!open&&location!=="home"?hotspotHours(location):actionRestriction(a,location)||((a.energy>0&&Math.round(state.stats.energy)<Math.round(a.energy))?`This takes ${Math.round(a.energy)} Energy; you have ${Math.round(state.stats.energy)}`:a.cost&&state.cash<a.cost?`Need ${fmt(a.cost)}`:null);return `<button class="activity" data-activity="${a.id}" data-place="${location}" ${reason?"disabled":""}><span class="activity-icon">${a.icon}</span><span><b>${esc(a.title)}</b><small>${esc(a.desc)}</small>${reason?`<small class="locked-reason">${esc(reason)}</small>`:""}</span><span class="activity-costs">${a.id==="sleep"||a.hours?`<span><i class="ui-icon" aria-hidden="true">🕒</i> ${formatDuration(a.id==="sleep"?(hour()<7?7-hour():31-hour()):a.hours)}</span>`:"<span>INSTANT</span>"}${a.energy?`<span class="energy"><i class="ui-icon" aria-hidden="true">⚡</i> Energy ${a.energy>0?"−":"+"}${Math.abs(Math.round(a.energy))}</span>`:""}${a.cost?`<span class="money"><i class="ui-icon" aria-hidden="true">💵</i> ${fmt(a.cost)}</span>`:""}</span></button>`}).join("")}
function formatDuration(hours){const minutes=Math.round(hours*60),h=Math.floor(minutes/60),m=minutes%60;return minutes>=1440&&minutes%1440===0?`${minutes/1440} day${minutes===1440?"":"s"}`:h?`${h} hr${h===1?"":"s"}${m?` ${m} min`:""}`:`${m} min`}

function doActivity(location,id){
  const a=actionData(location).find(x=>x.id===id);if(!a)return;if(!isOpen(location))return toast(`${LOCATION_INFO[location].title} is closed`,hotspotHours(location),"bad");
  const reason=actionRestriction(a,location);if(reason)return toast("Locked",reason,"bad");if(a.energy>0&&Math.round(state.stats.energy)<Math.round(a.energy))return toast("Not enough Energy","Go home, rest or consume something legally caffeinated.","bad");if(a.cost&&state.cash<a.cost)return toast("Not enough cash",`You need ${fmt(a.cost)}. The button has checked twice.`,"bad");
  activityFunding=[];sleepNotes=[];const before=snapshot(),startedAt=absoluteMinutes();state.lastDialogue="";if(a.cost)spend(a.cost,a.title);if(a.energy>0)state.stats.energy-=a.energy;a.run();recordActionUse(a.id);if(a.hours>0)advanceTime(a.hours);state.totals.actions++;state.actionCounts[a.id]=(state.actionCounts[a.id]||0)+1;normalise();
  const crisis=maybeBurnoutCrash();if(!crisis&&a.id!=="sleep"&&!a.recovery&&crossedSleepBoundary(startedAt))forceMainSleep();normalise();state.pendingOutcome=buildPostActivityOutcome(a);const after=snapshot(),results=diffResults(before,after,a);results.push(...sleepNotes);if(crisis)results.unshift({label:"Burnout crash · 1 day lost",type:"stress-bad"});if(state.pendingOutcome?.notice)results.unshift({label:state.pendingOutcome.notice,type:"stress-bad"});activityFunding=[];state.lastNarrator=narratorFor(a.id);closeOverlay("locationOverlay");showActivityScene(location,a,results);render();
}
function snapshot(){return{time:absoluteMinutes(),cash:state.cash,energy:state.stats.energy,health:state.stats.health,stress:state.stats.stress,happiness:state.stats.happiness,skill:state.stats.skill,bonds:state.stats.bonds,career:state.careerXP,ledgerRefs:new Set(state.ledger)}}
function diffResults(b,a,act){const items=[],transactions=state.ledger.filter(entry=>!b.ledgerRefs.has(entry)).reverse(),grouped=new Map();for(const entry of transactions)grouped.set(entry.label,(grouped.get(entry.label)||0)+entry.amount);if(grouped.size){for(const [label,amount] of grouped)items.push({label:`${label} ${amount>=0?"+":"−"}${fmt(Math.abs(amount))}`,type:amount>=0?"money-good":"money-bad"})}else if(a.cash!==b.cash){const d=a.cash-b.cash;items.push({label:`${d>0?"+":"−"}${fmt(Math.abs(d))}`,type:d>0?"money-good":"money-bad"})}for(const part of activityFunding)items.push({label:`${part.label} ${fmt(part.amount)}`,type:"money-bad"});for(const [key,label] of [["energy","Energy"],["health","Health"],["stress","Stress"],["happiness","Happiness"],["skill","Skill"],["bonds","Bonds"],["career","Career XP"]]){const d=Math.round(a[key])-Math.round(b[key]);if(!d)continue;let type=key;if(key==="energy")type=d>0?"energy-good":"energy-bad";if(key==="stress")type=d>0?"stress-bad":"stress-good";if(key==="happiness")type="happy";items.push({label:`${label} ${d>0?"+":""}${d}`,type})}const elapsed=(a.time-b.time)/60;if(elapsed>0)items.push({label:`Time spent: ${formatDuration(elapsed)}`,type:"time"});return items}
function finishPostActivity(){checkEndpoint();if(pendingReturnLocation){const back=pendingReturnLocation;pendingReturnLocation=null;openLocation(back)}render()}
function resultIcon(type){return ({health:"❤️","energy-good":"⚡","energy-bad":"⚡","stress-good":"🌡️","stress-bad":"🌡️",happy:"🙂",skill:"🛠️",career:"💼",bonds:"🤝",time:"🕒"})[type]||"💵"}
function showActivityScene(location,a,results){state.activityReceipt={location,action:{id:a.id,title:a.title,icon:a.icon,burst:a.burst,returnToLocation:a.returnToLocation},results,text:state.lastDialogue||state.lastNarrator};setScene(location,"activityScene");$("activityTitle").textContent=a.title;$("activityBurst").textContent=a.burst||a.icon;$("activityResultChips").innerHTML=results.map(x=>`<span class="result-chip ${x.type}"><i class="ui-icon" aria-hidden="true">${resultIcon(x.type)}</i> ${esc(x.label)}</span>`).join("")||`<span class="result-chip">Done</span>`;$("activityResultText").innerHTML=state.lastDialogue?esc(state.lastDialogue).replace(/\n/g,"<br>"):esc(state.lastNarrator);const sleeping=a.id==="sleep";$("activityScene").classList.toggle("sleep-scene",sleeping);$("activityCharacter").classList.toggle("sleeping",sleeping);$("activityCharacterImage").src=sleeping?"assets/character-sleep.webp":characterAsset(state.characterId);$("activityCharacterImage").alt=sleeping?`${state.name} sleeping`:`${state.name} doing ${a.title}`;pendingReturnLocation=results.some(x=>x.label.includes("mandatory sleep"))?"home":a.returnToLocation===false?null:location;openOverlay("activityOverlay");pendingAfterActivity=()=>state.pendingOutcome?showPendingOutcome():finishPostActivity()}

function narratorFor(id){const lines={sleep:["You slept. Capitalism continued without supervision.","Morning restored. The inbox has regenerated."],shift:["A shift was completed. Your employer has recorded the miracle.","Money earned. Time irrecoverable."],overtime:["Overtime complete. Your chair now knows you better than your friends."],coffee:["Coffee deployed. Your bloodstream has accepted the patch."],tea:["Tea consumed. Civilisation remains possible."],drink:["Energy acquired. The can declines responsibility."],pill:["Caffeine pill consumed. Your heart has opened a support ticket."],relax:["You relaxed. Nothing collapsed during the two-hour experiment."],side:["Side hustle complete. The laptop is now your second employer."],workout:["Workout complete. Gravity remains undefeated."],excel:["Spreadsheets learned. Cells now fear you."],powerbi:["Dashboard complete. The rectangles are communicating."],sculpt:["You made a shape on purpose. Art has accepted the paperwork."],communication:["You spoke clearly. Everyone survived."],friend:["Your friend made time for you. Preventive maintenance works on humans too."],park:["You sat in a park for free. The economy is furious."],watch:["You watched humanity pass through security screening."],weekend:["Trip complete. Your laundry waited faithfully."],domestic:["Vacation complete. Your email used this time to reproduce."],bigtrip:["Holiday complete. Your bank balance has seen the world too."]};return pick(lines[id]||["Action complete. The numbers have filed their report."])}

function adjust(changes,career=0,context="",rewardScale=1){const c=character(),prod=productivity();for(const [k,v] of Object.entries(changes)){let amount=v;if(k==="skill"&&v>0){if(c.trait==="creative")amount*=1.2;amount*=prod;if(Math.round(state.stats.stress)>=80)amount=Math.max(1,amount-2)}if(k==="stress"&&v>0&&(c.trait==="driven"||(c.trait==="creative"&&context==="work")))amount*=1.2;if(k==="bonds"&&v>0&&Math.round(state.stats.happiness)>=75)amount+=2;state.stats[k]+=amount*rewardScale}if(career){let gain=career*prod;if(c.trait==="driven")gain*=1.2;if(Math.round(state.stats.stress)>=80)gain=Math.max(0,gain-2);state.careerXP+=gain}}
function skillGain(amount){adjust({skill:amount,stress:2},2)}
function workReward(mult,careerGain,stress){const freelance=character().id==="mei",variance=freelance?random(.85,1.15):1,earned=state.dailyPay*mult*mode().reward*variance;gainCash(earned,"Work income");state.lastDialogue=freelance?"Client work complete. Payment received.":"Work complete. Payment received.";adjust({stress,skill:1},careerGain,"work")}
function attemptPromotion(){const need=promotionXPRequirement(),chance=promotionChance();if(Math.random()<chance){state.careerLevel++;state.dailyPay+=20;state.job=`Senior ${state.job.replace("Senior ","")}`;state.careerXP=Math.max(0,state.careerXP-need);adjust({happiness:8,stress:3},0,"work");state.lastDialogue=`Promotion approved. Shift pay rises by RM20 to ${fmt(state.dailyPay)}. New meetings: countless.`}else{state.careerXP+=5;adjust({stress:5,happiness:-2},0,"work");state.lastDialogue="Management said ‘soon,’ a unit of time not recognised by science."}}
function jobSearch(){state.lastJobSearchDay=state.totalDays;const chance=jobSearchChance();if(Math.random()<chance){state.dailyPay+=10;state.job=state.job.includes("Senior")?state.job:`Senior ${state.job}`;adjust({happiness:6,stress:-3});state.lastDialogue=`Offer received. Shift pay rises by RM10 to ${fmt(state.dailyPay)}.`}else{adjust({stress:2,skill:1});state.lastDialogue="No offer. You gained experience receiving automated emails. Applications reopen in 14 days."}}
function coffee(){const gain=Math.max(4,14-state.caffeineToday*4);takeCaffeine(1);adjust({energy:gain,stress:2});if(gain<=6)state.lastDialogue=`Energy +${gain}. Your receptors have formed a union.`}
function sleep(){
  const h=hour(),hoursToMorning=h<7?7-h:24-h+7;
  advanceTime(hoursToMorning,true);
  let gain=Math.min(58,Math.round(hoursToMorning*8));
  if(hoursToMorning>=6&&Math.round(state.stats.health)>=75)gain+=8;
  if(hoursToMorning>=6&&Math.round(state.stats.stress)<=25)gain+=8;
  const before=state.stats.energy;state.stats.energy=clamp(before+gain,0,state.maxEnergy);
  sleepNotes.push({label:`Sleep recovery: Energy +${Math.round(state.stats.energy)-Math.round(before)}`,type:"energy-good"});
  if(state.caffeineToday>2)state.pendingCaffeinePenalty=20;
  applyPendingCaffeineCrash();state.caffeineToday=0;
  adjust({stress:-6,health:1});state.at="home";
}
function absoluteMinutes(){return (state.totalDays-1)*1440+state.minutes}
function crossedSleepBoundary(start){const minute=start%1440,next=start+(minute<180?180-minute:1620-minute);if(minute>=180&&minute<420)return true;return absoluteMinutes()>=next}
function forceMainSleep(){sleepNotes.push({label:"3 AM boundary: mandatory sleep",type:"time"});sleep();pendingReturnLocation="home"}
function resolveLoadedConsequences(recoverLateSave=false){
  const before=snapshot();
  if(maybeBurnoutCrash()){
    const notice="Burnout crash: one day lost. Your workload stopped for recovery.";
    if(state.pendingOutcome){state.pendingOutcome.notice=notice;state.pendingOutcome.impacts.push(["Burnout crash","One day lost","bad"])}
    else state.pendingOutcome={kind:"recovery",title:"Burnout recovery",text:notice,impacts:[["Recovery time","One day","bad"]]};
    for(const [key,label] of [["health","Health"],["energy","Energy"],["stress","Stress"],["happiness","Happiness"]]){const delta=Math.round(snapshot()[key])-Math.round(before[key]);if(delta)state.pendingOutcome.impacts.push([label,delta,(key==="stress"?delta<0:delta>0)?"good":"bad"])}
  }
  if(recoverLateSave&&state.minutes>=180&&state.minutes<420&&!state.activityReceipt){
    sleepNotes=[];const before=snapshot();forceMainSleep();normalise();const a=actionData("home").find(a=>a.id==="sleep");
    const results=diffResults(before,snapshot(),a).concat(sleepNotes);
    state.activityReceipt={location:"home",action:{id:"sleep",title:"Mandatory sleep",icon:"🛏️"},results,text:"It is past 3 AM. Main sleep is complete."};
  }
}
function restoreActivityReceipt(){const r=state.activityReceipt;if(r){state.lastDialogue=r.text;showActivityScene(r.location,r.action,r.results)}}

function maybeBurnoutCrash(){if(Math.round(state.stats.stress)<100)return false;advanceTime(24);state.lastBurnoutDay=state.totalDays;state.stats.stress=68;state.stats.energy=Math.min(state.stats.energy,20);state.stats.health-=6;state.stats.happiness-=5;state.lastDialogue="Stress hit 100. Your body ended the productivity experiment for us: one day lost, Health down, and burnout still needs recovery.";normalise();return true}

function gainCash(amount,label){state.cash+=amount;state.totals.earned+=amount;addLedger(label,amount)}
function spend(amount,label){state.cash-=amount;state.totals.spent+=amount;addLedger(label,-amount);if(state.cash<0){const gap=-state.cash;state.cash=0;return drawFromLayers(gap)}return[]}
function drawFromLayers(amount){const used=[];let left=amount,take=Math.min(left,state.savings);if(take>0){state.savings-=take;left-=take;used.push({label:"Savings used",amount:take})}if(left>0){take=Math.min(left,state.investments);if(take>0){state.investments-=take;left-=take;used.push({label:"Investments sold",amount:take})}}if(left>0){state.debt+=left;used.push({label:"New emergency debt",amount:left})}activityFunding.push(...used);return used}
function addLedger(label,amount){state.ledger.unshift({day:state.day,time:clockText(),label,amount});state.ledger=state.ledger.slice(0,60)}
function advanceTime(hours,deferCaffeine=false){state.minutes+=hours*60;while(state.minutes>=1440){state.minutes-=1440;state.day++;state.totalDays++;processNewDay()}}
function applyPendingCaffeineCrash(){if(!state.pendingCaffeinePenalty)return;state.pendingCaffeinePenalty=0;const before=state.stats.energy;state.stats.energy=Math.max(0,before-20);sleepNotes.push({label:`Caffeine crash: Energy −${Math.round(before)-Math.round(state.stats.energy)}`,type:"energy-bad"});state.lastDialogue="Main sleep restored Energy, then the caffeine crash applied once. Your caffeine allowance is now reset."}

function processNewDay(){state.supplementToday=false;const living=dailyLivingCost(),protection=monthlyPremium()/30;spend(living,"Daily living costs");if(protection>0){spend(protection,"Insurance premiums");state.totals.premiums+=protection}if(state.totalDays%30===0&&state.debt>0){const interest=state.debt*(character().debtRate/100);state.debt+=interest;addLedger("Debt interest",-interest);toast("Debt interest added",`${fmt(interest)} was added to the balance. We should probably deal with that.`,"bad")}if(state.investments>0){const before=state.investments;state.investments*=1+random(-.004,.0048);state.totals.investmentGains+=state.investments-before}for(const id of Object.keys(COVERS)){if(COVERS[id].available!==false&&pendingCover(id)&&state.coverActivate[id]&&state.totalDays>=state.coverActivate[id]){state.cover[id]="active";toast(`${COVERS[id].title} is active`,`The waiting period is over. This protection can now help during eligible events.`,"good")}}}
function toggleCover(id){if(COVERS[id]?.available===false){state.lastDialogue=`${COVERS[id].title} arrives with the V0.4 disability system. No application or premium is active yet.`;return}if(state.cover[id]==="off"){state.cover[id]="pending";state.coverActivate[id]=state.totalDays+7;state.lastDialogue=`${COVERS[id].title} application accepted. Coverage activates after 7 days.`}else{state.cover[id]="off";state.coverActivate[id]=null;state.lastDialogue=`${COVERS[id].title} cancelled. Future events have updated their plans.`}}

function renderBank(){const c=character(),days=30-state.totalDays%30,estimate=state.debt*(c.debtRate/100);$("debtNote").innerHTML=`<b>${esc(c.debtName)}</b> · ${c.debtRate.toFixed(2)}% interest every 30 days · Next interest in ${days} day${days===1?"":"s"}: about ${fmt(estimate)}.`;$("bankSummary").innerHTML=[["cash","Cash",fmt(state.cash),`Earned ${fmt(state.totals.earned)}`],["savings","Savings",fmt(state.savings),`Lifetime deposited ${fmt(state.totals.saved)}`],["investments","Investments",fmt(state.investments),`Contributed ${fmt(state.totals.invested)} · Gain ${fmt(state.totals.investmentGains)}`],["debt","Debt",fmt(state.debt),`Lifetime repaid ${fmt(state.totals.debtPaid)}`]].map(x=>`<article class="bank-stat" data-bank-stat="${x[0]}"><span>${x[1]}</span><b>${x[2]}</b><small>${x[3]}</small></article>`).join("");$("ledger").innerHTML=state.ledger.length?state.ledger.map(x=>`<div class="ledger-entry"><time>Day ${x.day}<br>${x.time}</time><span>${esc(x.label)}</span><b class="${x.amount>=0?"good":"bad"}">${x.amount>=0?"+":"−"}${fmt(Math.abs(x.amount))}</b></div>`).join(""):`<div class="empty-note">No transactions yet. The bank is enjoying the silence.</div>`}
function showBankFeedback(type,amount){const routes={save:["cash","savings","💰","SAVINGS"],withdraw:["savings","cash","💵","CASH"],invest:["cash","investments","📈","INVESTMENTS"],sell:["investments","cash","💵","CASH"],debt:["cash","debt","🧾","DEBT"]},route=routes[type],box=$("bankFeedback");if(!route||!box)return;box.innerHTML=`<span>${route[2]} ${fmt(amount)} → ${route[3]}</span>`;box.classList.remove("show");void box.offsetWidth;box.classList.add("show");document.querySelectorAll(`[data-bank-stat="${route[0]}"],[data-bank-stat="${route[1]}"]`).forEach(el=>{el.classList.remove("bank-pulse");void el.offsetWidth;el.classList.add("bank-pulse")})}
function bankMaxAmount(type){if(type==="withdraw")return state.savings;if(type==="sell")return state.investments;if(type==="debt")return Math.min(state.cash,state.debt);return state.cash}
function bankTransaction(type){const input=$("bankAmount"),usingMax=input.dataset.max==="true";let amount=Math.max(0,usingMax?bankMaxAmount(type):Number(input.value)||0);if(!amount)return toast("Nothing available","MAX checked the selected account and found RM0.","bad");const startedAt=absoluteMinutes(),transactionBefore=snapshot();if(Math.round(state.stats.energy)<1)return toast("No Energy","Even banking requires one final human effort.","bad");let ok=true,label="",delta=0;if(type==="save"&&state.cash>=amount){state.cash-=amount;state.savings+=amount;state.totals.saved+=amount;label="Savings deposit";delta=-amount}else if(type==="withdraw"&&state.savings>=amount){state.savings-=amount;state.cash+=amount;label="Savings withdrawal";delta=amount}else if(type==="invest"&&state.cash>=amount){state.cash-=amount;state.investments+=amount;state.totals.invested+=amount;label="Investment purchase";delta=-amount}else if(type==="sell"&&state.investments>=amount){state.investments-=amount;state.cash+=amount;label="Investment sale";delta=amount}else if(type==="debt"&&state.cash>=Math.min(amount,state.debt)&&state.debt>0){amount=Math.min(amount,state.debt);state.cash-=amount;state.debt-=amount;state.totals.debtPaid+=amount;label="Debt payment";delta=-amount}else ok=false;if(!ok)return toast("Transaction declined","The source balance is insufficient. The bank noticed immediately.","bad");delete input.dataset.max;input.value="500";input.placeholder="";state.stats.energy-=1;advanceTime(.5);addLedger(label,delta);state.lastNarrator=type==="debt"?"The bank acknowledges your sacrifice and remains emotionally unavailable.":"Money moved. No tiny trucks were observed.";normalise();if(crossedSleepBoundary(startedAt)){activityFunding=[];sleepNotes=[];forceMainSleep();normalise();closeOverlay("bankOverlay");state.lastDialogue="Online banking finished. The 3 AM boundary sent you home for main sleep.";showActivityScene("home",{id:"sleep",title:"Mandatory sleep",icon:"🛏️"},diffResults(transactionBefore,snapshot(),{hours:0}).concat(sleepNotes))}renderBank();showBankFeedback(type,amount);render();toast(label,`${fmt(amount)} processed · ${clockText()}`,"good");checkEndpoint()}

function personalisedStoryText(beat){return beat.text.replaceAll(character().name,state.name)}
function settleOutcome(outcome,before){normalise();const crisis=maybeBurnoutCrash();const after=snapshot(),labels={health:"Health",energy:"Energy",stress:"Stress",happiness:"Happiness",skill:"Skill",bonds:"Bonds",career:"Career XP"};outcome.impacts=outcome.impacts.filter(x=>!Object.values(labels).includes(x[0])&&x[0]!=="Happy");for(const [key,label] of Object.entries(labels)){const delta=Math.round(after[key])-Math.round(before[key]);if(delta)outcome.impacts.push([label,delta,(key==="stress"?delta<0:delta>0)?"good":"bad"])}if(crisis){outcome.notice="Burnout crash: one day lost. Rest before taking on more work.";outcome.impacts.push(["Burnout crash","One day lost","bad"])}return outcome}
function buildGoalOutcome(){if(state.goalCompleted||goalProgress().pct<100)return null;const before=snapshot();state.goalCompleted=true;adjust({energy:5,happiness:10,stress:-8});return settleOutcome({kind:"goal",title:character().goal.title,text:`${state.name} completed the main life goal. The problems did not vanish, but one of them has finally stopped shouting.`,impacts:[["Happiness",10,"good"],["Stress",-8,"good"],["Energy",5,"good"]]},before)}
function buildStoryOutcome(){state.storySeen=state.storySeen||{};const beat=(STORY_BEATS[state.characterId]||[]).find(x=>!state.storySeen[x.id]&&x.condition());if(!beat)return null;state.storySeen[beat.id]=true;const before=snapshot(),impacts=beat.effect();return settleOutcome({kind:"story",id:beat.id,impacts},before)}
function buildEventOutcome(action){if((!action.hours&&action.id!=="sleep")||Math.random()>mode().event)return null;const eligible=EVENTS.filter(e=>{const h=state.eventHistory[e.id]||{count:0,lastDay:-999};return(!e.actions||e.actions.includes(action.id))&&(!e.condition||e.condition())&&(!e.max||h.count<e.max)&&(!e.cooldown||state.totalDays-h.lastDay>=e.cooldown)});if(!eligible.length)return null;const quietWeight=60,total=eligible.reduce((sum,e)=>sum+e.weight,quietWeight);let roll=Math.random()*total;if(roll<quietWeight)return null;roll-=quietWeight;let chosen=eligible[eligible.length-1];for(const event of eligible){roll-=event.weight;if(roll<=0){chosen=event;break}}const history=state.eventHistory[chosen.id]||{count:0,lastDay:-999};state.eventHistory[chosen.id]={count:history.count+1,lastDay:state.totalDays};state.totals.events++;activityFunding=[];const before=snapshot(),impacts=chosen.effect();return settleOutcome({kind:"event",id:chosen.id,impacts},before)}
function buildPostActivityOutcome(action){return buildGoalOutcome()||buildStoryOutcome()||buildEventOutcome(action)}
function maybeStoryBeat(){const outcome=buildStoryOutcome();if(!outcome)return false;state.pendingOutcome=outcome;showPendingOutcome();save();return true}
function maybeEvent(action){const outcome=buildEventOutcome(action);if(!outcome)return false;state.pendingOutcome=outcome;showPendingOutcome();save();return true}
function clearPendingOutcome(){state.pendingOutcome=null;closeOverlay("eventOverlay");finishPostActivity()}
function showPendingOutcome(){const outcome=state.pendingOutcome;if(!outcome)return finishPostActivity();if(outcome.kind==="goal"||outcome.kind==="recovery")return showGoalComplete(outcome);if(outcome.kind==="story"){const beat=(STORY_BEATS[state.characterId]||[]).find(x=>x.id===outcome.id);if(beat)return showStoryBeat(beat,outcome.impacts,outcome.notice)}if(outcome.kind==="event"){const event=EVENTS.find(x=>x.id===outcome.id);if(event)return showEvent({...event,text:event.text+(outcome.notice?" "+outcome.notice:"")},outcome.impacts)}state.pendingOutcome=null;finishPostActivity()}
function showStoryBeat(beat,impacts,notice=""){$("eventKicker").textContent="CHARACTER STORY";$("eventTitle").textContent=beat.title;$("eventBody").innerHTML=`<p class="event-copy">${esc(personalisedStoryText(beat)+(notice?" "+notice:""))}</p><div class="impact-list">${impacts.map(x=>`<div class="impact-row ${x[2]}"><span>${esc(x[0])}</span><b>${formatImpactValue(x[0],x[1])}</b></div>`).join("")}</div><div class="event-actions"><button class="pixel-btn primary" id="eventContinue">KEEP GOING</button></div>`;openOverlay("eventOverlay");$("eventContinue").onclick=clearPendingOutcome}
function showGoalComplete(outcome){$("eventKicker").textContent=outcome.kind==="recovery"?"RECOVERY":"LIFE GOAL COMPLETE";$("eventTitle").textContent=outcome.title;$("eventBody").innerHTML=`<p class="event-copy">${esc(outcome.text+(outcome.notice?" "+outcome.notice:""))}</p><div class="impact-list">${outcome.impacts.map(x=>`<div class="impact-row ${x[2]}"><span>${esc(x[0])}</span><b>${formatImpactValue(x[0],x[1])}</b></div>`).join("")}</div><div class="event-actions"><button class="pixel-btn primary" id="eventContinue">${outcome.kind==="recovery"?"CONTINUE":"KEEP BUILDING"}</button></div>`;openOverlay("eventOverlay");$("eventContinue").onclick=clearPendingOutcome}

function formatImpactValue(label,value){
  if(typeof value!=="number")return esc(value);
  const money=/cash|money|income|cost|paid|payout|benefit|bonus|repair|investment|savings|debt/i.test(label);
  const sign=value>0?"+":value<0?"−":"";
  return `${sign}${money?fmt(Math.abs(value)):Math.abs(Math.round(value))}`;
}

const EVENTS=[
  {id:"bonus",type:"good",title:"Unexpected bonus",text:"Someone noticed your work before assigning more of it.",weight:6,actions:["shift","overtime"],cooldown:30,max:3,effect:()=>{const n=500*mode().reward;gainCash(n,"Bonus");return[["Cash",n,"good"]]}},
  {id:"meeting",type:"good",title:"Meeting cancelled",text:"A normal-shift meeting vanished. An entire hour has returned from the dead.",weight:8,actions:["shift"],cooldown:7,max:6,effect:()=>{adjust({energy:18,stress:-6,happiness:3});return[["Energy",18,"good"],["Stress",-6,"good"]]}},
  {id:"holiday",type:"good",title:"Surprise public holiday",text:"You wake up to a free day. Nobody knows who approved it. Nobody is asking questions.",weight:4,actions:["sleep"],cooldown:30,max:3,effect:()=>{adjust({energy:28,stress:-10,happiness:6});return[["Energy",28,"good"],["Happy",6,"good"]]}},
  {id:"friendfood",type:"good",title:"A friend brings food",text:"Your support network arrives carrying carbohydrates.",weight:5,actions:["shift","side","relax"],cooldown:14,max:5,condition:()=>state.stats.bonds>=45,effect:()=>{adjust({energy:12,happiness:5,bonds:2});return[["Energy",12,"good"],["Bonds",2,"good"]]}},
  {id:"laptop",type:"bad",title:"Laptop failure",text:"The fan makes one heroic noise and joins your ancestors.",weight:5,actions:["side","excel","powerbi","sculpt","communication"],cooldown:45,max:2,effect:()=>eventCost(1200,"Laptop repair")},
  {id:"dental",type:"bad",title:"Dental trouble",text:"A tiny tooth has produced a full-size invoice.",weight:5,cooldown:90,max:2,effect:()=>{adjust({health:-2,stress:4});return eventCost(850,"Dental treatment")}},
  {id:"rent",type:"bad",title:"Rent increase",text:"Your landlord has discovered inflation and wishes to participate.",weight:3,max:1,effect:()=>{state.dailyCostExtra+=6;return[["Daily costs","+RM6/day","bad"]]}},
  {id:"family",type:"bad",title:"Family needs help",text:"Family does not appear as a budget category until it absolutely does.",weight:3,cooldown:30,max:5,effect:()=>{adjust({bonds:4,stress:4});return eventCost(900,"Family support")}},
  {id:"robbery",type:"bad",title:"Phone snatched",text:"A stranger has completed an extremely efficient transfer of ownership.",weight:2,actions:["friend","network","park","date","watch","weekend","domestic","bigtrip"],cooldown:120,max:2,condition:()=>state.day>=10,effect:()=>eventCost(900,"Replacement phone")},
  {id:"festive",type:"good",title:"Festive open house",text:"Food, relatives and twelve separate questions about your life choices.",weight:3,actions:["sleep","friend","park"],cooldown:30,max:4,effect:()=>{adjust({bonds:8,happiness:6,energy:5,stress:2});return[["Bonds",8,"good"],["Happiness",6,"good"]]}},
  {id:"marketup",type:"good",title:"Markets rise",text:"Opening the investment screen was briefly enjoyable.",weight:3,cooldown:10,max:12,condition:()=>state.investments>=500,effect:()=>{const n=state.investments*.06;state.investments+=n;state.totals.investmentGains+=n;return[["Investment gain",n,"good"]]}},
  {id:"marketdown",type:"bad",title:"Markets fall",text:"The red number would like you to make an emotional decision.",weight:3,cooldown:10,max:12,condition:()=>state.investments>=500,effect:()=>{const n=state.investments*.07;state.investments-=n;state.totals.investmentGains-=n;return[["Investment loss",-n,"bad"]]}},
  {id:"dengue",type:"major",title:"Dengue admission",text:"A mosquito has interrupted the financial year.",weight:1.1,actions:["park","weekend","domestic","bigtrip"],cooldown:120,max:2,condition:()=>state.day>=15,effect:()=>medicalEvent(8500,4,12,false)},
  {id:"accident",type:"major",title:"Road accident",text:"You survive. Your schedule and savings are less fortunate.",weight:.7,actions:["weekend","domestic","bigtrip"],cooldown:150,max:2,condition:()=>state.day>=25,effect:()=>medicalEvent(18000,7,18,false)},
  {id:"critical",type:"major",title:"Critical illness",text:"Treatment begins. Ordinary bills continue their perfect attendance.",weight:.24,max:1,condition:()=>state.day>=45&&!state.preExisting,effect:()=>medicalEvent(72000,18,28,true)}
];
function fundingImpacts(parts){return parts.map(x=>[x.label,-x.amount,"bad"])}
function eventCost(amount,label){amount*=mode().severity;const funding=spend(amount,label);return[[label,-amount,"bad"],...fundingImpacts(funding)]}
function medicalEvent(cost,days,healthLoss,critical){cost*=mode().severity;let paid=0,impacts=[];if(activeCover("medical")){paid=Math.max(0,(cost-500)*.8);cost-=paid;state.totals.claims+=paid;impacts.push(["Medical paid",paid,"good"])}else if(pendingCover("medical"))impacts.push(["Medical Card","Pending · claim not payable yet","bad"]);else impacts.push(["Medical Card","No active cover","bad"]);const funding=spend(cost,"Medical cost");impacts.push(["You paid",-cost,"bad"],...fundingImpacts(funding));adjust({health:-healthLoss,energy:-35,stress:14,happiness:-8});if(critical){state.preExisting=true;if(activeCover("ci")){state.cash+=100000;state.totals.claims+=100000;addLedger("CI benefit",100000);impacts.push(["CI benefit",100000,"good"])}else if(pendingCover("ci"))impacts.push(["Critical Illness","Pending · no lump sum yet","bad"]);else impacts.push(["Income runway","No CI benefit","bad"])}advanceTime(days*24);impacts.push(["Recovery time",`${days} days`,"bad"]);return impacts}
function showEvent(event,impacts){$("eventKicker").textContent=event.type==="major"?"MAJOR EVENT":event.type==="good"?"GOOD NEWS":"LIFE EVENT";$("eventTitle").textContent=event.title;$("eventBody").innerHTML=`<p class="event-copy">${esc(event.text)}</p><div class="impact-list">${impacts.map(x=>`<div class="impact-row ${x[2]}"><span>${esc(x[0])}</span><b>${formatImpactValue(x[0],x[1])}</b></div>`).join("")}</div><div class="event-actions"><button class="pixel-btn primary" id="eventContinue">CONTINUE</button></div>`;openOverlay("eventOverlay");$("eventContinue").onclick=clearPendingOutcome}

function checkEndpoint(){if(state.day<=mode().days||state.reportedAt===mode().days)return;state.reportedAt=mode().days;showReport()}
function showReport(){const m=mode(),goal=goalProgress(),worth=netWorth(),score=clamp(45+worth/2500+(state.stats.health+state.stats.happiness+state.stats.bonds)/8-state.stats.stress/5+goal.pct/5),grade=score>=85?"A":score>=70?"B":score>=55?"C":score>=40?"D":"F";$("reportTitle").textContent=m.days===360?`Happy birthday, ${state.name}.`:`Day ${m.days}: You remain operational.`;const next=MODES[MODES.findIndex(x=>x.id===m.id)+1];$("reportBody").innerHTML=`<div class="grade">${grade}</div><div class="report-grid"><article class="report-stat"><span>NET WORTH</span><b>${fmt(worth)}</b></article><article class="report-stat"><span>GOAL</span><b>${Math.round(goal.pct)}%</b></article><article class="report-stat"><span>ENERGY</span><b>${Math.round(state.stats.energy)}</b></article><article class="report-stat"><span>DEBT REPAID</span><b>${fmt(state.totals.debtPaid)}</b></article><article class="report-stat"><span>PROTECTION PAID</span><b>${fmt(state.totals.premiums)}</b></article><article class="report-stat"><span>CLAIMS RECEIVED</span><b>${fmt(state.totals.claims)}</b></article></div><p><b>Narrator:</b> ${reportComment(grade,goal.pct)}</p><div class="event-actions">${next?`<button class="pixel-btn primary" id="continueCampaign">CONTINUE TO ${next.name.toUpperCase()}</button>`:`<button class="pixel-btn primary" id="nextYear">START YEAR ${state.year+1}</button>`}<button class="pixel-btn" id="reportMenu">MAIN MENU</button></div>`;openOverlay("reportOverlay");if(next)$("continueCampaign").onclick=()=>{state.modeId=next.id;state.reportedAt=0;closeOverlay("reportOverlay");toast("Campaign extended",`New report target: Day ${next.days}. The bills are delighted.`,"good");render()};else $("nextYear").onclick=()=>{state.year++;state.age++;state.day=1;state.minutes=420;state.reportedAt=0;state.stats.health-=1;closeOverlay("reportOverlay");toast(`Age ${state.age}`,"A new year begins. Your subscriptions already renewed.","good");render()};$("reportMenu").onclick=showMenu}
function reportComment(grade,goal){if(grade==="A")return"Disturbingly competent. Please remain humble around the furniture.";if(goal>=100)return"The goal is complete. The rest of the life remains aggressively available.";if(grade==="F")return"You have discovered several exciting ways to convert money into consequences.";return"A legally recognisable life. Some numbers improved. Others have retained counsel."}

function normaliseBalanceFields(){
  if(!state.actionUsage||typeof state.actionUsage!=="object"||Array.isArray(state.actionUsage))state.actionUsage={};
  for(const [id,rule] of Object.entries(ACTION_RULES)){
    const usage=state.actionUsage[id];
    if(usage&&(!Number.isInteger(usage.lastDay)||!Number.isInteger(usage.count)||usage.count<0))delete state.actionUsage[id];
    if(!state.actionUsage[id]&&rule.legacy&&state[rule.legacy]>=1)state.actionUsage[id]={lastDay:state[rule.legacy],count:1};
  }
  if(!Number.isFinite(state.dateCount))state.dateCount=Math.max(state.actionCounts.date||0,state.relationship==="Dating"?3:state.relationship==="Seeing Someone"?1:0);
  state.dateCount=Math.max(0,Math.floor(state.dateCount));
  if(!Number.isFinite(state.relationshipStartedDay))state.relationshipStartedDay=state.dateCount?state.totalDays:null;
  if(typeof state.partnerEstablished!=="boolean")state.partnerEstablished=state.relationship==="Dating";
  state.relationship=relationshipStage();
  if(state.relationship==="Dating")state.partnerEstablished=true;
  if(!state.activityReceipt)state.activityReceipt=null;
  if(state.pendingCaffeinePenalty>0)state.pendingCaffeinePenalty=20;
  state.rulesVersion=6;
}
function normalise(){if(!state.actionCounts)state.actionCounts={};if(!state.storySeen)state.storySeen={};if(!state.eventHistory)state.eventHistory={};if(!state.cover)state.cover={medical:"off",ci:"off",life:"off"};if(!state.coverActivate)state.coverActivate={medical:null,ci:null,life:null};if(state.event_rent&&!state.eventHistory.rent)state.eventHistory.rent={count:1,lastDay:state.totalDays||1};if(!Number.isFinite(state.lastSideHustleDay))state.lastSideHustleDay=0;if(!Number.isFinite(state.lastJobSearchDay))state.lastJobSearchDay=-999;if(!Number.isFinite(state.lastShiftDay))state.lastShiftDay=-999;if(!Number.isFinite(state.lastOvertimeDay))state.lastOvertimeDay=-999;if(!Number.isFinite(state.lastBurnoutDay))state.lastBurnoutDay=0;if(!Number.isFinite(state.pendingCaffeinePenalty))state.pendingCaffeinePenalty=0;if(typeof state.goalCompleted!=="boolean")state.goalCompleted=false;if(!state.pendingOutcome)state.pendingOutcome=null;if(!Number.isFinite(state.careerLevel))state.careerLevel=1;if(!Number.isFinite(state.careerXP))state.careerXP=0;normaliseBalanceFields();state.cover.life="off";state.coverActivate.life=null;for(const k of Object.keys(state.stats))state.stats[k]=clamp(state.stats[k],0,k==="energy"?state.maxEnergy:100);state.cash=Math.max(0,state.cash);state.savings=Math.max(0,state.savings);state.investments=Math.max(0,state.investments);state.debt=Math.max(0,state.debt)}
function toast(title,text,type=""){const stack=$("toastStack"),key=`${title}|${text}`,existing=[...stack.children].find(x=>x.dataset.key===key);if(existing){clearTimeout(existing._timer);stack.appendChild(existing);existing._timer=setTimeout(()=>existing.remove(),3200);return}while(stack.children.length>=3)stack.firstElementChild.remove();const el=document.createElement("div");el.className=`toast ${type}`;el.dataset.key=key;el.innerHTML=`<strong>${esc(title)}</strong><span>${esc(text)}</span>`;stack.appendChild(el);el._timer=setTimeout(()=>el.remove(),3200)}

function centreMobileMap(){if(typeof window==="undefined"||!window.matchMedia("(max-width: 520px)").matches)return;const viewport=$("mapViewport");if(!viewport)return;setTimeout(()=>{viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2},0)}

document.addEventListener("click",e=>{
  const close=e.target.closest("[data-close]");if(close)return closeOverlay(close.dataset.close);
  const char=e.target.closest(".character-card[data-character]");if(char){selectedCharacter=char.dataset.character;const c=CHARACTERS.find(x=>x.id===selectedCharacter);$("nameInput").value=c.name;renderSetup();return}
  const modeBtn=e.target.closest("[data-mode]");if(modeBtn){selectedMode=modeBtn.dataset.mode;renderSetup();return}
  const slot=e.target.closest("[data-slot]");if(slot){selectedSlot=Number(slot.dataset.slot);renderSetup();return}
  const load=e.target.closest("[data-load-slot]");if(load){if(loadSlot(Number(load.dataset.loadSlot)))enterGame();return}
  const loc=e.target.closest("[data-location]");if(loc){openLocation(loc.dataset.location);return}
  const act=e.target.closest("[data-activity]");if(act){doActivity(act.dataset.place,act.dataset.activity);return}
  const amount=e.target.closest("[data-amount]");if(amount){const input=$("bankAmount");if(amount.dataset.amount==="max"){input.value="";input.placeholder="MAX FOR ACTION";input.dataset.max="true"}else{input.value=amount.dataset.amount;input.placeholder="";delete input.dataset.max}return}
  const bank=e.target.closest("[data-bank]");if(bank){bankTransaction(bank.dataset.bank);return}
});

$("newGameBtn").onclick=()=>{selectedCharacter="aina";selectedMode="easy";selectedSlot=[1,2,3].find(x=>!getSlot(x))||1;$("nameInput").value="Aina";renderSetup();openOverlay("setupOverlay")};
$("loadBtn").onclick=()=>{renderLoadSlots();openOverlay("loadOverlay")};
$("howBtn").onclick=()=>openOverlay("helpOverlay");$("helpBtn").onclick=()=>openOverlay("helpOverlay");$("effectsHelp").onclick=explainEffects;
$("beginBtn").onclick=()=>{state=newState(selectedCharacter,selectedMode,$("nameInput").value.trim()||CHARACTERS.find(x=>x.id===selectedCharacter).name,selectedSlot);enterGame();renderIntro();save()};
$("introContinue").onclick=()=>{closeOverlay("introOverlay");toast("Day 1",`${state.name} has entered adulthood. No receipt was provided.`,"good")};
$("activityContinue").onclick=()=>{closeOverlay("activityOverlay");$("activityCharacter").classList.remove("sleeping");setCharacterArt("activityCharacterImage",state.characterId);const next=pendingAfterActivity;pendingAfterActivity=null;state.activityReceipt=null;save();if(next)next()};
$("bankAmount").oninput=()=>{delete $("bankAmount").dataset.max;$("bankAmount").placeholder=""};
$("menuBtn").onclick=()=>openOverlay("pauseOverlay");$("goHomeBtn").onclick=()=>openLocation("home");
$("pauseHelpBtn").onclick=()=>{closeOverlay("pauseOverlay");openOverlay("helpOverlay")};$("resetRequestBtn").onclick=()=>{closeOverlay("pauseOverlay");openOverlay("resetOverlay")};
$("resetConfirmBtn").onclick=()=>{if(state)localStorage.removeItem(slotKey(state.slot));state=null;closeAll();showMenu();toast("Life deleted","The slot has been returned to its original packaging.","bad")};
$("mainMenuBtn").onclick=showMenu;

if(typeof window!=="undefined")window.addEventListener("resize",centreMobileMap);
preloadAssets();updateSaveUI();showMenu();centreMobileMap();
