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
  actionRestriction, statusEffects, EVENTS, buildEventOutcome, bankMaxAmount,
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
assert.equal(game.actionRestriction(game.actionData("home").find((action) => action.id === "coffee")), "Daily caffeine limit reached");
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
assert.equal(Math.round(state.stats.energy), 72);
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
rolls = [0.5, 0, 0.999];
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

// Mobile dialogs use the changing browser viewport and preserve bottom safe-area room.
const css = fs.readFileSync("dist/styles.css", "utf8");
const html = fs.readFileSync("dist/index.html", "utf8");
assert.match(css, /height:100dvh/);
assert.match(css, /safe-area-inset-bottom/);
assert.match(css, /\.overlay\.open\{display:flex/);
assert.match(html, /interactive-widget=resizes-content/);
assert.match(html, /V0\.3\.4/);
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
