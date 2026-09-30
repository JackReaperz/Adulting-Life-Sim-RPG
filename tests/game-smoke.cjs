"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(...names) { names.forEach((name) => this.values.add(name)); }
  remove(...names) { names.forEach((name) => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const next = force === undefined ? !this.contains(name) : Boolean(force);
    next ? this.add(name) : this.remove(name);
    return next;
  }
}

function makeElement(id = "") {
  const node = {
    id,
    tagName: id.endsWith("Image") ? "IMG" : "DIV",
    classList: new FakeClassList(),
    dataset: {},
    style: {},
    children: [],
    textContent: "",
    innerHTML: "",
    value: "",
    complete: true,
    disabled: false,
    appendChild(child) {
      if (child.parentNode) child.parentNode.children = child.parentNode.children.filter((item) => item !== child);
      this.children.push(child);
      child.parentNode = this;
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((item) => item !== this);
    },
    querySelector() { return null; },
    closest() { return null; }
  };
  Object.defineProperty(node, "firstElementChild", { get() { return this.children[0] || null; } });
  return node;
}

const elements = new Map();
const document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, makeElement(id));
    return elements.get(id);
  },
  createElement() { return makeElement(); },
  querySelectorAll() { return []; },
  addEventListener() {}
};

const storage = new Map();
const localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); }
};

const sandbox = {
  console,
  document,
  localStorage,
  setTimeout: () => 1,
  clearTimeout: () => {},
  Math: Object.create(Math),
  Intl
};
sandbox.globalThis = sandbox;

const source = fs.readFileSync("dist/game.js", "utf8") + `
globalThis.__gameTest = {
  newState, normalise, render, save, loadSlot, doActivity, openLocation,
  bankTransaction, toast, maybeStoryBeat, formatImpactValue, actionData,
  actionRestriction, statusEffects, EVENTS, buildEventOutcome, bankMaxAmount, advanceTime, sleep, snapshot, diffResults, enterGame, restoreActivityReceipt, explainEffects, maybeBurnoutCrash, buildStoryOutcome, expectedPay, dailyLivingCost, monthlyPremium, repetitionScale, promotionChance, jobSearchChance,
  setState(value) { state = value; },
  getState() { return state; },
  getPendingActivity() { return pendingAfterActivity; }
};`;
vm.runInNewContext(source, sandbox, { filename: "dist/game.js" });
const game = sandbox.__gameTest;

function fresh(character = "hakim", mode = "easy", slot = 1) {
  const value = game.newState(character, mode, character[0].toUpperCase() + character.slice(1), slot);
  game.setState(value);
  sandbox.Math.random = () => 0.99;
  game.render();
  return value;
}

// Existing V0.3 saves remain readable and missing V0.3.1 fields are migrated.
const migrated = game.newState("aina", "easy", "Aina", 1);
delete migrated.storySeen;
migrated.cover.life = "active";
delete migrated.lastJobSearchDay;
storage.set("adulting-life-v03-slot-1", JSON.stringify(migrated));
assert.equal(game.loadSlot(1), true);
game.normalise();
assert.deepEqual(Object.keys(game.getState().storySeen), []);
assert.equal(game.getState().cover.life, "off");
assert.equal(game.getState().lastJobSearchDay, -999);

// Work consumes Energy and time, then produces an inspectable result scene.
let state = fresh();
const initialEnergy = state.stats.energy;
game.doActivity("office", "shift");
assert.equal(state.minutes, 900);
assert.ok(state.stats.energy < initialEnergy);
assert.ok(document.getElementById("activityOverlay").classList.contains("open"));
assert.match(document.getElementById("activityResultChips").innerHTML, /Energy -18/);
assert.match(document.getElementById("careerXpLabel").textContent, /\/30 XP/);

// Insurance returns to the insurance panel, and its HUD state becomes pending.
state = fresh("aina");
state.minutes = 600;
game.doActivity("adviser", "cover-medical");
assert.equal(state.cover.medical, "pending");
document.getElementById("activityContinue").onclick();
assert.ok(document.getElementById("locationOverlay").classList.contains("open"));
assert.match(document.getElementById("coverRow").innerHTML, /PENDING/);

// Pending applications do not charge premiums; a new day explains its living cost.
state = fresh("hakim");
state.minutes = 1380;
state.cover = { medical: "pending", ci: "pending", life: "pending" };
state.coverActivate = { medical: 8, ci: 8, life: 8 };
const cashBeforeSleep = state.cash;
game.doActivity("home", "sleep");
assert.equal(Math.round(cashBeforeSleep - state.cash), 61);
assert.match(document.getElementById("activityResultChips").innerHTML, /Daily living costs/);
assert.doesNotMatch(document.getElementById("activityResultChips").innerHTML, /Insurance premiums/);
assert.ok(document.getElementById("activityScene").classList.contains("sleep-scene"));

