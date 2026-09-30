"use strict";

// Reproducible balance investigation, separate from pass/fail smoke assertions.
// Uses the smoke harness's fake DOM/storage; never opens or modifies player saves.
const fs = require("node:fs");
const harness = fs.readFileSync("tests/game-smoke.cjs", "utf8").split("const source =")[0];
const source = fs.readFileSync("dist/game.js", "utf8");
const tail = `
vm.runInNewContext(gameSource + '\\nglobalThis.__diagnostic={newState,doActivity,actionData,buildEventOutcome,EVENTS,setState(v){state=v},getState(){return state}};',sandbox);
return {game:sandbox.__diagnostic,sandbox};`;
const { game, sandbox } = new Function("require", "gameSource", harness + tail)(require, source);
let seed = 1036;
const rng = () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const results = { seed: 1036, samples: 20000, eventCounts: {}, caps: {}, courseCaps: {}, laptopCost: {} };
for (const id of ["side", "shift", "network"]) {
  const counts = { quiet: 0 };
  for (let i = 0; i < results.samples; i++) {
    game.setState(game.newState("hakim", "normal", "Diagnostic", 1));
    sandbox.Math.random = rng;
    const place = id === "side" ? "home" : id === "shift" ? "office" : "cafe";
    const outcome = game.buildEventOutcome(game.actionData(place).find(a => a.id === id));
    const key = outcome?.id || "quiet";
    counts[key] = (counts[key] || 0) + 1;
  }
  results.eventCounts[id] = counts;
}
for (const character of ["aina", "hakim", "mei"]) {
  const state = game.newState(character, "normal", "Diagnostic", 1);
  game.setState(state);
  sandbox.Math.random = () => .99;
  const caps = {};
  for (let day = 1; day <= 20; day++) {
    game.doActivity("office", "shift");
    while (state.minutes < 19 * 60) game.doActivity("home", "relax");
    game.doActivity("home", "movie");
    game.doActivity("home", "call");
    game.doActivity("home", "sleep");
    for (const [stat, value] of Object.entries(state.stats)) {
      if (value >= 100 && caps[stat] === undefined) caps[stat] = day;
    }
  }
  results.caps[character] = caps;
  for (const mode of ["normal", "easy"]) {
    const study = game.newState(character, mode, "Diagnostic", 1);
    game.setState(study);
    sandbox.Math.random = () => .99;
    let capped = null;
    for (let day = 1; day <= 10; day++) {
      study.minutes = 8 * 60;
      for (const course of ["excel", "sculpt", "communication"]) game.doActivity("college", course);
      if (study.stats.skill >= 100) { capped = day; break; }
      game.doActivity("home", "sleep");
    }
    results.courseCaps[character + "-" + mode] = capped;
  }
}
for (const [mode, reward, severity] of [["easy", 1.25, .72], ["normal", 1, 1], ["hard", .9, 1.15], ["realistic", .82, 1.28]]) {
  results.laptopCost[mode] = [145, 170, 150].map(base => ({
    cost: 1200 * severity,
    shiftPay: Math.round(base * reward * 100) / 100,
    shifts: Math.round(1200 * severity / (base * reward) * 100) / 100
  }));
}
console.log(JSON.stringify(results, null, 2));