// Bank changes are immediately visible in totals and the ledger.
state = fresh("mei");
state.minutes = 600;
document.getElementById("bankAmount").value = "500";
game.bankTransaction("save");
assert.equal(Math.round(state.savings), 1400);
assert.equal(Math.round(state.totals.saved), 500);
assert.match(document.getElementById("bankSummary").innerHTML, /Lifetime deposited/);
assert.match(document.getElementById("ledger").innerHTML, /Savings deposit/);
assert.match(document.getElementById("bankFeedback").innerHTML, /RM.*500/);

// Side hustles scale from shift pay, pay less than a full shift, and allow one client per day.
state = fresh("hakim", "normal");
const side = game.actionData("home").find((action) => action.id === "side");
const sideCash = state.cash;
sandbox.Math.random = () => 0.5;
game.doActivity("home", "side");
assert.ok(state.cash - sideCash < state.dailyPay);
assert.equal(state.lastSideHustleDay, state.totalDays);
assert.equal(game.actionRestriction(game.actionData("home").find((action) => action.id === "side")), "No more client work today");

// Caffeine cannot fund an infinite work loop, and Stress 100 causes a real crash.
state = fresh("hakim", "normal");
state.caffeineToday = 4;
assert.equal(game.actionRestriction(game.actionData("home").find((action) => action.id === "coffee")), "Caffeine allowance used up. Main sleep resets it");
state.caffeineToday = 0;
state.stats.stress = 99;
const dayBeforeCrash = state.totalDays;
game.doActivity("home", "drink");
assert.ok(state.totalDays > dayBeforeCrash);
assert.equal(state.stats.stress, 68);
assert.match(document.getElementById("activityResultChips").innerHTML, /Burnout crash/);

// Event definitions carry context and recurrence rules.
const meeting = game.EVENTS.find((event) => event.id === "meeting");
const laptop = game.EVENTS.find((event) => event.id === "laptop");
assert.deepEqual(Array.from(meeting.actions), ["shift"]);
assert.ok(laptop.cooldown >= 30);
assert.ok(laptop.max <= 2);

// Character beats are one-time and use stat formatting rather than currency formatting.
state = fresh("hakim");
state.day = 4;
state.actionCounts.shift = 2;
assert.equal(game.maybeStoryBeat(), true);
assert.equal(state.storySeen.hakim_extra, true);
assert.match(document.getElementById("eventBody").innerHTML, /Skill|Career XP/);
assert.doesNotMatch(document.getElementById("eventBody").innerHTML, /Career XP<\/span><b>\+RM/);
assert.equal(game.maybeStoryBeat(), false);
assert.equal(game.formatImpactValue("Cash", 400).includes("RM"), true);
assert.equal(game.formatImpactValue("Energy", 4), "+4");

// V0.3.4 keeps protection honest: Life/TPD is visible but cannot take premiums yet.
state = fresh("aina");
const lifeAction = game.actionData("adviser").find((action) => action.id === "cover-life");
assert.match(game.actionRestriction(lifeAction, "adviser"), /V0\.4/);
assert.match(document.getElementById("coverRow").innerHTML, /V0\.4/);

// Career progression uses flat raises, rising XP needs and cooldowns instead of compounding forever.
state = fresh("hakim");
state.minutes = 600;
state.stats.skill = 40;
state.careerXP = 60;
sandbox.Math.random = () => 0;
const payBeforePromotion = state.dailyPay;
game.doActivity("office", "promote");
assert.equal(state.dailyPay, payBeforePromotion + 20);
assert.equal(state.careerLevel, 2);
assert.equal(state.careerXP, 30);

state = fresh("mei");
state.minutes = 600;
state.stats.skill = 40;
sandbox.Math.random = () => 0;
const payBeforeSearch = state.dailyPay;
game.doActivity("office", "search");
assert.equal(state.dailyPay, payBeforeSearch + 10);
assert.match(game.actionRestriction(game.actionData("office").find((action) => action.id === "search"), "office"), /14 days/);

// Paid work is limited by the day, and College refuses courses that run beyond closing.
state = fresh("aina");
state.minutes = 420;
sandbox.Math.random = () => 0.99;
game.doActivity("office", "shift");
assert.match(game.actionRestriction(game.actionData("office").find((action) => action.id === "shift"), "office"), /already completed/);
state = fresh("aina");
state.minutes = 20 * 60;
state.stats.skill = 30;
assert.match(game.actionRestriction(game.actionData("college").find((action) => action.id === "powerbi"), "college"), /finish after/);

// Sleep recovery scales with hours, and the caffeine penalty survives the refill.
state = fresh("hakim");
state.minutes = 23 * 60;
state.stats.energy = 20;
state.caffeineToday = 3;
sandbox.Math.random = () => 0.99;
game.doActivity("home", "sleep");
assert.equal(Math.round(state.stats.energy), 58);
assert.equal(state.pendingCaffeinePenalty, 0);

// Goal completion queues a visible one-time scene, and Mei no longer starts almost finished.
state = fresh("mei");
assert.ok(state.cash + state.savings < 12000);
state.cash = 11100;
state.savings = 900;
state.minutes = 600;
sandbox.Math.random = () => 0.99;
game.doActivity("cafe", "park");
assert.equal(state.goalCompleted, true);
assert.equal(state.pendingOutcome.kind, "goal");

// A quiet outcome remains possible even if Critical Illness is the only eligible event.
state = fresh("hakim");
state.day = 45;
state.totalDays = 45;
state.eventHistory = Object.fromEntries(game.EVENTS.filter((event) => event.id !== "critical").map((event) => [event.id, { count: event.max || 99, lastDay: 45 }]));
let rolls = [0, 0];
sandbox.Math.random = () => rolls.shift() ?? 0;
assert.equal(game.buildEventOutcome(game.actionData("office").find((action) => action.id === "shift")), null);

// Once selected, an event and its consequences are saved before Continue, so reload cannot erase it.
state = fresh("hakim", "easy", 2);
state.day = 45;
state.totalDays = 45;
state.minutes = 420;
state.goalCompleted = true;
state.storySeen = Object.fromEntries(["hakim_extra", "hakim_family", "hakim_review"].map((id) => [id, true]));
state.eventHistory = Object.fromEntries(game.EVENTS.filter((event) => event.id !== "critical").map((event) => [event.id, { count: event.max || 99, lastDay: 45 }]));
rolls = [0, 0.999]; // Salaried shifts no longer consume a variance roll.
sandbox.Math.random = () => rolls.shift() ?? 0.999;
game.doActivity("office", "shift");
assert.equal(state.pendingOutcome.kind, "event");
assert.equal(state.pendingOutcome.id, "critical");
assert.equal(JSON.parse(storage.get("adulting-life-v03-slot-2")).pendingOutcome.id, "critical");

// Bank MAX resolves against the selected action's source balance.
state = fresh("mei");
state.investments = 700;
assert.equal(game.bankMaxAmount("withdraw"), state.savings);
assert.equal(game.bankMaxAmount("sell"), 700);
assert.equal(game.bankMaxAmount("debt"), Math.min(state.cash, state.debt));

// Map notifications stay inside the three-item limit and duplicate notices collapse.
const stack = document.getElementById("toastStack");
stack.children = [];
game.toast("A", "1");
game.toast("B", "2");
game.toast("C", "3");
game.toast("D", "4");
game.toast("D", "4");
assert.equal(stack.children.length, 3);
assert.equal(stack.children.filter((item) => item.dataset.key === "D|4").length, 1);

// V0.3.5 migration retains V0.3.4 salary, relationship, restrictions and outcomes.
state = fresh("hakim", "normal", 3);
state.rulesVersion = 4;
state.dailyPay = 230;
state.relationship = "Dating";
state.lastShiftDay = 1;
state.pendingOutcome = {kind:"event", id:"meeting", impacts:[["Energy", 6, "good"]]};
delete state.dateCount;
delete state.actionUsage;
delete state.partnerEstablished;delete state.relationshipStartedDay;
const legacyOutcome = JSON.stringify(state.pendingOutcome);
storage.set("adulting-life-v03-slot-3", JSON.stringify(state));
assert.equal(game.loadSlot(3), true);
state = game.getState();
assert.equal(state.version, 3);
assert.equal(state.rulesVersion, 6);
assert.equal(state.dailyPay, 230);
assert.equal(state.dateCount, 3);
assert.equal(state.relationship, "Dating");
assert.equal(JSON.stringify(state.pendingOutcome), legacyOutcome);
assert.match(game.actionRestriction(game.actionData("office").find(a=>a.id==="shift")), /already completed/);
assert.equal(state.actionUsage.shift.lastDay, 1);

// Daily social and individual course limits survive reload; other courses remain available.
for (const [place,id] of [["cafe","friend"],["college","excel"],["college","powerbi"],["college","sculpt"],["college","communication"]]) {
  state = fresh("aina", "normal");state.minutes = 8*60;state.stats.skill=40;
  game.doActivity(place,id);
  const nextCash=state.cash;
  assert.match(game.actionRestriction(game.actionData(place).find(a=>a.id===id),place), /already completed/);
  game.doActivity(place,id);
  assert.equal(state.cash,nextCash);
  assert.equal(game.loadSlot(1),true);state=game.getState();
  assert.match(game.actionRestriction(game.actionData(place).find(a=>a.id===id),place), /already completed/);
  if(place==="college") {
    state.minutes=8*60;
    const other=id==="excel"?"sculpt":"excel";
    assert.equal(game.actionRestriction(game.actionData(place).find(a=>a.id===other),place),null);
  }
  state.totalDays++;state.minutes=8*60;
  assert.equal(game.actionRestriction(game.actionData(place).find(a=>a.id===id),place),null);
}

// Missing new fields in Single/Seeing Someone saves default safely and remain stable on reload.
for(const [relationship,count] of [["Single",0],["Seeing Someone",1]]) {
  state=fresh("aina","normal");state.relationship=relationship;delete state.dateCount;delete state.actionUsage;
  storage.set("adulting-life-v03-slot-1",JSON.stringify(state));game.loadSlot(1);state=game.getState();
  assert.equal(state.dateCount,count);assert.equal(state.relationship,relationship);
  assert.equal(Object.keys(state.actionUsage).length,0);game.render();game.loadSlot(1);
  assert.equal(game.getState().dateCount,count);
}

// Recruiter XP is half normal-shift XP, retains trait/burnout modifiers and a seven-day cooldown.
state=fresh("hakim","normal");state.minutes=8*60;
game.doActivity("cafe","network");
assert.equal(state.careerXP,2.4);
assert.match(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="network")), /7 days/);
game.loadSlot(1);state=game.getState();
state.totalDays=7;
assert.match(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="network")), /1 day/);
state.totalDays=8;
assert.equal(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="network")),null);
state=fresh("hakim","normal");game.doActivity("office","shift");assert.equal(state.careerXP,4.8);
state=fresh("hakim","normal");state.minutes=8*60;state.stats.stress=80;
game.doActivity("cafe","network");assert.ok(Math.abs(state.careerXP-.4)<1e-9);

// Independent recovery rewards diminish while their time/cost remains constant across reload.
for(const [place,id,energy,stress,happy,hours] of [["home","relax",18,8,4,2],["cafe","park",10,5,4,1]]) {
  state=fresh("aina","normal");state.minutes=8*60;
  for(const scale of [1,.5,.25,.25]) {
    state.stats.energy=30;state.stats.stress=40;state.stats.happiness=40;
    const beforeMinutes=state.minutes,beforeCash=state.cash;
    game.doActivity(place,id);
    assert.equal(state.stats.energy,30+energy*scale);
    assert.equal(state.stats.stress,40-stress*scale);
    assert.equal(state.stats.happiness,40+happy*scale);
    assert.equal(state.minutes,beforeMinutes+hours*60);
    assert.equal(state.cash,beforeCash);
    game.loadSlot(1);state=game.getState();
  }
  assert.equal(game.repetitionScale(id==="relax"?"park":"relax"),1);
  state.totalDays++;assert.equal(game.repetitionScale(id),1);
}

// Salaried income is fixed in every mode; freelance projects and rush work stay bounded.
for(const [mode,reward] of [["easy",1.25],["normal",1],["hard",.9],["realistic",.82]]) {
  for(const character of ["aina","hakim","mei"])for(const roll of [0,.5,.999999])for(const id of ["shift","overtime"]) {
    state=fresh(character,mode);state.minutes=(id==="shift"?7:18)*60;
    state.goalCompleted=true;state.stats.energy=100;state.stats.stress=30;
    // Isolate work arithmetic from post-activity events, retaining real activity rendering and save.
    const action=game.actionData("office").find(a=>a.id===id),before=state.cash;
    sandbox.Math.random=()=>roll;action.run();
    const mult=id==="shift"?1:6*1.5/8,variance=character==="mei"?.85+.3*roll:1;
    assert.ok(Math.abs(state.cash-before-state.dailyPay*reward*mult*variance)<1e-8);
    assert.match(state.lastDialogue,/Payment received/);
    assert.doesNotMatch(state.lastDialogue,/×|÷|0.85|1.15/);
  }
}
state=fresh("hakim","easy");game.doActivity("office","shift");
assert.match(document.getElementById("activityResultChips").innerHTML,/Work income.*213/);
assert.doesNotMatch(document.getElementById("activityResultText").innerHTML,/×|÷/);
state=fresh("mei","normal");state.cover.medical="active";state.cover.ci="pending";state.dailyCostExtra=10;game.render();
const wallet=document.getElementById("incomeDetails").innerHTML;
assert.match(wallet,/Base Project Pay.*150/);
assert.match(wallet,/Expected project.*128.*173/);
assert.match(wallet,/Expected rush work.*143.*194/);
assert.match(wallet,/Daily living cost.*82/);
assert.match(wallet,/Active protection [/] month.*160/);
assert.equal(game.dailyLivingCost(),82);assert.equal(game.monthlyPremium(),160);

// Relationship stages and routine dialogue rotate and persist across days/reloads.
state=fresh("aina","normal");state.minutes=18*60;
const dialogues=[];
for(let count=1;count<=6;count++) {
  assert.match(game.actionData("cafe").find(a=>a.id==="date").title,count===1?/App Match/:/Someone You're Seeing/);
  game.doActivity("cafe","date");dialogues.push(state.lastDialogue);
  assert.equal(state.dateCount,count);
  assert.equal(state.relationship,count<6?"Seeing Someone":"Dating");
  document.getElementById("activityContinue").onclick();
  assert.equal(state.at,"cafe");
  game.loadSlot(1);state=game.getState();state.totalDays+=2;state.day+=2;state.minutes=18*60;
}
assert.equal(new Set(dialogues).size,3);
assert.match(game.actionData("cafe").find(a=>a.id==="date").title,/Partner/);
assert.doesNotMatch(fs.readFileSync("dist/game.js","utf8"),/Farah|Arvind|Nadia/);

// Night actions enforce exact availability, daily limits and return to Home.
for(const [id,validHours,invalidHours] of [["call",[0,18,23.5],[1,7,17.5]],["movie",[19,23],[0,18.5]]]) {
  state=fresh("aina","normal");
  for(const hour of validHours){state.minutes=hour*60;assert.equal(game.actionRestriction(game.actionData("home").find(a=>a.id===id),"home"),null)}
  for(const hour of invalidHours){state.minutes=hour*60;assert.match(game.actionRestriction(game.actionData("home").find(a=>a.id===id),"home"),/available|starts/)}
  state.minutes=19*60;state.stats.energy=40;state.stats.happiness=40;state.stats.stress=40;
  const bondsBefore=state.stats.bonds;game.doActivity("home",id);
  assert.equal(state.stats.energy,id==="call"?37:46);
  assert.equal(state.stats.stress,id==="call"?37:36);
  assert.equal(state.stats.bonds,id==="call"?bondsBefore+4:bondsBefore);
  assert.equal(state.stats.happiness,id==="call"?40:46);
  document.getElementById("activityContinue").onclick();assert.equal(state.at,"home");
  game.loadSlot(1);state=game.getState();
  assert.match(game.actionRestriction(game.actionData("home").find(a=>a.id===id)),/already completed/);
}
// Midnight actions belong to their starting day; the next calendar day gets fresh limits.
state=fresh("aina","normal");state.minutes=23*60;game.doActivity("home","movie");
assert.equal(state.actionUsage.movie.lastDay,1);assert.equal(state.totalDays,2);
state.minutes=19*60;assert.equal(game.actionRestriction(game.actionData("home").find(a=>a.id==="movie")),null);

// Warning tier is visible at exactly 60; burnout and crash restrictions stay intact.
state=fresh("hakim","normal");state.stats.stress=59;
assert.equal(game.statusEffects().some(e=>e.name==="Stress Warning"),false);
state.stats.stress=60;assert.equal(game.statusEffects().some(e=>e.name==="Stress Warning"),true);
state.stats.stress=80;
assert.equal(game.statusEffects().some(e=>e.name==="Burned Out"),true);
assert.match(game.actionRestriction(game.actionData("home").find(a=>a.id==="side")),/burned out/);
state.stats.skill=30;state.stats.bonds=40;
assert.ok(Math.abs(game.jobSearchChance()-(.18+30/150+40/350))<1e-10);
assert.match(game.actionData("office").find(a=>a.id==="search").desc,/Skill and Bonds help/);
assert.match(game.actionData("office").find(a=>a.id==="promote").desc,/Skill and experience help; Stress/);

// Eight-day regression loop for every protagonist exercises real clocks, income and reloads.
for(const character of ["aina","hakim","mei"]) {
  state=fresh(character,"normal",2);
  for(let day=1;day<=8;day++) {
    assert.equal(state.totalDays,day);
    assert.equal(state.minutes,7*60);
    const cashBefore=state.cash;game.doActivity("office","shift");
    const workIncome=state.ledger.find(e=>e.label==="Work income").amount;
    assert.ok(workIncome>0);assert.ok(state.cash>cashBefore);
    assert.match(game.actionRestriction(game.actionData("office").find(a=>a.id==="shift")),/already completed/);
    if(day===1||day===8)game.doActivity("cafe","network");
    else assert.match(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="network")),new RegExp((8-day)+" days?"));
    while(state.minutes<19*60)game.doActivity("home","relax");
    game.doActivity("home","movie");game.doActivity("home","call");
    game.loadSlot(2);state=game.getState();
    assert.equal(state.actionUsage.movie.lastDay,day);assert.equal(state.actionUsage.call.lastDay,day);
    game.doActivity("home","sleep");game.loadSlot(2);state=game.getState();
  }
  assert.equal(state.actionCounts.network,2);assert.equal(state.actionCounts.shift,8);
  assert.equal(state.totalDays,9);
}

// V0.3.6 whole-number deltas follow displayed endpoints, retaining fractional saves.
state=fresh("aina","normal");state.stats.energy=30.49;state.stats.stress=45.49;state.stats.happiness=60.49;state.careerXP=30.49;
const fractionalBefore=game.snapshot();state.stats.energy+=.25;state.stats.stress+=.25;state.careerXP+=.25;
const roundedChips=game.diffResults(fractionalBefore,game.snapshot(),{hours:0}).map(x=>x.label).join(" | ");
assert.match(roundedChips,/Energy \+1/);assert.match(roundedChips,/Stress \+1/);assert.match(roundedChips,/Career XP \+1/);
assert.doesNotMatch(roundedChips,/0\.25|0\.74/);
game.render();assert.match(document.getElementById("careerXpLabel").textContent,/31\/30 XP/);
assert.ok(state.stats.energy%1!==0);

// Effects are brief; tutorials/formulas live behind Explain.
state=fresh("hakim","normal");state.stats.stress=80;state.stats.energy=10;state.caffeineToday=3;
const effectCopy=game.statusEffects().map(e=>e.name+" "+e.text).join(" ");
assert.doesNotMatch(effectCopy,/≥|≤|\/200|\/150|Career Chances|completed dates|first date/i);
assert.ok(game.statusEffects().every(e=>e.text.length<75));
game.explainEffects();assert.match(document.getElementById("effectsExplanation").innerHTML,/20-Energy/);
assert.ok(document.getElementById("effectsOverlay").classList.contains("open"));

// Home/café drinks share caffeine allowance; midnight and recovery activities do not reset it.
state=fresh("aina","normal");state.minutes=20*60;
game.doActivity("cafe","coffee");game.doActivity("home","tea");
assert.equal(state.caffeineToday,2);
assert.match(game.actionData("cafe").find(a=>a.id==="coffee").desc,/20-Energy crash/);
game.doActivity("cafe","coffee");assert.equal(state.caffeineToday,3);assert.equal(state.pendingCaffeinePenalty,20);
assert.match(game.actionRestriction(game.actionData("home").find(a=>a.id==="pill")),/needs 2 caffeine doses; only 1 remains/);
state.minutes=23.5*60;game.advanceTime(1);
assert.equal(state.minutes,30);assert.equal(state.caffeineToday,3);assert.equal(state.pendingCaffeinePenalty,20);
game.doActivity("home","relax");assert.equal(state.caffeineToday,3);assert.equal(state.pendingCaffeinePenalty,20);
game.doActivity("cafe","coffee"); // Closed at 2:30 AM; no hidden caffeine increment.
assert.equal(state.caffeineToday,3);
game.doActivity("home","coffee");assert.equal(state.caffeineToday,4);
assert.match(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="tea")),/Main sleep resets/);

// Crash happens once AFTER main sleep recovery; receipt and consequence persist before Continue.
state=fresh("hakim","normal",3);state.minutes=23*60;state.stats.energy=20;state.caffeineToday=3;state.pendingCaffeinePenalty=20;
game.doActivity("home","sleep");assert.equal(state.stats.energy,58);assert.equal(state.caffeineToday,0);assert.equal(state.pendingCaffeinePenalty,0);
assert.match(document.getElementById("activityResultChips").innerHTML,/Caffeine crash: Energy −20/);
const savedSleepReceipt=JSON.stringify(state.activityReceipt);game.loadSlot(3);state=game.getState();game.restoreActivityReceipt();
assert.equal(JSON.stringify(state.activityReceipt),savedSleepReceipt);assert.equal(state.stats.energy,58);
assert.match(document.getElementById("activityResultChips").innerHTML,/Caffeine crash: Energy −20/);
document.getElementById("activityContinue").onclick();assert.equal(state.activityReceipt,null);
game.loadSlot(3);assert.equal(game.getState().stats.energy,58);assert.equal(game.getState().pendingCaffeinePenalty,0);
// Old queued six-point penalties migrate to the provisional twenty-point crash, not an instant debit.
state=fresh("aina","normal");state.rulesVersion=5;state.pendingCaffeinePenalty=6;
delete state.partnerEstablished;delete state.relationshipStartedDay;delete state.activityReceipt;
storage.set("adulting-life-v03-slot-1",JSON.stringify(state));game.loadSlot(1);state=game.getState();
assert.equal(state.pendingCaffeinePenalty,20);assert.equal(state.stats.energy,76);
assert.equal(state.version,3);assert.equal(state.rulesVersion,6);

// 3 AM lets the running action finish, then enforces main sleep and saves the result.
state=fresh("aina","normal");state.totalDays=2;state.day=2;state.minutes=2*60;state.stats.energy=40;
game.doActivity("home","relax");assert.equal(state.minutes,7*60);assert.equal(state.totalDays,2);
assert.equal(state.actionCounts.relax,1);assert.equal(state.at,"home");
assert.match(document.getElementById("activityResultChips").innerHTML,/mandatory sleep/);
assert.match(document.getElementById("activityResultChips").innerHTML,/Sleep recovery/);
game.loadSlot(1);state=game.getState();assert.equal(state.minutes,7*60);assert.ok(state.activityReceipt);
// Finishing exactly at 3 AM triggers, stopping short does not.
state=fresh("aina","normal");state.minutes=30;game.doActivity("home","relax");assert.equal(state.minutes,150);
state=fresh("aina","normal");state.minutes=60;game.doActivity("home","relax");assert.equal(state.minutes,420);
// Midnight is not a forced-sleep boundary.
state=fresh("aina","normal");state.minutes=23*60;game.doActivity("home","movie");assert.equal(state.minutes,60);
// Four-hour work finishes before sleep; recovery trips already include their rest.
state=fresh("aina","normal");state.minutes=60;game.doActivity("home","side");
assert.equal(state.actionCounts.side,1);assert.equal(state.minutes,420);assert.equal(state.totalDays,1);
assert.ok(state.ledger.some(x=>x.label==="Side hustle"));
state=fresh("aina","normal");state.minutes=23*60;game.doActivity("airport","weekend");
assert.equal(state.totalDays,4);assert.equal(state.minutes,23*60);
assert.ok(!state.activityReceipt.results.some(x=>x.label.includes("mandatory sleep")));
// An old late-night save recovers safely and preserves its event queue.
state=fresh("aina","normal");state.minutes=240;state.pendingOutcome={kind:"event",id:"meeting",impacts:[["Energy",6,"good"]]};game.save();
game.loadSlot(1);state=game.getState();assert.equal(state.minutes,420);assert.equal(state.pendingOutcome.id,"meeting");assert.ok(state.activityReceipt);

// Online bank is available at night and ordinary transactions respect the same 3 AM boundary.
state=fresh("aina","normal");state.minutes=1*60;game.openLocation("bank");
assert.ok(document.getElementById("bankOverlay").classList.contains("open"));
document.getElementById("bankAmount").value="100";game.bankTransaction("save");assert.equal(state.minutes,90);
state.minutes=150;document.getElementById("bankAmount").value="100";game.bankTransaction("save");assert.equal(state.minutes,420);assert.ok(state.activityReceipt);
assert.ok(state.activityReceipt.results.some(x=>x.label==="Time spent: 4 hrs 30 min"));
assert.ok(state.activityReceipt.results.some(x=>x.label==="Savings deposit −RM 100"));
// Forced recovery is clamped before computing displayed deltas.
state=fresh("aina","normal");state.minutes=120;state.stats.health=100;state.stats.energy=100;
game.doActivity("home","relax");assert.equal(state.stats.health,100);assert.equal(state.stats.energy,100);
assert.ok(!state.activityReceipt.results.some(x=>/^Health \+/.test(x.label)));
// Displayed threshold bonuses use the same rounding as their status cards.
state=fresh("aina","normal");state.stats.happiness=74.6;const moodBonds=state.stats.bonds;
state.minutes=18*60;game.doActivity("home","call");assert.equal(state.stats.bonds-moodBonds,6);
state.stats.health=74.6;state.stats.stress=25.4;state.stats.energy=0;state.minutes=23*60;
game.doActivity("home","sleep");assert.equal(state.stats.energy,74);

// Existing partners retain count/status; new partners need five dates AND ten elapsed days.
state=fresh("aina","normal");state.rulesVersion=5;state.relationship="Dating";state.dateCount=3;
delete state.partnerEstablished;delete state.relationshipStartedDay;game.save();game.loadSlot(1);state=game.getState();
assert.equal(state.relationship,"Dating");assert.equal(state.dateCount,3);assert.equal(state.partnerEstablished,true);
state=fresh("aina","normal");state.minutes=18*60;
for(let i=0;i<5;i++) {
  game.doActivity("cafe","date");assert.equal(state.relationship,"Seeing Someone");
  assert.match(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="date")),/2 days/);
  game.loadSlot(1);state=game.getState();assert.equal(state.dateCount,i+1);
  state.totalDays++;state.day++;state.minutes=18*60;
  assert.match(game.actionRestriction(game.actionData("cafe").find(a=>a.id==="date")),/1 day/);
  if(i<4){state.totalDays++;state.day++;state.minutes=18*60}
}
assert.equal(state.totalDays-state.relationshipStartedDay,9);game.normalise();assert.equal(state.relationship,"Seeing Someone");
state.totalDays++;game.normalise();assert.equal(state.relationship,"Dating");game.save();game.loadSlot(1);assert.equal(game.getState().relationship,"Dating");

// Displayed Stress 100, including fractional and event/story paths, causes one visible saved crash.
state=fresh("hakim","normal");state.stats.stress=99.6;const roundedCrashDay=state.totalDays;
game.render();assert.equal(state.stats.stress,68);assert.equal(state.totalDays,roundedCrashDay+1);
assert.match(state.pendingOutcome.text,/Burnout crash/);game.loadSlot(1);state=game.getState();assert.equal(state.totalDays,roundedCrashDay+1);
// Old same-day markers cannot leave a newly reached 100 stuck without recovery.
state=fresh("hakim","normal");state.stats.stress=100;state.lastBurnoutDay=state.totalDays;
game.render();assert.equal(state.stats.stress,68);assert.equal(state.totalDays,2);
// Rendering already completed burnout recovery does not add an invisible second rest.
state=fresh("hakim","normal");state.minutes=4*60;state.stats.stress=100;
assert.equal(game.maybeBurnoutCrash(),true);game.render();
assert.equal(state.minutes,240);assert.equal(state.totalDays,2);assert.equal(state.activityReceipt,null);
state=fresh("hakim","normal");state.stats.stress=98;state.minutes=20*60;state.goalCompleted=true;
// Force the dental event using its actual position in the eligible weighted pool.
const dentalAction=game.actionData("cafe").find(a=>a.id==="network");
const eligible=game.EVENTS.filter(e=>(!e.actions||e.actions.includes(dentalAction.id))&&(!e.condition||e.condition()));
const totalWeight=60+eligible.reduce((n,e)=>n+e.weight,0);
const dentalIndex=eligible.findIndex(e=>e.id==="dental");
const dentalRoll=(60+eligible.slice(0,dentalIndex).reduce((n,e)=>n+e.weight,0)+2)/totalWeight;
let eventRolls=[0,dentalRoll];sandbox.Math.random=()=>eventRolls.shift()??.99;
state.pendingOutcome=game.buildEventOutcome(dentalAction);game.render();
assert.equal(state.pendingOutcome.id,"dental");assert.match(state.pendingOutcome.notice,/Burnout crash/);
assert.equal(state.stats.stress,68);assert.equal(state.totalDays,2);
assert.ok(state.pendingOutcome.impacts.some(x=>x[0]==="Burnout crash"));game.loadSlot(1);assert.equal(game.getState().totalDays,2);
state=fresh("hakim","normal");state.stats.stress=98;state.day=4;state.totalDays=4;state.actionCounts.shift=2;
const story=game.buildStoryOutcome();assert.match(story.notice,/Burnout crash/);assert.equal(state.stats.stress,68);

// Mobile dialogs use the changing browser viewport and preserve bottom safe-area room.
const css = fs.readFileSync("dist/styles.css", "utf8");
const html = fs.readFileSync("dist/index.html", "utf8");
assert.match(css, /height:100dvh/);
assert.match(css, /safe-area-inset-bottom/);
assert.match(css, /\.overlay\.open\{display:flex/);
assert.match(html, /interactive-widget=resizes-content/);
assert.match(html, /V0\.3\.6/);
assert.match(html, /Adulting : LifeSim RPG/);
assert.match(html, /mobile-map-pin/);
assert.match(css, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(css, /body:has\(#game:not\(\.hidden\)\)\{overflow-x:hidden;overflow-y:auto\}/);
assert.match(css, /top:6px;right:6px;left:auto;transform:none/);
assert.match(css, /\.identity #jobLabel\{overflow:visible;text-overflow:clip;white-space:normal/);
assert.match(html, /id="mapViewport"/);
assert.match(html, /class="map-world"/);
assert.match(css, /\.map-clock\{display:flex;align-items:baseline/);
assert.match(css, /\.map-world\{width:150%;height:100%\}/);
assert.match(css, /\.map-frame\{aspect-ratio:1\/1\}/);

console.log("game-smoke: all assertions passed");
