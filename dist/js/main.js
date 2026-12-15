import {
  ACTION_RULES,
  applyDebugOverride,
  CHARACTER_ASSETS,
  CHARACTERS,
  DEBUG_CONSTANTS,
  DEBUG_PIN,
  HIGH_TICKET_GIGS,
  LOCATION_INFO,
  MAX_CAREER_LEVEL,
  MODES,
  resetDebugConstants,
  SKILL_TRACKS,
  SOCIAL_DIALOGUE,
  UPGRADES,
  WEATHER_POOL
} from "./config.js";
import {
  applyDebugStatePatch,
  canDoOvertime,
  canDoWeekdayShift,
  canPromoteFurther,
  clamp,
  clockText,
  computeDSRPercent,
  createNewState,
  currentMonthlyRent,
  currentRideBadge,
  dailyActionLimit,
  dateCooldownDays,
  daysUntilSettlement,
  esc,
  fmt,
  formatDuration,
  getCharacter,
  getJobTitleForLevel,
  getMode,
  getSlot,
  getWeather,
  hasUpgrade,
  hour,
  hourLabel,
  isFullTimeFreelancer,
  isOnMedicalLeave,
  isWeekend,
  markShiftCompleted,
  maxSkillRank,
  monthNumber,
  netWorth,
  normaliseState,
  period,
  pick,
  random,
  relationshipStage,
  settlementBillBreakdown,
  skillRank,
  skillSessionCount,
  slotKey,
  totalSkillRanks,
  unreadMessageCount,
  weekdayName
} from "./state.js";
import {
  calculateMedicalClaim,
  calculateSurplusSharing,
  computeRiskProfile,
  coverCooldownDaysLeft,
  DAUS_RANK2_PERK,
  getEmployerMedicalInfo,
  getMonthlyContribution,
  getPlanBoughtDay,
  hasWellnessRebate,
  isCoverActive,
  isCoverPending,
  recordPlanBoughtDay,
  SURPLUS_CYCLE_DAYS,
  TAKAFUL_PLANS,
  tierPremiumForState,
  waitingDaysForState
} from "./takaful.js";
import { buildEvents, buildStoryChapters } from "./dilemmas.js";
import { sound } from "./audio.js";
import {
  addConfidantXP,
  canUseShiftCover,
  CONFIDANTS,
  confidantRank,
  confidantXP,
  markShiftCoverUsed,
  nextRankThreshold,
  pickConfidantLine,
  topConfidant
} from "./confidants.js";
import {
  buildShareableRecapText,
  ENDINGS,
  isCharUnlocked,
  LIFE_LESSONS,
  loadMeta,
  recordRunCompletion,
  resolveEnding,
  STARTING_TRAITS,
  unlockLesson
} from "./meta.js";
import {
  activeIntents,
  calculateCycleSavingsInterest,
  calculateDailyInvestmentReturn,
  checkMissedWeekdayWork,
  completeIntentsFor,
  computeDailyStatDrift,
  ECON,
  effectiveEventChance,
  ensureDirector,
  eventWeightMultiplier,
  expireIntents,
  getStatStates,
  habitRiskMultiplier,
  intentForHud,
  isMedicalEvent,
  laptopCrashOdds,
  noteMedicalHappened,
  processDebtConsequences,
  recordHabit,
  relationshipDailyEffects,
  resolveSettlement,
  rollDailyIntents,
  shouldSuppressDefaultMessage,
  stateMods,
  storytellerDaily,
  takeAhLong,
  takeForcedEvent,
  triggerDengueAlertNews
} from "./director.js";

const $ = id => document.getElementById(id);

let selectedCharacter = "aina";
let selectedMode = "standard";
let selectedTrait = "none";
let selectedSlot = 1;
let state = null;
let pendingAfterActivity = null;
let pendingReturnLocation = null;
let activityFunding = [];
let sleepNotes = [];
let morningEvents = [];
let activeDilemmaChoices = null;
let settlementStep = 1;
let debugUnlocked = false;
let pendingPerkPopups = [];

function character() {
  return getCharacter(state);
}
function isSalaried() {
  return !!character().salaried && !state.wentFreelance;
}
function gainConfidantXP(id, amount) {
  if (!state) return null;
  const rankUp = addConfidantXP(state, id, amount);
  if (rankUp) {
    sound.play("rankup");
    const { confidant, rankDef, newRank } = rankUp;
    if (confidant.id === "peishan" && newRank === 5) {
      if (isSalaried()) state.monthlySalary += 200;
      else state.projectPay += 25;
    }
    pushMessage(confidant.shortName, confidant.role, confidant.avatar, rankDef.chatText, "chat");
    toast(`🤝 ${confidant.shortName} Rank ${newRank}!`, `${rankDef.perkTitle}: ${rankDef.perkDesc}`, "good");
    sleepNotes.push({ label: `${confidant.shortName} Rank ${newRank}: ${rankDef.perkTitle}`, type: "happy" });
    pendingPerkPopups.push({
      kicker: `🤝 CONFIDANT PERK UNLOCKED · RANK ${newRank}`,
      title: `${confidant.avatar} ${confidant.shortName}: ${rankDef.perkTitle}`,
      body: rankDef.perkDesc,
      note: rankDef.chatText
    });
  }
  return rankUp;
}

function showNextPerkPopup() {
  if (!pendingPerkPopups.length) return false;
  const item = pendingPerkPopups.shift();
  $("promoKicker").textContent = item.kicker;
  $("promoTitle").textContent = item.title;
  $("promoBody").innerHTML = `
    <p class="event-copy">${esc(item.body)}</p>
    ${item.note ? `<div class="event-warning"><b>NOTE</b>${esc(item.note)}</div>` : ""}
    <div class="event-actions"><button class="pixel-btn primary" id="promoContinueBtn">NICE, GOT IT</button></div>`;
  openOverlay("promoOverlay");
  $("promoContinueBtn").onclick = () => {
    closeOverlay("promoOverlay");
    if (!showNextPerkPopup()) finishPostActivity();
  };
  return true;
}

function directorHooks() {
  return {
    pushMessage,
    gainCash,
    adjust: changes => adjust(changes),
    addCareer: xp => adjust({}, xp, "work"),
    addConfidantXP: (id, amt) => gainConfidantXP(id, amt)
  };
}
function mode() {
  return getMode(state);
}
function syncModalBodyLock() {
  if (typeof document === "undefined") return;
  const hasOpen = !!document.querySelector(".overlay.open");
  document.body.classList.toggle("modal-open", hasOpen);
}
function openOverlay(id) {
  const el = $(id);
  if (!el) return;
  el.classList.add("open");
  const body = el.querySelector(".window-body");
  if (body) body.scrollTop = 0;
  syncModalBodyLock();
}
function closeOverlay(id) {
  $(id)?.classList.remove("open");
  syncModalBodyLock();
}
function closeAll() {
  document.querySelectorAll(".overlay.open").forEach(x => x.classList.remove("open"));
  syncModalBodyLock();
}
function characterAsset(id) {
  return CHARACTER_ASSETS[id] || CHARACTER_ASSETS.aina;
}
function setCharacterArt(target, id) {
  const el = typeof target === "string" ? $(target) : target;
  if (!el) return;
  const img = el.tagName === "IMG" ? el : el.querySelector("img");
  if (img) img.src = characterAsset(id);
}

function preloadAssets() {
  if (typeof Image === "undefined") return;
  const warm = src =>
    new Promise(resolve => {
      const img = new Image();
      img.decoding = "async";
      img.onload = img.onerror = resolve;
      img.src = src;
    });
  const priority = [...Object.values(CHARACTER_ASSETS), "assets/character-sleep.webp", "assets/interior-home.webp"];
  const later = Object.values(LOCATION_INFO)
    .filter(x => x.scene && x.scene !== "interior-home.webp")
    .map(x => `assets/${x.scene}`);
  priority.forEach(warm);
  const queue = async () => {
    for (const src of [...new Set(later)]) await warm(src);
  };
  if (typeof requestIdleCallback === "function") requestIdleCallback(queue, { timeout: 1800 });
  else setTimeout(queue, 500);
}

function updateSoundBtn() {
  const btn = $("soundBtn");
  if (!btn) return;
  btn.textContent = sound.enabled ? "🔊" : "🔇";
  btn.title = sound.enabled ? "Sound On (click to mute)" : "Sound Muted";
}

function shakeElement(el) {
  if (!el) return;
  el.classList.remove("ui-shake");
  void el.offsetWidth;
  el.classList.add("ui-shake");
}

// --- PERSONA-STYLE PHONE CHAT SYSTEM ---
function inferMessageType(sender, role, explicitType) {
  if (explicitType === "chat" || explicitType === "task" || explicitType === "system") return explicitType;
  const s = `${sender || ""} ${role || ""}`.toLowerCase();
  if (/ask|reminder|deadline|task|mission/.test(s)) return "task";
  if (/landlord|bank|hr|system|clinic|tabarru|alert|unknown|goodpartner|collection|notice|takaful/.test(s)) return "system";
  return "chat";
}

function pushMessage(sender, role, avatar, text, type = null, timeOverride = null) {
  if (!state) return;
  state.messages = state.messages || [];
  const msgType = inferMessageType(sender, role, type);
  state.messages.unshift({
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sender,
    role,
    avatar,
    text,
    type: msgType,
    day: state.day,
    time: timeOverride || `${weekdayName(state)} ${clockText(state)}`,
    unread: true
  });
  state.messages = state.messages.slice(0, 32);
  sound.play("chat");
  renderPhoneBadge();
}

function renderPhoneBadge() {
  const count = state ? unreadMessageCount(state) : 0;
  const badge = $("phoneBadge");
  const btn = $("phoneBtn");
  if (badge) {
    badge.textContent = count > 9 ? "9+" : String(count);
    badge.classList.toggle("hidden", count === 0);
  }
  if (btn) btn.classList.toggle("has-unread", count > 0);
}

function openPhoneInbox() {
  sound.play("click");
  (state.messages || []).forEach(m => {
    m.unread = false;
  });
  renderPhoneBadge();
  const list = state.messages || [];
  const asks = activeIntents(state).map(it => intentForHud(it, state));
  const asksEl = $("phoneAsks");
  if (asksEl) {
    asksEl.innerHTML = asks.length
      ? `<div class="phone-asks-title">📌 ACTIVE ASKS (${asks.length})</div>` +
        asks
          .map(
            a => `
        <div class="intent-item msg-bubble-task ${a.urgent ? "urgent" : ""}">
          <div><strong>${esc(a.text)}</strong><small>From ${esc(a.from)}${a.locationLabel ? ` · 📍 ${esc(a.locationLabel)}` : ""}</small></div>
          <span class="intent-due">${esc(a.label)}</span>
        </div>`
          )
          .join("")
      : "";
  }
  $("phoneFeed").innerHTML = list.length
    ? list
        .map(m => {
          const msgType = inferMessageType(m.sender, m.role, m.type);
          const pill =
            msgType === "task"
              ? `<span class="msg-type-pill">TASK</span>`
              : msgType === "system"
              ? `<span class="msg-type-pill">NOTICE</span>`
              : "";
          const warnCls = msgType === "system" && /warning|short|alert|overdue|ah long|dock|missed|arrears/i.test(`${m.sender} ${m.text}`) ? "warn" : "";
          return `
        <article class="chat-bubble msg-bubble-${msgType} ${warnCls}">
          <div class="chat-meta">
            <span>${m.avatar} <b>${esc(m.sender)}</b> <small>${esc(m.role)}</small> ${pill}</span>
            <time class="num">Day ${m.day} · ${esc(m.time)}</time>
          </div>
          <p>${esc(m.text)}</p>
        </article>`;
        })
        .join("")
    : `<div class="empty-note">No messages yet. Check back after your first shift or hangout!</div>`;
  refreshAllContextBars();
  openOverlay("phoneOverlay");
  save();
}

// --- LIVE DECISION CONTEXT BAR INSIDE ALL MODALS ---
function contextStripHTML() {
  if (!state) return "";
  const w = getWeather(state);
  const bills = settlementBillBreakdown(state);
  const dLeft = daysUntilSettlement(state);
  return `
    <span class="ctx-chip">🕒 <b>${weekdayName(state)} ${clockText(state)}</b> <small>Day ${state.day}/${mode().days}</small></span>
    <span class="ctx-chip">${w.icon} <small>${w.label}</small></span>
    <span class="ctx-chip ctx-cash">💵 <b>${fmt(state.cash)}</b> <small>Cash</small></span>
    <span class="ctx-chip ${state.cash < bills.total && dLeft <= 5 ? "ctx-risk-high" : ""}">🧾 <b>${fmt(bills.total)}</b> <small>due in ${dLeft}d</small></span>
    <span class="ctx-chip">⚡ <b>${Math.round(state.stats.energy)}/${state.maxEnergy}</b></span>`;
}

function refreshAllContextBars() {
  const html = contextStripHTML();
  for (const id of ["locationContextBar", "bankContextBar", "takafulContextBar", "eventContextBar", "careerContextBar", "phoneContextBar", "confidantsContextBar"]) {
    const el = $(id);
    if (el) el.innerHTML = html;
  }
}

function save() {
  if (state) {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(slotKey(state.slot), JSON.stringify(state));
    } catch {
      toast("Save issue", "Browser storage is full or blocked.", "bad");
    }
  }
  updateSaveUI();
}

function loadSlot(slot) {
  const s = getSlot(slot);
  if (!s) return false;
  state = s;
  state.slot = slot;
  normaliseState(state);
  resolveLoadedConsequences(true);
  return true;
}

function updateSaveUI() {
  const saves = [1, 2, 3].map(getSlot).filter(Boolean);
  const has = saves.length > 0;
  $("loadBtn").classList.toggle("has-save", has);
  $("loadSubmessage").textContent = has
    ? `${saves.length} saved ${saves.length === 1 ? "life" : "lives"} on this device`
    : "No saved life yet";
  const colEl = $("collectionSubmessage");
  if (colEl) {
    const meta = loadMeta();
    colEl.textContent = `${meta.lessonsUnlocked.length}/${LIFE_LESSONS.length} Life Lessons · ${meta.endingsSeen.length}/${Object.keys(ENDINGS).length} Endings · ${meta.traitsUnlocked.length}/${STARTING_TRAITS.length} Traits`;
  }
}

function openCollectionModal() {
  sound.play("click");
  const meta = loadMeta();
  $("collectionBody").innerHTML = `
    <div class="collection-section">
      <h3>📘 Life Lessons Earned (${meta.lessonsUnlocked.length}/${LIFE_LESSONS.length})</h3>
      <div class="lesson-grid">
        ${LIFE_LESSONS.map(l => {
          const got = meta.lessonsUnlocked.includes(l.id);
          return `<article class="lesson-card ${got ? "unlocked" : "locked"}">
            <strong>${l.icon} ${got ? esc(l.title) : "??? (Experience in Play)"}</strong>
            <p>${got ? esc(l.summary) : "Live through this KL moment during a run to unlock its card."}</p>
          </article>`;
        }).join("")}
      </div>
    </div>
    <div class="collection-section">
      <h3>🏆 Endings Seen (${meta.endingsSeen.length}/${Object.keys(ENDINGS).length})</h3>
      <div class="ending-grid">
        ${Object.values(ENDINGS)
          .map(e => {
            const got = meta.endingsSeen.includes(e.id);
            return `<article class="ending-card ${got ? "unlocked" : "locked"}">
              <strong>${e.icon} ${got ? esc(e.title) : "??? Ending"}</strong>
              <p>${got ? esc(e.story) : "Finish a 90-day run (or hit a turning point) to discover this ending."}</p>
            </article>`;
          })
          .join("")}
      </div>
    </div>
    <div class="collection-section">
      <h3>✨ Starting Traits (${meta.traitsUnlocked.length}/${STARTING_TRAITS.length})</h3>
      <div class="lesson-grid">
        ${STARTING_TRAITS.map(t => {
          const got = meta.traitsUnlocked.includes(t.id);
          return `<article class="lesson-card ${got ? "unlocked" : "locked"}">
            <strong>${t.icon} ${esc(t.name)}</strong>
            <p>${got ? esc(t.desc) : `Unlock: ${esc(t.unlockHint)}`}</p>
          </article>`;
        }).join("")}
      </div>
    </div>`;
  openOverlay("collectionOverlay");
}

function openConfidantsDrawer() {
  sound.play("click");
  $("confidantsBody").innerHTML = `
    <div class="confidant-grid">
      ${CONFIDANTS.map(c => {
        const rank = confidantRank(state, c.id);
        const xp = confidantXP(state, c.id);
        const need = nextRankThreshold(rank);
        const currentPerk = rank > 0 ? c.ranks[rank - 1] : null;
        const nextPerk = rank < 5 ? c.ranks[rank] : null;
        const pips = [1, 2, 3, 4, 5].map(i => `<i class="${i <= rank ? "on" : ""}"></i>`).join("");
        return `<article class="confidant-card ${rank >= 5 ? "rank-max" : ""}">
          <div class="cf-head">
            <div class="cf-who">
              <span class="cf-avatar">${c.avatar}</span>
              <div>
                <h4>${esc(c.name)} <small>(${c.age})</small></h4>
                <small>${esc(c.role)} · ${esc(c.origin)}</small>
              </div>
            </div>
            <span class="cf-rank-badge num">RANK ${rank}/5</span>
          </div>
          <div class="cf-pips">${pips}</div>
          <p class="cf-bio">${esc(c.bio)}</p>
          ${currentPerk ? `<div class="cf-perk"><b>✓ R${rank} ${esc(currentPerk.perkTitle)}:</b> ${esc(currentPerk.perkDesc)}</div>` : ""}
          ${
            nextPerk
              ? `<div class="cf-perk next"><b>NEXT R${rank + 1} (${xp}/${need} XP · ${esc(c.where)}):</b> ${esc(nextPerk.perkTitle)} (${esc(nextPerk.perkDesc)})</div>`
              : `<div class="cf-perk"><b>★ MAX BOND:</b> True KL ally unlocked for your ending!</div>`
          }
        </article>`;
      }).join("")}
    </div>`;
  refreshAllContextBars();
  openOverlay("confidantsOverlay");
}

function showMenu() {
  closeAll();
  $("game").classList.add("hidden");
  $("mainMenu").classList.remove("hidden");
  updateSaveUI();
}

function enterGame() {
  closeAll();
  $("mainMenu").classList.add("hidden");
  $("game").classList.remove("hidden");
  render();
  centreMobileMap();
  if (state.pendingSettlement) setTimeout(openSettlementEnvelope, 0);
  else if (state.activityReceipt) setTimeout(restoreActivityReceipt, 0);
  else if (state.pendingOutcome) setTimeout(showPendingOutcome, 0);
}

function renderLoadSlots() {
  $("saveSlotList").innerHTML = [1, 2, 3]
    .map(slot => {
      const s = getSlot(slot);
      if (!s) {
        return `<button class="save-slot" disabled><span class="slot-number">SLOT ${slot}</span><span><b>EMPTY SLOT</b><small>Start a New Life to begin here.</small></span><em>EMPTY</em></button>`;
      }
      return `<button class="save-slot" data-load-slot="${slot}"><span class="slot-number">SLOT ${slot}</span><span><b>${esc(s.name)}</b><small>${esc(s.job)} · ${weekdayName(s)} Day ${s.day} · ${fmt(s.cash)} cash</small></span><em>LOAD →</em></button>`;
    })
    .join("");
}

function plainDebuffNote(c) {
  if (c.trait === "creative") return "Work stress builds +15% faster (high Stress blocks freelance and slows Skill gains).";
  if (c.trait === "driven") return "Stress builds +15% faster across the board (hit 100 Stress and you lose a full burnout day).";
  if (c.trait === "flexible") return "No salary floor and no company medical card (one hospital bill hits your savings directly).";
  return c.challenge;
}

function renderSetup() {
  const meta = loadMeta();
  $("characterGrid").innerHTML = CHARACTERS.map(c => {
    const unlocked = !c.unlockable || isCharUnlocked(c.id);
    return `<button class="character-card ${selectedCharacter === c.id ? "selected" : ""} ${unlocked ? "" : "locked"}" data-character="${c.id}" ${unlocked ? "" : "disabled"}>
      <div class="char-crop character-mini"><img src="${characterAsset(c.id)}" alt="Portrait of ${c.name}"></div>
      <div>
        <h4>${c.name} <small>(${c.age})</small>${unlocked ? "" : " 🔒"}</h4>
        <p><b>${c.job}</b> · ${c.salaried ? `${fmt(c.monthlyNet)}/mo net` : `~${fmt(c.projectBasePay)}/project`}</p>
        <span class="tag">${unlocked ? c.advantage : "Finish 1 run to unlock"}</span>
        <span class="tag bad">${esc(plainDebuffNote(c))}</span>
        <p class="emotional">${c.goal.story}</p>
      </div>
    </button>`;
  }).join("");

  $("modeGrid").innerHTML = MODES.map(
    m => `<button class="mode-card ${selectedMode === m.id ? "selected" : ""}" data-mode="${m.id}">
      <b>${m.name}</b><strong>${m.days}</strong><span>DAYS (6 CYCLES)</span><span>${m.desc}</span>
    </button>`
  ).join("");

  const traitEl = $("traitGrid");
  if (traitEl) {
    traitEl.innerHTML = STARTING_TRAITS.map(t => {
      const unlocked = meta.traitsUnlocked.includes(t.id);
      return `<button class="trait-card ${selectedTrait === t.id ? "selected" : ""} ${unlocked ? "" : "locked"}" data-trait="${t.id}" ${unlocked ? "" : "disabled"}>
        <strong>${t.icon} ${esc(t.name)}${unlocked ? "" : " 🔒"}</strong>
        <small>${unlocked ? esc(t.desc) : `Unlock: ${esc(t.unlockHint)}`}</small>
      </button>`;
    }).join("");
  }

  $("slotPicker").innerHTML = [1, 2, 3]
    .map(slot => {
      const s = getSlot(slot);
      return `<button class="slot-pick ${selectedSlot === slot ? "selected" : ""}" data-slot="${slot}">
        <b>SLOT ${slot}</b>
        <small>${s ? `${esc(s.name)} · Day ${s.day} · Overwrites` : "Empty · Ready for Day 1"}</small>
      </button>`;
    })
    .join("");

  const c = CHARACTERS.find(x => x.id === selectedCharacter);
  const m = MODES.find(x => x.id === selectedMode);
  const occupied = getSlot(selectedSlot);
  $("selectionSummary").innerHTML = `<b>${esc(c.job)}</b> · ${esc(c.employerMedicalLabel)}<br>${esc(m.name)} Difficulty · 90-Day KL Run · Slot ${selectedSlot}`;
  $("beginBtn").textContent = occupied ? "REPLACE SLOT & START" : "START MONDAY, DAY 1";
}

function renderIntro() {
  const c = character();
  const bills = settlementBillBreakdown(state);
  const emp = getEmployerMedicalInfo(state);
  const empPlain = emp.hasGroupCover
    ? `Company card covers up to ${fmt(emp.cap)} at the hospital. Anything past that comes out of your own pocket.`
    : "No company medical card. As a full-time freelancer, 100% of any hospital bill lands on you.";
  const debtPlain =
    state.debt > 0
      ? `${c.debtName} (${fmt(state.debt)} left): real monthly interest ticks every 30 days, so chip away when you can.`
      : "Starting debt-free. Keep your buffer healthy so emergencies do not force you into borrowing.";
  const day1Nudge = c.salaried
    ? `Clock in for your first shift at ${c.workplace} (7 AM to 10 AM), then explore KL once work is done.`
    : "Take your first client project or grab a kopi at the Mamak, then explore KL at your own pace.";

  setCharacterArt("introCharacterImage", c.id);
  $("introTitle").textContent = `Monday Morning, ${state.name}`;
  $("introBody").innerHTML = `
    <h3>${esc(c.job)} · Age ${state.age}</h3>
    <p>${esc(c.intro)}</p>
    <div class="story-facts">
      <span>PAY &amp; RENT<b>${c.salaried ? `${fmt(c.monthlyNet / 2)} every 15 days` : `~${fmt(c.projectBasePay)}/project`} · Rent ${fmt(bills.halfRent)}/15d${bills.halfMak ? ` + Ibu Leha ${fmt(bills.halfMak)}` : ""}</b></span>
      <span>FIRST BILL DAY (DAY 15)<b>${fmt(bills.total)} due in 15 days</b></span>
      <span>MEDICAL COVER<b>${esc(empPlain)}</b></span>
      <span>STARTING DEBT<b>${esc(debtPlain)}</b></span>
    </div>
    <div class="story-goal"><b>YOUR 90-DAY GOAL: ${esc(c.goal.title)}</b><br>${esc(c.goal.story)}</div>
    <div class="event-warning">
      <b>YOUR FIRST MOVE TODAY</b>
      ${esc(day1Nudge)}
    </div>`;
  openOverlay("introOverlay");
}

function statusEffects() {
  const s = Object.fromEntries(Object.entries(state.stats).map(([k, v]) => [k, Math.round(v)]));
  const e = [];
  for (const st of getStatStates(state)) {
    e.push({ name: `${st.icon} ${st.name}`, text: st.text, type: st.tone });
  }
  const d = ensureDirector(state);
  if (d.ahLong) e.push({ name: "🦈 Ah Long Debt", text: `Owe ${fmt(d.ahLong.owed)} next cycle`, type: "bad" });
  else if (d.ladder === 1) e.push({ name: "⚠️ Rent Warning", text: `Arrears ${fmt(d.arrears)} due`, type: "bad" });
  if (state.inspiredCharges > 0) e.push({ name: `Inspired (${state.inspiredCharges})`, text: "+30% big freelance odds", type: "good" });
  if (state.waiverActive) e.push({ name: "Waiver Active", text: "RM0/mo Takaful active", type: "good" });
  if (s.health >= 75) e.push({ name: "Healthy", text: "+8 sleep recovery", type: "good" });
  if (s.health <= 25) e.push({ name: "Unwell", text: "No gym or overtime", type: "bad" });
  if (s.energy <= 20) e.push({ name: "Exhausted", text: "4h+ actions locked", type: "bad" });
  if (s.stress >= 80) e.push({ name: "Burned Out", text: "No OT or freelance", type: "bad" });
  else if (s.stress >= 60) e.push({ name: "High Stress", text: "Take a break soon", type: "bad" });
  if (s.stress <= 25) e.push({ name: "Calm", text: "+8 sleep recovery", type: "good" });
  if (state.caffeineToday >= 4) e.push({ name: "Caffeine Cap", text: "Sleep to reset", type: "bad" });
  else if (state.caffeineToday > 2 || state.pendingCaffeinePenalty) {
    e.push({ name: "Crash Queued", text: "-20 Energy after sleep", type: "bad" });
  }
  if (hasWellnessRebate(state)) e.push({ name: "Risk Strategist", text: "15% Takaful rebate", type: "good" });
  if (!e.length) e.push({ name: "Steady", text: "Balanced daily rhythm", type: "neutral" });
  return e;
}

function explainEffects() {
  $("effectsExplanation").innerHTML = [
    ["15-Day Bill Cycle", "Every 15 days (Day 15, 30, 45...), payday and bills arrive together: rent, Takaful, Myvi instalment, loan minimum, and optional Ibu Leha allowance."],
    ["Weekday Shifts vs. Freelance", "Weekday shifts (Mon to Fri, 7 AM to 10 AM) keep payday safe and build Career XP. Freelance gigs pay straight into cash, and Mamak leads boost your odds of landing a big client."],
    ["GoodPartner Takaful & Daus", "Checking plans or running a Claim Check-Up with Daus costs 0 Energy and 0 time. Under BNM rules, emergency and accident admissions waive deductibles to RM0."],
    ["Myvi Loan & EPF Akaun 3", "The RM0-down Myvi Graduate Loan feels great right away, though RM580/mo squeezes your Debt Service Ratio. Save EPF Akaun 3 for genuine cash emergencies."],
    ["Asia Perfect College", "Finish 3 to 5 sessions per rank to unlock permanent salary, freelance, stress, and Takaful perks."],
    ["KL Weather & Health", "Monsoon rain, afternoon haze, and Dengue Alerts shift your daily risk. Check 📊 Stats anytime to see your full Risk Exposure."]
  ]
    .map(([title, text]) => `<article><b>${title}</b><span>${text}</span></article>`)
    .join("");
  openOverlay("effectsOverlay");
}

// --- PROGRESSION & ECONOMY HELPERS ---
function repetitionCount(id) {
  const h = state.actionUsage?.[id];
  return h?.lastDay === state.totalDays ? h.count : 0;
}
function repetitionScale(id) {
  return ACTION_RULES[id]?.diminish ? (repetitionCount(id) === 0 ? 1 : repetitionCount(id) === 1 ? 0.5 : 0.25) : 1;
}
function recruiterCooldownDays() {
  return skillRank(state, "communication") >= 2 ? 4 : 7;
}
function repetitionRestriction(a) {
  const rule = ACTION_RULES[a.id];
  const h = state.actionUsage?.[a.id];
  if (!rule) return null;
  const limit = dailyActionLimit(state, a.id);
  if (limit && repetitionCount(a.id) >= limit) {
    return rule.reason || `${a.title} already done today`;
  }
  const cd = a.id === "network" ? recruiterCooldownDays() : a.id === "date" ? dateCooldownDays(state) : rule.cooldown;
  if (cd && h) {
    const left = cd - (state.totalDays - h.lastDay);
    if (left > 0) return `Available again in ${left} day${left === 1 ? "" : "s"}`;
  }
  return null;
}
function recordActionUse(id) {
  if (!ACTION_RULES[id]) return;
  const count = repetitionCount(id);
  state.actionUsage[id] = { lastDay: state.totalDays, count: count + 1 };
}
function socialDialogue(id) {
  const arr = SOCIAL_DIALOGUE[id];
  return arr ? arr[(state.actionCounts[id] || 0) % arr.length] : "Good catch-up.";
}

function mamakMealTitle() {
  const h = hour(state);
  if (h < 11) return "Roti Canai & Kopi Breakfast";
  if (h < 16) return "Nasi Kandar Lunch";
  if (h < 20) return "Mee Goreng & Teh Tarik";
  return "Late-Night Roti Banjir Supper";
}
function dateTitle() {
  const h = hour(state);
  const slot = h >= 5 && h < 12 ? "Morning" : h >= 12 && h < 17 ? "Afternoon" : h >= 17 && h < 21 ? "Evening" : "Late-Night";
  if (state.relationship === "Dating") {
    if (slot === "Morning") return "Morning Kopi with Tessa";
    if (slot === "Afternoon") return "Afternoon Coffee Date with Tessa";
    if (slot === "Evening") return "Evening Dinner Date with Tessa";
    return "Late-Night Teh Tarik with Tessa";
  }
  if (state.relationship === "Seeing Someone") {
    if (slot === "Morning") return "Morning Coffee Date with Tessa";
    if (slot === "Afternoon") return "Afternoon Coffee Date with Tessa";
    if (slot === "Evening") return "Evening Date with Tessa";
    return "Late-Night Supper Date with Tessa";
  }
  if (slot === "Morning") return "Morning Kopi Date with Tessa";
  if (slot === "Afternoon") return "Afternoon Coffee Date with Tessa";
  if (slot === "Evening") return "Evening Hangout with Tessa";
  return "Late-Night Supper Date with Tessa";
}

function dailyLivingCost() {
  let base = (DEBUG_CONSTANTS.dailyLivingCostBase || 42) + (state.dailyCostExtra || 0);
  if (skillRank(state, "finance") >= 1) base -= 6;
  if (confidantRank(state, "ibuleha") >= 2) base -= 5;
  if (state.startingTrait === "kampung_grit") base -= 4;
  if (hasUpgrade(state, "myvi")) base -= 10;
  else if (hasUpgrade(state, "motorbike")) base -= 8;
  return Math.max(14, Math.round(base * mode().cost));
}

function promotionXPRequirement() {
  return 40 + (Math.max(1, state.careerLevel) - 1) * 20;
}
function promotionSkillRankRequirement() {
  return state.careerLevel === 1 ? 1 : 2;
}
function nextJobTitle() {
  return getJobTitleForLevel(state, state.careerLevel + 1);
}
function promotionChance() {
  let bonus = stateMods(state).promo;
  if (skillRank(state, "communication") >= 1) bonus += 0.15;
  if (skillRank(state, "data") >= 3) bonus += 0.12;
  if (skillRank(state, "creative") >= 3) bonus += 0.12;
  return clamp(0.32 + state.stats.skill / 220 + state.careerXP / 180 - state.stats.stress / 320 + bonus, 0.2, 0.95);
}
function jobSearchChance() {
  const bonus = skillRank(state, "communication") >= 1 ? 0.15 : 0;
  return clamp(0.22 + state.stats.skill / 160 + state.stats.bonds / 320 + bonus, 0.2, 0.88);
}

/**
 * Medium-Risk Freelance Success Odds (Naturally connected to Mamak Inspiration, Skills & Stress!)
 */
function freelanceBigClientChance() {
  let chance = 0.32 + stateMods(state).freelance;
  chance += totalSkillRanks(state) * 0.06;
  if (hasUpgrade(state, "laptop")) chance += 0.14;
  if (state.inspiredCharges > 0) chance += 0.3;
  return clamp(chance, 0.1, 0.92);
}

function sideHustleMultiplier() {
  let mult = 1;
  if (character().trait === "flexible") mult *= 1.25;
  if (skillRank(state, "data") >= 3) mult *= 1.35;
  if (skillRank(state, "creative") >= 2) mult *= 1.2;
  if (hasUpgrade(state, "laptop")) mult *= 1.25;
  if (confidantRank(state, "rigin") >= 4) mult *= 1.05;
  if (state.startingTrait === "second_chance") mult *= 1.1;
  return mult;
}

function goalProgress() {
  const g = character().goal;
  if (g.type === "savings") {
    return { pct: clamp((state.savings / g.target) * 100), detail: `${fmt(state.savings)} / ${fmt(g.target)}` };
  }
  if (g.type === "debt") {
    return {
      pct: clamp(((g.start - state.debt) / (g.start - g.target)) * 100),
      detail: `${fmt(state.debt)} left · Goal ${fmt(g.target)}`
    };
  }
  const buffer = state.cash + state.savings;
  return { pct: clamp((buffer / g.target) * 100), detail: `${fmt(buffer)} / ${fmt(g.target)}` };
}

function subgoalHTML() {
  const work = state.actionCounts.shift || 0;
  const ranks = totalSkillRanks(state);
  const bills = settlementBillBreakdown(state);
  if (daysUntilSettlement(state) <= 4 && state.cash < bills.total) {
    return `<b>URGENT</b>Bill Day is in ${daysUntilSettlement(state)}d and you are ${fmt(bills.total - state.cash)} short!`;
  }
  if (work < 2) return `<b>FOCUS</b>Log steady shifts or try a freelance gig boosted by a Mamak lead.`;
  if (ranks < 1) return `<b>FOCUS</b>Train at Asia Perfect College (3 sessions) to unlock your first Skill Rank.`;
  if (!isCoverActive(state, "medical") && !isCoverPending(state, "medical")) {
    return `<b>FOCUS</b>Review GoodPartner Takaful (0 Energy) before a hospital shock hits.`;
  }
  return `<b>FOCUS</b>Build your 3-Month Goal while keeping your DSR & Risk healthy.`;
}

// --- TENSION-FIRST HUD & MAIN RENDER ---
function render() {
  if (!state) return;
  normaliseState(state);
  resolveLoadedConsequences();
  const c = character();
  const m = mode();
  const p = period(state);
  const w = getWeather(state);
  const risk = computeRiskProfile(state);
  const bills = settlementBillBreakdown(state);
  const dLeft = daysUntilSettlement(state);
  const cyclePct = clamp(((15 - dLeft) / 15) * 100);

  setCharacterArt("hudPortraitImage", c.id);
  const ride = currentRideBadge(state);
  const outfitTag = state.wentFreelance ? "🚀 Indie" : state.careerLevel >= 2 ? "✨ Senior" : ride.icon;
  $("playerName").textContent = state.name;
  $("jobLabel").textContent = `${state.job} · LV ${state.careerLevel}`;
  $("chapterLabel").textContent = `Month ${monthNumber(state)} · ${outfitTag} ${ride.label} · ${totalSkillRanks(state)}/12 Ranks`;

  const xpNeed = promotionXPRequirement();
  $("careerXpLabel").textContent = `${Math.round(state.careerXP)}/${xpNeed} XP`;
  $("careerFill").style.width = clamp((state.careerXP / xpNeed) * 100) + "%";

  // PRIMARY BAR: Loud Payday & Bills Countdown Clocks!
  const salaried = isSalaried();
  const paydayEl = $("paydayClockCard");
  if (paydayEl) {
    const incoming = salaried ? Math.round((state.monthlySalary / 2) * m.reward) + Math.round(state.accruedOT) : state.cycleFreelanceEarned;
    paydayEl.classList.add("ui-tip");
    paydayEl.tabIndex = 0;
    paydayEl.dataset.tip = salaried
      ? "Your salary and logged overtime land every 15 days. Clock weekday shifts so HR does not dock your pay."
      : "Tracks what you have earned from client projects and freelance gigs this 15-day cycle.";
    paydayEl.innerHTML = `
      <div class="dc-top">
        <span>${salaried ? "🟩 PAYDAY" : "🟩 CYCLE INCOME"}</span>
        <b class="num">${dLeft}d left</b>
      </div>
      <div class="dc-val num">${salaried ? `+${fmt(incoming)}` : fmt(incoming)}</div>
      <div class="dc-bar"><i style="width:${cyclePct}%"></i></div>`;
  }

  const billsEl = $("billsClockCard");
  if (billsEl) {
    const short = state.cash < bills.total;
    const urgent = dLeft <= 5;
    billsEl.className = `deadline-clock bills-clock ui-tip ${short && urgent ? "critical" : urgent || short ? "warn" : ""}`;
    billsEl.tabIndex = 0;
    billsEl.dataset.tip = "Total due on your next 15-day Bill Day: rent, Takaful, loan minimums, and Ibu Leha's allowance if turned on.";
    billsEl.innerHTML = `
      <div class="dc-top">
        <span>🟥 BILLS DUE</span>
        <b class="num">in ${dLeft}d</b>
      </div>
      <div class="dc-val num">${fmt(bills.total)} ${short ? "<small>SHORT</small>" : "<small>OK</small>"}</div>
      <div class="dc-bar"><i style="width:${cyclePct}%"></i></div>`;
  }

  // PRIMARY VITALS (Cash, Energy, Stress; Risk % lives in Stats modal)
  const eVal = Math.round(state.stats.energy);
  const sVal = Math.round(state.stats.stress);
  $("primaryVitals").innerHTML = `
    <article class="vital vital-cash ui-tip" tabindex="0" data-tip="Cash ready to spend now. If Cash runs out, emergencies pull from Savings, then Investments, then Debt.">
      <span>💵 CASH</span>
      <b class="num">${fmt(state.cash)}</b>
    </article>
    <article class="vital ui-tip ${eVal <= 20 ? "vital-bad" : ""}" tabindex="0" data-tip="Spent on shifts, classes, and hangouts. At 20 or below, 4+ hour actions lock until you sleep or rest.">
      <div class="v-head"><span>⚡ ENERGY</span><b class="num">${eVal}/${state.maxEnergy}</b></div>
      <div class="v-track"><i style="width:${(eVal / state.maxEnergy) * 100}%;background:${eVal <= 20 ? "var(--coral)" : eVal <= 45 ? "var(--amber)" : "var(--mint)"}"></i></div>
    </article>
    <article class="vital ui-tip ${sVal >= 80 ? "vital-bad" : ""}" tabindex="0" data-tip="At 80+, overtime and freelance lock. Hit 100 Stress and your body forces a full burnout recovery day.">
      <div class="v-head"><span>🌡️ STRESS</span><b class="num">${sVal}/100</b></div>
      <div class="v-track"><i style="width:${sVal}%;background:${sVal >= 80 ? "var(--coral)" : sVal >= 60 ? "var(--amber)" : "var(--teal)"}"></i></div>
    </article>`;

  // SIDEBAR COMPACT CORE VITALS (Health, Happy, Skill, Bonds)
  const coreEl = $("coreVitalsGrid");
  if (coreEl) {
    const hVal = Math.round(state.stats.health);
    const hapVal = Math.round(state.stats.happiness);
    const skVal = Math.round(state.stats.skill);
    const bVal = Math.round(state.stats.bonds);
    coreEl.innerHTML = [
      [
        "❤️ Health",
        hVal,
        hVal <= 30 ? "var(--coral)" : hVal <= 55 ? "var(--amber)" : "var(--mint)",
        "Low Health (25 or below) locks gym and overtime and raises clinic odds. Keep it at 75+ for bonus sleep recovery."
      ],
      [
        "🙂 Happy",
        hapVal,
        hapVal <= 30 ? "var(--coral)" : "var(--amber)",
        "Keeps your momentum steady. At 75+ Happy, you earn bonus Bonds whenever you hang out with friends or family."
      ],
      [
        "🛠️ Skill",
        skVal,
        "var(--teal)",
        "Raises promotion odds, job-search offers, and freelance payouts. Train at Asia Perfect College to unlock Skill Ranks."
      ],
      [
        "🤝 Bonds",
        bVal,
        "#c084fc",
        "Your KL circle. Reaching 35+ unlocks dates with Tessa, and ranking up confidants unlocks perks like shift cover and mamak tabs."
      ]
    ]
      .map(
        ([label, val, color, tip]) => `
      <div class="core-vital ui-tip" tabindex="0" data-tip="${esc(tip)}">
        <div class="cv-head"><span>${label}</span><b class="num">${val}</b></div>
        <div class="cv-track"><i style="width:${clamp(val)}%;background:${color}"></i></div>
      </div>`
      )
      .join("");
  }

  // Map Clock, Weekend Theme & Weather Pill
  const wknd = isWeekend(state);
  if (typeof document !== "undefined") document.body.dataset.weekend = wknd ? "true" : "false";
  $("dayLabel").textContent = `${weekdayName(state).toUpperCase()} · DAY ${state.day}/${m.days}`;
  $("clockLabel").textContent = clockText(state);
  $("periodLabel").textContent = wknd ? `WEEKEND · ${p.toUpperCase()}` : p.toUpperCase();
  $("weatherPill").innerHTML = `${w.icon} <b>${esc(w.label)}</b>`;
  $("weatherPill").title = w.tip;
  $("mapFrame").dataset.period = p;
  $("officeMapLabel").textContent = c.workplace.toUpperCase();

  // Sidebar Compact Summary
  $("savingsLabel").textContent = fmt(state.savings);
  $("investLabel").textContent = fmt(state.investments);
  $("debtLabel").textContent = fmt(state.debt);
  $("epfLabel").textContent = fmt(state.epfAkaun3);
  $("worthLabel").textContent = fmt(netWorth(state));

  const dsr = computeDSRPercent(state);
  $("dsrBadge").textContent = `DSR ${dsr}%`;
  $("dsrBadge").className = `dsr-pill num ${dsr >= 45 ? "bad" : dsr >= 28 ? "warn" : "good"}`;

  $("incomeDetails").innerHTML = [
    [salaried ? "Net / Mo" : "Project", salaried ? fmt(state.monthlySalary) : fmt(state.projectPay)],
    ["Daily Cost", fmt(dailyLivingCost())],
    ["Takaful", state.waiverActive ? "RM0" : fmt(getMonthlyContribution(state))]
  ]
    .map(([label, value]) => `<div><span>${label}</span><b class="num">${value}</b></div>`)
    .join("");

  const coverNoteEl = $("coverNote");
  if (coverNoteEl) {
    const activeCount = Object.keys(TAKAFUL_PLANS).filter(id => isCoverActive(state, id)).length;
    coverNoteEl.innerHTML = `<small>${
      activeCount > 0
        ? `${activeCount} active plan${activeCount === 1 ? "" : "s"} with Daus · Check 📊 Stats for full Risk Exposure.`
        : "No personal plans yet. Visiting Daus costs 0 Energy."
    }</small>`;
  }

  $("coverRow").innerHTML = Object.entries(TAKAFUL_PLANS)
    .map(([id, plan]) => {
      const unavailable = state.preExisting && state.cover[id] === "off" && plan.preExistingBlocked;
      const cd = coverCooldownDaysLeft(state, id);
      const days = isCoverPending(state, id) ? Math.max(0, state.coverActivate[id] - state.totalDays) : 0;
      const tierTag =
        id === "medical" && isCoverActive(state, id)
          ? state.coverTier.medical === "comprehensive"
            ? "COMP"
            : "BASIC"
          : null;
      const status = unavailable
        ? "BLOCKED"
        : isCoverActive(state, id)
        ? tierTag || "ACTIVE"
        : isCoverPending(state, id)
        ? `WAIT ${days}D`
        : cd > 0
        ? `COOL ${cd}D`
        : "OFF";
      const cls = unavailable || cd > 0 ? "unavailable" : isCoverActive(state, id) ? "active" : isCoverPending(state, id) ? "pending" : "";
      return `<span class="cover-pill ${cls}">${plan.icon} <strong>${plan.shortLabel}</strong><em>${status}</em></span>`;
    })
    .join("");

  const goal = goalProgress();
  $("goalTitle").textContent = c.goal.title;
  $("goalPercent").textContent = Math.round(goal.pct) + "%";
  $("goalFill").style.width = goal.pct + "%";
  $("goalDetail").textContent = goal.detail;
  $("subgoalBox").innerHTML = subgoalHTML();

  const intentsEl = $("intentsList");
  if (intentsEl) {
    const asks = activeIntents(state).map(it => intentForHud(it, state));
    intentsEl.innerHTML = asks.length
      ? asks
          .map(
            a => `
        <button class="intent-item intent-btn ${a.urgent ? "urgent" : ""}" ${a.location ? `data-location="${a.location}"` : ""}>
          <div><strong>${esc(a.text)}</strong><small>${esc(a.from)}${a.locationLabel ? ` · 📍 ${esc(a.locationLabel)}` : ""}</small></div>
          <span class="intent-due">${esc(a.label)}</span>
        </button>`
          )
          .join("")
      : `<div class="intent-empty">All caught up for now. Check phone tomorrow morning.</div>`;
  }

  const statStates = getStatStates(state);
  const topMood = statStates.find(x => x.id === "frazzled") || statStates.find(x => x.id === "rundown") || statStates.find(x => x.id === "onaroll");
  if (typeof document !== "undefined") document.body.dataset.mood = topMood ? topMood.id : "";

  $("effectsList").innerHTML = statusEffects()
    .slice(0, 4)
    .map(e => `<article class="effect ${e.type}"><b>${esc(e.name)}</b><span>${esc(e.text)}</span></article>`)
    .join("");

  renderPhoneBadge();
  updateSoundBtn();
  refreshAllContextBars();
  updateHotspots();
  save();
}

function isOpen(location) {
  const [start, end] = LOCATION_INFO[location].open;
  const h = hour(state);
  return h >= start && h < end;
}
function hotspotHours(location) {
  const [s, e] = LOCATION_INFO[location].open;
  return s === 0 && e === 24 ? "Open 24 hours." : `Open ${hourLabel(s)} to ${hourLabel(e)}.`;
}

function updateHotspots() {
  document.querySelectorAll(".hotspot,.mobile-map-pin").forEach(b => {
    const id = b.dataset.location;
    const info = LOCATION_INFO[id];
    if (!info) return;
    const [start, end] = info.open;
    const open = isOpen(id);
    b.classList.toggle("closed", !open);
    b.dataset.hours =
      start === 0 && end === 24
        ? "OPEN 24 HOURS"
        : open
        ? `OPEN NOW · Closes ${hourLabel(end)}`
        : `CLOSED · Opens ${hourLabel(start)} to ${hourLabel(end)}`;
  });
}

function renderSceneLayers(location) {
  const el = $("sceneLayers");
  if (!el) return;
  if (location !== "home" || !state) {
    el.innerHTML = "";
    return;
  }
  const props = [];
  if (hasUpgrade(state, "mattress")) props.push(`<span class="room-prop prop-mattress">🛏️ Orthopedic Mattress</span>`);
  if (hasUpgrade(state, "desk")) props.push(`<span class="room-prop prop-desk">🪑 Ergo Desk</span>`);
  if (hasUpgrade(state, "laptop")) props.push(`<span class="room-prop prop-laptop">💻 Pro Workstation</span>`);
  if (hasUpgrade(state, "studio")) props.push(`<span class="room-prop prop-studio">🏢 LRT Studio Lease</span>`);
  if (confidantRank(state, "tessa") >= 3) props.push(`<span class="room-prop keepsake prop-mug">🏺 Tessa's Ceramic Mug</span>`);
  if (confidantRank(state, "ibuleha") >= 2) props.push(`<span class="room-prop keepsake prop-tupperware">🍱 Ibu Leha's Lauk</span>`);
  if (confidantRank(state, "peishan") >= 3) props.push(`<span class="room-prop keepsake prop-pass">🪪 Pei Shan's Studio Pass</span>`);
  el.innerHTML = props.join("");
}

function setScene(location, target = "locationScene") {
  const info = LOCATION_INFO[location];
  const imageId = target === "locationScene" ? "locationSceneImage" : "activitySceneImage";
  const img = $(imageId);
  const asset = info?.scene ? `assets/${info.scene}` : "assets/pixel-town.webp";
  img.classList.add("loading");
  img.onload = () => img.classList.remove("loading");
  img.onerror = () => img.classList.remove("loading");
  img.src = asset;
  if (img.complete) img.classList.remove("loading");
  if (target === "locationScene" && info) {
    $("sceneLabel").textContent = info.label;
    renderSceneLayers(location);
  }
}

/**
 * Fast 0.30s Commute Wipe showing your actual ride (LRT / Kapcai / Myvi) when moving between places!
 */
function playCommuteWipe(location, onDone) {
  const wipe = $("commuteWipe");
  if (!wipe || state.at === location) return onDone();
  const ride = currentRideBadge(state);
  const info = LOCATION_INFO[location];
  $("commuteRideIcon").textContent = ride.icon;
  $("commuteText").textContent = `${ride.label} → ${location === "office" ? character().workplace : info.title}`;
  wipe.dataset.accent = info.accent || "amber";
  wipe.classList.add("active");
  setTimeout(() => {
    wipe.classList.remove("active");
    onDone();
  }, 290);
}

function openLocation(location, skipWipe = false) {
  if (!isOpen(location)) {
    sound.play("warn");
    return toast(`${LOCATION_INFO[location].title} is closed`, hotspotHours(location), "bad");
  }
  sound.play("click");

  const showNow = () => {
    state.at = location;
    if (location === "bank") {
      renderBank();
      refreshAllContextBars();
      openOverlay("bankOverlay");
      render();
      return;
    }
    if (location === "adviser") {
      renderTakafulHub();
      refreshAllContextBars();
      openOverlay("takafulOverlay");
      render();
      return;
    }
    const info = LOCATION_INFO[location];
    const win = $("locationWindow");
    if (win) win.dataset.accent = info.accent || "amber";
    $("locationKicker").textContent = info.kicker;
    $("locationTitle").textContent = location === "office" ? character().workplace : info.title;
    $("locationSubtitle").textContent = info.subtitle;
    setScene(location);
    if (location === "college") renderCollegeSkills();
    else if (location === "mall") renderSentralMall();
    else renderActions(location);
    refreshAllContextBars();
    openOverlay("locationOverlay");
    render();
  };

  if (skipWipe) showNow();
  else playCommuteWipe(location, showNow);
}

// --- INTERACTIVE 15-DAY PAYDAY & BILLS SETTLEMENT ENVELOPE ---
function playPaydayStampJuice(onDone) {
  const win = document.querySelector("#settlementOverlay .settlement-window");
  if (!win) return onDone();
  sound.play("payday");
  const overlay = document.createElement("div");
  overlay.className = "env-stamp-overlay";
  const coins = [
    ["-95px", "-68px"],
    ["90px", "-72px"],
    ["-118px", "18px"],
    ["112px", "26px"],
    ["-64px", "78px"],
    ["72px", "82px"],
    ["0px", "-96px"],
    ["10px", "94px"]
  ]
    .map(([dx, dy]) => `<i style="--dx:${dx};--dy:${dy}">🪙</i>`)
    .join("");
  overlay.innerHTML = `<div class="coin-burst">${coins}</div><div class="paid-stamp-slam">PAID ✓</div>`;
  win.appendChild(overlay);
  setTimeout(() => {
    overlay.remove();
    onDone();
  }, 720);
}

function showLadderConsequence(res) {
  const d = ensureDirector(state);
  if (res.ended || res.stage >= 3) {
    showReport("balik_kampung");
    return;
  }
  if (res.stage === 1) {
    sound.play("warn");
    adjust({ stress: 8, happiness: -5 });
    pushMessage(
      "Landlord",
      "Room Owner",
      "📩",
      `You were ${fmt(res.unpaid)} short today. I added a RM${ECON.lateFee} late fee. Clear ${fmt(d.arrears)} next cycle or we have a problem.`
    );
    showEventResult({
      type: "major",
      stamp: "RENT WARNING!",
      title: "Red Envelope Under Your Door",
      text: `You came up ${fmt(res.unpaid)} short on Bill Day. Your landlord slid a red warning note under the door with a RM${ECON.lateFee} late fee. Two clean cycles clear your record, but another miss gets ugly.`,
      impacts: [
        ["Arrears carried forward", -d.arrears, "bad"],
        ["Stress", 8, "bad"],
        ["Happy", -5, "bad"]
      ]
    });
    return;
  }
  if (res.stage === 2) {
    sound.play("warn");
    adjust({ stress: 10, happiness: -6 });
    showDilemmaPrompt(
      {
        id: "ah_long_temptation",
        type: "major",
        title: "Desperate Times: The Ah Long Flyer",
        text: `Two missed bill cycles in a row (${fmt(d.arrears)} unpaid). Your landlord gave you 15 days before changing the lock. On the LRT stairs, a crisp flyer offers fast cash: RM${ECON.ahLong.principal} right now, repay RM${ECON.ahLong.repay} in 15 days. Miss that repayment and you're done in KL.`,
        choices: () => [
          {
            id: "take_ah_long",
            danger: true,
            label: `🦈 Take RM${ECON.ahLong.principal} Fast Cash (Repay RM${ECON.ahLong.repay} in 15d)`,
            meta: `+${fmt(ECON.ahLong.principal)} cash now · ${fmt(ECON.ahLong.repay)} due next Bill Day`,
            desc: "Buys you immediate breathing room, but if you miss next cycle's repayment you have to pack up and leave KL.",
            resolve: () => {
              unlockLesson("ah_long_math");
              takeAhLong(state);
              addLedger("Ah Long fast cash", ECON.ahLong.principal);
              adjust({ stress: 12 });
              pushMessage(
                "Unknown Number",
                "Fast Cash KL",
                "🦈",
                `RM${ECON.ahLong.principal} transferred. Don't forget: RM${ECON.ahLong.repay} on Day ${state.day + 15}. No excuses.`
              );
              return {
                stamp: "HIGH RISK!",
                summary: `RM${ECON.ahLong.principal} hits your account in ten minutes. Your phone buzzes with a reminder you can't mute.`,
                impacts: [
                  ["Cash received", ECON.ahLong.principal, "good"],
                  ["Owed next cycle", -ECON.ahLong.repay, "bad"],
                  ["Stress", 12, "bad"]
                ]
              };
            }
          },
          {
            id: "refuse_ah_long",
            shield: true,
            label: "✊ Rip Up the Flyer & Scrape Through",
            meta: "No loan shark · Final landlord warning",
            desc: "Keep your dignity and hustle hard for the next 15 days. One more missed bill means packing for home.",
            resolve: () => {
              unlockLesson("ah_long_math");
              adjust({ happiness: 4, stress: 4 });
              pushMessage(
                "Ibu Leha",
                "Family Anchor",
                "❤️",
                "Whatever happens in KL, never borrow from loan sharks, okay? Come home before you ever touch that."
              );
              return {
                stamp: "HELD FIRM",
                summary: "You tear the flyer in half and drop it in the bin. The next 15 days will be tight, though your name stays clean.",
                impacts: [
                  ["Happy", 4, "good"],
                  ["Arrears to clear", -d.arrears, "bad"]
                ]
              };
            }
          }
        ]
      },
      "🚨 FINAL WARNING · BILL CRISIS"
    );
  }
}

function openSettlementEnvelope(step = null) {
  const s = state.pendingSettlement;
  if (!s) return;
  if (step !== null) settlementStep = step;
  else if (!document.querySelector("#settlementOverlay.open")) settlementStep = 1;

  const salaried = isSalaried();
  const d = ensureDirector(state);
  const bills = settlementBillBreakdown(state);
  const netAfterIncome = state.cash + (s.incomeCredited ? 0 : s.incomeAmount);
  const shortBy = Math.max(0, bills.total - netAfterIncome);

  const ladderWarn =
    d.ahLong
      ? `<div class="ladder-banner"><strong>🦈 AH LONG REPAYMENT DUE (${fmt(d.ahLong.owed)})</strong>Missing today's envelope ends your KL run immediately.</div>`
      : d.ladder === 2
      ? `<div class="ladder-banner"><strong>🚨 FINAL LANDLORD WARNING</strong>One more missed bill cycle means eviction and moving back home.</div>`
      : d.ladder === 1
      ? `<div class="ladder-banner"><strong>⚠️ LANDLORD WARNING ACTIVE</strong>Clear your ${fmt(d.arrears)} arrears today to avoid escalating trouble.</div>`
      : "";

  $("settlementSubtitle").textContent = `Day ${s.day} of ${mode().days} · Step ${settlementStep} of 2 (${settlementStep === 1 ? "Income Slip" : "Bills & Stamp"})`;

  if (settlementStep === 1) {
    $("settlementBody").innerHTML = `
      <div class="env-envelope-open">
        <div class="env-flap-header">
          <span>✉️ DAY ${s.day} PAYDAY ENVELOPE</span>
          <small>Step 1 of 2 · Review Your Cycle Income</small>
        </div>
        ${ladderWarn}
        <div class="env-section env-income env-slip-reveal env-step-1">
          <div class="env-title">📥 INCOME THIS CYCLE</div>
          ${
            salaried
              ? `<div class="env-row"><span>Bi-Weekly Net Salary</span><b class="num good">+${fmt(s.basePay)}</b></div>
                 ${s.otPay > 0 ? `<div class="env-row"><span>Logged Overtime</span><b class="num good">+${fmt(s.otPay)}</b></div>` : ""}
                 ${s.savingsInterest > 0 ? `<div class="env-row"><span>Savings Interest Credited</span><b class="num good">+${fmt(s.savingsInterest)}</b></div>` : ""}
                 <div class="env-row"><span>EPF Akaun 3 Added (Retirement Lifeline)</span><b class="num muted-num">+${fmt(s.epfGain)}</b></div>`
              : `<div class="env-row"><span>Freelance Earned (Already in Cash)</span><b class="num good">${fmt(s.freelanceSummary)}</b></div>
                 ${s.savingsInterest > 0 ? `<div class="env-row"><span>Savings Interest Credited</span><b class="num good">+${fmt(s.savingsInterest)}</b></div>` : ""}`
          }
        </div>
        <div class="env-summary-strip ok">
          <div><span>Cash Ready for Bills</span><b class="num">${fmt(netAfterIncome)}</b></div>
          <div><span>Upcoming Bills Total</span><b class="num">${fmt(bills.total)}</b></div>
        </div>
        <div class="event-actions env-step-actions">
          <button class="pixel-btn primary" id="envNextStepBtn">OPEN BILLS SLIP →</button>
        </div>
      </div>`;
    openOverlay("settlementOverlay");
    $("envNextStepBtn").onclick = () => {
      sound.play("click");
      openSettlementEnvelope(2);
    };
    return;
  }

  $("settlementBody").innerHTML = `
    <div class="env-envelope-open">
      <div class="env-flap-header">
        <span>🧾 DAY ${s.day} BILLS SLIP</span>
        <small>Step 2 of 2 · Settle &amp; Stamp Paid</small>
      </div>
      ${ladderWarn}
      <div class="env-section env-bills env-slip-reveal env-step-2">
        <div class="env-title">📤 BILLS DUE TODAY (HALF-MONTH)</div>
        <div class="env-row"><span>${hasUpgrade(state, "studio") ? "Studio Apartment Rent" : "Rented Room"}</span><b class="num bad">-${fmt(bills.halfRent)}</b></div>
        <div class="env-row">
          <span>Personal Takaful ${state.waiverActive ? "(WAIVED!)" : ""}</span>
          <b class="num ${bills.halfTakaful > 0 ? "bad" : "good"}">${bills.halfTakaful > 0 ? `-${fmt(bills.halfTakaful)}` : "RM0"}</b>
        </div>
        ${bills.halfCarLoan > 0 ? `<div class="env-row"><span>Perodua Myvi Loan Instalment</span><b class="num bad">-${fmt(bills.halfCarLoan)}</b></div>` : ""}
        ${bills.halfDebtMin > 0 ? `<div class="env-row"><span>Minimum Loan Payment (Lowers Debt)</span><b class="num bad">-${fmt(bills.halfDebtMin)}</b></div>` : ""}
        ${bills.mamakTab > 0 ? `<div class="env-row"><span>Abang Rigin's Redbook Tab</span><b class="num bad">-${fmt(bills.mamakTab)}</b></div>` : ""}
        ${bills.bridgeLoan > 0 ? `<div class="env-row"><span>Pei Shan Bridge Loan Repayment</span><b class="num bad">-${fmt(bills.bridgeLoan)}</b></div>` : ""}
        ${bills.arrears > 0 ? `<div class="env-row"><span>Unpaid Arrears &amp; Late Fee</span><b class="num bad">-${fmt(bills.arrears)}</b></div>` : ""}
        ${bills.ahLongDue > 0 ? `<div class="env-row"><span>🦈 Ah Long Repayment (FINAL)</span><b class="num bad">-${fmt(bills.ahLongDue)}</b></div>` : ""}
        <div class="env-row env-toggle-row">
          <label class="mak-toggle">
            <input type="checkbox" id="settlementMakToggle" ${state.makAllowanceOn ? "checked" : ""}>
            <span>Send Ibu Leha Allowance (${confidantRank(state, "ibuleha") >= 3 ? "+8 Happy, -6 Stress" : "+6 Bonds, +4 Happy"})</span>
          </label>
          <b class="num ${bills.halfMak > 0 ? "bad" : "muted-num"}">${bills.halfMak > 0 ? `-${fmt(bills.halfMak)}` : "RM0"}</b>
        </div>
        <div class="env-total">
          <span>TOTAL BILLS DUE</span>
          <b class="num">${fmt(bills.total)}</b>
        </div>
      </div>

      <div class="env-summary-strip ${shortBy > 0 ? "short" : "ok"}">
        <div><span>Available Cash After Payday</span><b class="num">${fmt(netAfterIncome)}</b></div>
        <div><span>Projected Cash Left</span><b class="num">${shortBy > 0 ? `SHORT BY ${fmt(shortBy)}` : fmt(netAfterIncome - bills.total)}</b></div>
      </div>

      ${
        shortBy > 0
          ? `<div class="env-triage">
              <strong>Short on Cash! Bridge ${fmt(shortBy)} below, or continue to face the landlord warning ladder:</strong>
              <div class="triage-btns">
                ${state.savings > 0 ? `<button class="pixel-btn small" id="envPullSavings">💰 Pull from Savings (${fmt(state.savings)})</button>` : ""}
                ${confidantRank(state, "peishan") >= 4 && !state.bridgeLoan ? `<button class="pixel-btn small" id="envBridgeLoan">🤝 Borrow RM500 from Pei Shan (0%)</button>` : ""}
                ${state.epfAkaun3 > 0 ? `<button class="pixel-btn danger small" id="envTapEpf">🏛️ Tap EPF Akaun 3 (${fmt(state.epfAkaun3)})</button>` : ""}
              </div>
            </div>`
          : ""
      }

      <div class="event-actions env-step-actions">
        <button class="pixel-btn small" id="envBackStepBtn">← INCOME SLIP</button>
        <button class="pixel-btn ${shortBy > 0 ? "danger" : "primary"}" id="settleEnvelopeBtn">${shortBy > 0 ? "PAY WHAT YOU CAN (SHORT!)" : "CONTINUE &amp; STAMP PAID ✓"}</button>
      </div>
    </div>`;

  openOverlay("settlementOverlay");

  $("envBackStepBtn").onclick = () => openSettlementEnvelope(1);

  $("settlementMakToggle").onchange = e => {
    state.makAllowanceOn = e.target.checked;
    openSettlementEnvelope(2);
  };

  if ($("envPullSavings")) {
    $("envPullSavings").onclick = () => {
      const pull = Math.min(state.savings, shortBy);
      state.savings -= pull;
      state.cash += pull;
      addLedger("Savings transfer for bills", pull);
      sound.play("coin");
      openSettlementEnvelope(2);
    };
  }

  if ($("envBridgeLoan")) {
    $("envBridgeLoan").onclick = () => {
      state.bridgeLoan = 500;
      state.cash += 500;
      addLedger("Pei Shan 0% bridge loan", 500);
      sound.play("coin");
      toast("🤝 Pei Shan Wired RM500", "Zero interest. Repays cleanly on next Bill Day.", "good");
      openSettlementEnvelope(2);
    };
  }

  if ($("envTapEpf")) {
    $("envTapEpf").onclick = () => {
      unlockLesson("epf_akaun3");
      const pull = Math.min(state.epfAkaun3, shortBy);
      state.epfAkaun3 -= pull;
      state.epfWithdrawnTotal += pull;
      state.cash += pull;
      addLedger("EPF Akaun 3 emergency draw", pull);
      adjust({ stress: 4 });
      sound.play("warn");
      toast("EPF Akaun 3 Withdrawn", `Drew ${fmt(pull)} from retirement reserve. Saved today, costs future compounding.`, "bad");
      openSettlementEnvelope(2);
    };
  }

  $("settleEnvelopeBtn").onclick = finalizeSettlementEnvelope;
}

function finalizeSettlementEnvelope() {
  const s = state.pendingSettlement;
  if (!s) return;
  const c = character();
  const salaried = isSalaried();
  const bills = settlementBillBreakdown(state);
  const prevLadder = ensureDirector(state).ladder;

  if (salaried && !s.incomeCredited) {
    gainCash(s.incomeAmount, s.otPay > 0 ? "Bi-weekly salary + OT" : "Bi-weekly net salary");
    state.epfAkaun3 += s.epfGain;
    s.incomeCredited = true;
  }

  const res = resolveSettlement(state, bills.baseTotal);
  state.totals.spent += res.paid;
  addLedger(res.clean ? "15-day bills settled" : "Partial bill payment (short)", -res.paid);

  if (res.clean) {
    state.mamakTab = 0;
    state.bridgeLoan = 0;
    if (bills.halfTakaful > 0) {
      state.totals.premiums += bills.halfTakaful;
      state.takafulCycleContrib = (state.takafulCycleContrib || 0) + bills.halfTakaful;
    }
    if (bills.halfDebtMin > 0) {
      state.debt = Math.max(0, state.debt - bills.halfDebtMin);
      state.totals.debtPaid += bills.halfDebtMin;
      if (state.totals.debtPaid >= 1500) unlockLesson("debt_minimums");
    }
    if (bills.halfMak > 0) {
      if (confidantRank(state, "ibuleha") >= 3) adjust({ bonds: 6, happiness: 8, stress: -6 });
      else adjust({ bonds: 6, happiness: 4 });
      gainConfidantXP("ibuleha", 8);
    }
    if (!salaried && s.day >= 45) unlockLesson("freelance_floor");
  }

  // Monthly loan interest every 30 days
  if (s.day % 30 === 0 && state.debt > 0) {
    const interest = Math.round(state.debt * (c.debtRate / 100));
    state.debt += interest;
    addLedger("Monthly loan interest", -interest);
  }

  state.cycleFreelanceEarned = 0;
  state.pendingSettlement = null;

  const afterClose = () => {
    closeOverlay("settlementOverlay");
    if (res.clean) {
      toast("✓ Cycle Settled!", `All Day ${s.day} bills stamped paid.`, "good");
      if (prevLadder > 0 && res.stage < prevLadder) {
        toast("Landlord Trust Restored", "Two clean cycles cleared your warning!", "good");
      }
      if (s.day === 15) {
        pushMessage(
          "Pei Shan",
          "Senior Colleague",
          "🐈",
          "First payday cycle cleared! Don't blow it all at Sentral Mall tonight... unless it's actually useful."
        );
      } else if (s.day === 30 && hasUpgrade(state, "myvi")) {
        pushMessage(
          "Ibu Leha",
          "Family Anchor",
          "❤️",
          "Saw your new Myvi photo! Nice car, just keep watching your monthly instalments and savings, okay?"
        );
      }
      render();
      checkEndpoint();
    } else {
      render();
      showLadderConsequence(res);
    }
  };

  if (res.clean) playPaydayStampJuice(afterClose);
  else afterClose();
}

// --- UNIFIED CAREER & SECONDARY STATS DRAWER ---
function openCareerDrawer() {
  sound.play("click");
  const c = character();
  const w = getWeather(state);
  const risk = computeRiskProfile(state);
  const emp = getEmployerMedicalInfo(state);
  const xpNeed = promotionXPRequirement();
  const rankNeed = promotionSkillRankRequirement();
  const curMaxRank = maxSkillRank(state);
  const xpPct = clamp((state.careerXP / xpNeed) * 100);
  const xpOk = Math.round(state.careerXP) >= xpNeed;
  const rankOk = curMaxRank >= rankNeed;
  const canPromo = canPromoteFurther(state);
  const ownedList = UPGRADES.filter(u => hasUpgrade(state, u.id));

  const exposureLabel = risk.level === "high" ? "High" : risk.level === "medium" ? "Moderate" : "Low";
  const pushingUp = [];
  if (Math.round(state.stats.stress) >= 60) pushingUp.push("High Stress is wearing down your immune system and raising clinic odds.");
  if (Math.round(state.stats.health) <= 55) pushingUp.push("Low Health makes illness and recovery days much more likely.");
  if (state.caffeineToday > 2 || state.pendingCaffeinePenalty) pushingUp.push("Heavy caffeine use is straining your rest and next-morning Energy.");
  if (w.id === "dengue_alert") pushingUp.push("Local Dengue Alert in KL raises dengue and clinic visit odds right now.");
  else if (w.id === "monsoon") pushingUp.push("Monsoon rain makes KL roads slicker during commutes.");
  else if (w.id === "haze") pushingUp.push("Afternoon haze raises respiratory and fatigue strain.");
  if (hasUpgrade(state, "motorbike")) pushingUp.push("Riding a kapcai motorbike raises road accident exposure.");
  if (confidantRank(state, "thiru") >= 1 && habitRiskMultiplier(state) > 1.15) {
    pushingUp.push("Daus's check-up: recent overtime or skipped workouts are nudging your hospital odds upward.");
  }
  if (!pushingUp.length) pushingUp.push("Nothing major right now. Your daily routine is keeping emergency odds low.");

  const protectingYou = [];
  if (isCoverActive(state, "medical")) {
    protectingYou.push(`Personal Medical Takaful (${state.coverTier?.medical === "comprehensive" ? "Comprehensive" : "Basic"}) covers big hospital bills.`);
  }
  if (isCoverActive(state, "income")) protectingYou.push("Income Shield & Hibah replaces daily income if MC or injury keeps you off work.");
  if (isCoverActive(state, "ci")) protectingYou.push("Critical Illness Takaful provides a RM40,000 lump sum if a major diagnosis hits.");
  if (emp.hasGroupCover) protectingYou.push(`Company medical card covers up to ${fmt(emp.cap)} at the hospital.`);
  if (Math.round(state.stats.health) >= 75) protectingYou.push("Strong Health (75+) gives you +8 bonus sleep recovery and lower illness odds.");
  if (Math.round(state.stats.stress) <= 30) protectingYou.push("Low Stress keeps your mind sharp and adds +8 bonus sleep recovery.");
  if (!protectingYou.length) protectingYou.push("No personal Takaful active yet. Visiting Daus at GoodPartner costs 0 Energy.");

  const exposureCls = risk.level === "high" ? "high" : risk.level === "medium" ? "moderate" : "low";
  $("careerBody").innerHTML = `
    <div class="secondary-vitals-strip">
      <span>❤️ Health <b class="num">${Math.round(state.stats.health)}/100</b></span>
      <span>🙂 Happy <b class="num">${Math.round(state.stats.happiness)}/100</b></span>
      <span>🛠️ Skill <b class="num">${Math.round(state.stats.skill)}/100</b></span>
      <span>🤝 Bonds <b class="num">${Math.round(state.stats.bonds)}/100</b></span>
      <span>❤️ Status <b>${esc(state.relationship)}</b></span>
    </div>
    <section class="exposure-card exposure-${exposureCls}">
      <div class="exposure-header">
        <div>
          <span class="window-kicker">HEALTH &amp; EMERGENCY EXPOSURE</span>
          <h3>${exposureLabel} Exposure · ${w.icon} ${esc(w.label)}</h3>
        </div>
        <span class="exposure-badge ${exposureCls}">${exposureLabel.toUpperCase()}</span>
      </div>
      <div class="exposure-columns">
        <div class="exposure-list exposure-push">
          <b>What is pushing your odds up</b>
          <ul>${pushingUp.map(item => `<li>${esc(item)}</li>`).join("")}</ul>
        </div>
        <div class="exposure-list exposure-shield">
          <b>What is protecting you</b>
          <ul>${protectingYou.map(item => `<li>${esc(item)}</li>`).join("")}</ul>
        </div>
      </div>
    </section>
    <div class="career-hero-grid">
      <section class="career-panel">
        <span class="window-kicker">CAREER LADDER</span>
        <h3>${esc(state.job)} (Level ${state.careerLevel}/${MAX_CAREER_LEVEL})</h3>
        <p class="career-sub">${isSalaried() ? `Monthly Net: <b>${fmt(state.monthlySalary)}/mo</b> (Paid Day 15 &amp; 30)` : `Project Base: <b>${fmt(state.projectPay)}/project</b>`}</p>
        ${
          canPromo
            ? `<div class="promo-box">
                <div class="promo-head">
                  <span>Next Role: <b>${esc(nextJobTitle())}</b></span>
                  <span class="promo-reward">${isSalaried() ? "+RM500/mo" : "+RM65/project"}</span>
                </div>
                <div class="promo-req ${xpOk ? "met" : ""}">
                  <span>${xpOk ? "✓" : "○"} Career XP (${Math.round(state.careerXP)} / ${xpNeed})</span>
                  <div class="mini-track"><i style="width:${xpPct}%"></i></div>
                </div>
                <div class="promo-req ${rankOk ? "met" : ""}">
                  <span>${rankOk ? "✓" : "○"} Any College Skill Rank ${rankNeed}+ (Highest: Rank ${curMaxRank})</span>
                </div>
                <small class="promo-odds">Live promotion odds: <b class="num">${Math.round(promotionChance() * 100)}%</b></small>
              </div>`
            : `<div class="promo-box"><div class="promo-head"><span>★ TOP CAREER LEVEL REACHED</span><span class="promo-reward">MAX LV ${MAX_CAREER_LEVEL}</span></div><small class="promo-odds">You have climbed all the way to the top of your track.</small></div>`
        }
      </section>
      <section class="career-panel">
        <span class="window-kicker">OWNED GEAR &amp; LIFESTYLE</span>
        <h3>Your KL Setup</h3>
        ${
          ownedList.length
            ? `<div class="owned-upgrade-list">${ownedList
                .map(u => `<div class="owned-chip"><span>${u.icon} <b>${esc(u.name)}</b></span><small>${esc(u.perk)}</small></div>`)
                .join("")}</div>`
            : `<p class="career-sub">Starter room &amp; LRT pass. Visit <b>Sentral Mall</b> when ready to upgrade.</p>`
        }
      </section>
    </div>
    <h3 class="section-label">COLLEGE SKILL MASTERY</h3>
    <div class="career-skill-grid">
      ${SKILL_TRACKS.map(track => {
        const rank = skillRank(state, track.id);
        const sess = skillSessionCount(state, track.id);
        const need = track.sessionsPerRank[rank] || 0;
        const pct = rank >= 3 ? 100 : clamp((sess / need) * 100);
        const unlocked = track.ranks.slice(0, rank);
        return `
          <article class="cs-card ${rank >= 3 ? "mastered" : ""}">
            <div class="cs-head">
              <b>${track.icon} ${esc(track.name)}</b>
              <span class="num">${rank >= 3 ? "MAX RANK 3" : `RANK ${rank} · ${sess}/${need} sessions`}</span>
            </div>
            <div class="mini-track"><i style="width:${pct}%"></i></div>
            ${
              unlocked.length
                ? `<ul class="perk-list">${unlocked.map(r => `<li class="perk-unlocked">✓ R${r.rank}: ${esc(r.perkLabel)}</li>`).join("")}</ul>`
                : `<small class="muted-note">Rank 1 unlocks: ${esc(track.ranks[0].perkLabel)}</small>`
            }
          </article>`;
      }).join("")}
    </div>`;

  refreshAllContextBars();
  openOverlay("careerOverlay");
}

// --- PERSONA-STYLE MULTI-SESSION COLLEGE ---
function renderCollegeSkills() {
  const open = isOpen("college");
  const exhausted = Math.round(state.stats.energy) <= 20;
  $("actionList").classList.add("skill-grid");
  $("actionList").innerHTML = SKILL_TRACKS.map(track => {
    const rank = skillRank(state, track.id);
    const sessions = skillSessionCount(state, track.id);
    const mastered = rank >= 3;
    const nextRankObj = mastered ? null : track.ranks[rank];
    const sessionsNeeded = mastered ? 0 : track.sessionsPerRank[rank];
    const cost = mastered ? 0 : track.sessionCost[rank];
    const pct = mastered ? 100 : clamp((sessions / sessionsNeeded) * 100);
    const willRankUp = !mastered && sessions + 1 >= sessionsNeeded;

    const pips = [1, 2, 3]
      .map(n => `<span class="tier-pip ${rank >= n ? "done" : rank + 1 === n ? "next" : ""}">R${n}</span>`)
      .join("");
    const unlockedList = track.ranks
      .slice(0, rank)
      .map(r => `<li class="perk-unlocked">✓ R${r.rank}: ${esc(r.perkLabel)}</li>`)
      .join("");

    let reason = null;
    if (!mastered) {
      if (!open) reason = hotspotHours("college");
      else if (hour(state) + track.sessionHours > LOCATION_INFO.college.open[1]) reason = `Ends after ${hourLabel(LOCATION_INFO.college.open[1])}`;
      else if (exhausted && track.sessionHours >= 4) reason = "Exhausted: rest first";
      else if (Math.round(state.stats.energy) < track.sessionEnergy) reason = `Needs ${track.sessionEnergy} Energy`;
      else if (state.cash < cost) reason = `Needs ${fmt(cost)} cash`;
    }

    return `
      <article class="skill-track-card ${mastered ? "mastered" : ""}">
        <div class="st-head">
          <div>
            <h4><span>${track.icon}</span> ${esc(track.name)}</h4>
            <p>${esc(track.summary)}</p>
          </div>
          <div class="tier-pips">${pips}</div>
        </div>
        ${unlockedList ? `<ul class="perk-list">${unlockedList}</ul>` : ""}
        ${
          mastered
            ? `<div class="mastered-banner">★ MASTERED: ALL PERMANENT PERKS ACTIVE</div>`
            : `<div class="st-next">
                <div class="st-next-head">
                  <b>Rank ${nextRankObj.rank}: ${esc(nextRankObj.title)}</b>
                  <span class="st-perk-tag">PERK: ${esc(nextRankObj.perkLabel)}</span>
                </div>
                <div class="session-progress">
                  <div class="sp-row"><span>Mastery Gauge</span><b class="num">${sessions} / ${sessionsNeeded} sessions</b></div>
                  <div class="mini-track"><i style="width:${pct}%"></i></div>
                </div>
                <div class="st-meta">
                  <span>🕒 ${formatDuration(track.sessionHours)}</span>
                  <span class="energy">⚡ -${track.sessionEnergy} Energy</span>
                  <span class="money num">💵 ${fmt(cost)}</span>
                </div>
                ${reason ? `<div class="locked-reason">${esc(reason)}</div>` : ""}
                <button class="pixel-btn primary small" data-skill-track="${track.id}" ${reason ? "disabled" : ""}>
                  ${willRankUp ? `★ FINAL SESSION: RANK UP TO R${nextRankObj.rank}! (${fmt(cost)})` : `ATTEND CLASS (${fmt(cost)})`}
                </button>
              </div>`
        }
      </article>`;
  }).join("");
}

function trainSkillSession(trackId) {
  const track = SKILL_TRACKS.find(t => t.id === trackId);
  if (!track) return;
  const rank = skillRank(state, track.id);
  if (rank >= 3) return;
  const rankObj = track.ranks[rank];
  const needed = track.sessionsPerRank[rank];
  const cost = track.sessionCost[rank];

  if (!isOpen("college")) return toast("College is closed", hotspotHours("college"), "bad");
  if (hour(state) + track.sessionHours > LOCATION_INFO.college.open[1]) return toast("Too late today", "Class ends past 9 PM.", "bad");
  if (Math.round(state.stats.energy) < track.sessionEnergy) return toast("Not enough Energy", `Need ${track.sessionEnergy} Energy.`, "bad");
  if (state.cash < cost) return toast("Not enough cash", `Class fee is ${fmt(cost)}.`, "bad");

  activityFunding = [];
  sleepNotes = [];
  const before = snapshot();
  const startedAt = absoluteMinutes();
  state.lastDialogue = "";

  spend(cost, `${track.name} class`);
  state.stats.energy -= track.sessionEnergy;

  const prevSessions = skillSessionCount(state, track.id);
  const newSessions = prevSessions + 1;
  let rankedUp = false;

  if (newSessions >= needed) {
    rankedUp = true;
    state.skillRanks[track.id] = rank + 1;
    state.skillSessions[track.id] = 0;

    const c = character();
    if ((track.id === "data" && rankObj.rank === 1) || (track.id === "creative" && rankObj.rank === 1)) {
      if (c.salaried) state.monthlySalary += 250;
      else state.projectPay = Math.round(state.projectPay * 1.12);
    } else if (track.id === "creative" && rankObj.rank === 3) {
      if (c.salaried) state.monthlySalary += 400;
      else state.projectPay += 50;
    } else if (track.id === "communication" && rankObj.rank === 3) {
      if (c.salaried) state.monthlySalary += 350;
      else state.projectPay += 40;
    }
    sound.play("rankup");
  } else {
    state.skillSessions[track.id] = newSessions;
    sound.play("click");
  }

  const skillPts = track.id === "creative" && character().trait === "creative" ? 5 : 4;
  adjust({ skill: skillPts, stress: 1 }, rankedUp ? 6 : 2);
  if (track.id === "creative") adjust({ happiness: 2 });
  if (track.id === "communication") adjust({ bonds: 2 });

  advanceTime(track.sessionHours);
  state.totals.actions++;
  state.actionCounts[`study_${track.id}`] = (state.actionCounts[`study_${track.id}`] || 0) + 1;
  normaliseState(state);

  const crisis = maybeBurnoutCrash();
  if (!crisis && crossedSleepBoundary(startedAt)) forceMainSleep();
  normaliseState(state);

  const actionStub = {
    id: `study_${track.id}`,
    title: rankedUp ? `${track.name}: Rank ${rankObj.rank}!` : `${track.name} Workshop`,
    icon: track.icon,
    stamp: rankedUp ? `RANK ${rankObj.rank}!` : null,
    hours: track.sessionHours,
    returnToLocation: true,
    progressVisual: {
      label: `${track.name} Mastery`,
      fromPct: Math.round((prevSessions / needed) * 100),
      toPct: rankedUp ? 100 : Math.round((newSessions / needed) * 100),
      caption: rankedUp ? `Rank ${rankObj.rank} Unlocked!` : `${newSessions} / ${needed} sessions to Rank ${rankObj.rank}`
    }
  };

  state.pendingOutcome = buildPostActivityOutcome(actionStub);
  const after = snapshot();
  const results = diffResults(before, after);
  if (rankedUp) results.unshift({ label: `Perk Unlocked: ${rankObj.perkLabel}`, type: "skill" });
  results.push(...sleepNotes);
  if (crisis) results.unshift({ label: "Burnout crash: 1 day lost", type: "stress-bad" });
  if (state.pendingOutcome?.notice) results.unshift({ label: state.pendingOutcome.notice, type: "stress-bad" });

  state.lastDialogue = rankedUp
    ? `${rankObj.unlockText}\nPermanent perk active: ${rankObj.perkLabel}.`
    : `Workshop wrapped (${newSessions}/${needed} toward ${rankObj.title}). Walking out into the cool campus air feeling sharper.`;

  activityFunding = [];
  closeOverlay("locationOverlay");
  showActivityScene("college", actionStub, results);
  render();
}

// --- SENTRAL MALL: UPGRADES + RM0-DOWN MYVI GRADUATE LOAN ---
function renderSentralMall() {
  $("actionList").classList.add("skill-grid");
  const medActive = isCoverActive(state, "medical");
  const upgradeCards = UPGRADES.map(u => {
    const owned = hasUpgrade(state, u.id);
    const cantAfford = !owned && state.cash < u.cost;
    const roadNudge =
      !owned && (u.id === "motorbike" || u.id === "myvi")
        ? medActive
          ? `<div class="courage-pill safe">🛡️ Medical Cover Active: BNM rules waive deductibles on road accidents.</div>`
          : `<div class="courage-pill warn">⚠️ Uninsured Road Risk: a wet-tarmac fracture costs RM8,200 out of pocket.</div>`
        : "";
    return `
      <article class="skill-track-card ${owned ? "mastered" : u.isLoanTrap ? "loan-trap-card" : ""}">
        <div class="st-head">
          <div>
            <h4><span>${u.icon}</span> ${esc(u.name)}</h4>
            <p>${esc(u.category)}</p>
          </div>
          <span class="tier-pip ${owned ? "done" : "next"} num">${owned ? "OWNED" : u.isLoanTrap ? "RM0 DOWN" : fmt(u.cost)}</span>
        </div>
        <div class="st-next">
          <span class="st-perk-tag">${esc(u.perk)}</span>
          <small>${esc(u.desc)}</small>
          ${roadNudge}
          ${
            owned
              ? `<div class="mastered-banner">✓ ACTIVE IN YOUR DAILY LIFE</div>`
              : `${cantAfford ? `<div class="locked-reason">Need ${fmt(u.cost)} cash</div>` : ""}
                 <button class="pixel-btn ${u.isLoanTrap ? "danger" : "primary"} small" data-buy-upgrade="${u.id}" ${cantAfford ? "disabled" : ""}>
                   ${u.isLoanTrap ? "SIGN 9-YR LOAN (RM0 DOWN · RM580/MO)" : `BUY ${esc(u.name.toUpperCase())} (${fmt(u.cost)})`}
                 </button>`
          }
        </div>
      </article>`;
  }).join("");

  $("actionList").innerHTML = upgradeCards;
}

function buyUpgrade(upgradeId) {
  const u = UPGRADES.find(x => x.id === upgradeId);
  if (!u || hasUpgrade(state, u.id)) return;
  if (state.cash < u.cost) {
    sound.play("warn");
    return toast("Not enough cash", `You need ${fmt(u.cost)} cash.`, "bad");
  }

  sound.play("rankup");
  if (u.cost > 0) spend(u.cost, `Upgrade: ${u.name}`);
  state.upgrades[u.id] = true;
  adjust({ happiness: u.isLoanTrap ? 12 : 8, stress: -4 });
  advanceTime(1);
  normaliseState(state);

  if (u.id === "myvi") {
    unlockLesson("myvi_trap");
    pushMessage(
      "Pei Shan",
      "Senior Colleague",
      "🐈",
      "Wait... did you seriously sign the RM0-down Myvi Graduate Loan?! Air-cond feels royal, just watch that RM290 hit every 15 days!"
    );
  } else if (u.id === "motorbike") {
    pushMessage(
      "Ibu Leha",
      "Family Anchor",
      "❤️",
      "Got a kapcai? Please ride slowly in KL rain and make sure your medical card is active!"
    );
  } else if (u.id === "studio") {
    pushMessage(
      "Pei Shan",
      "Senior Colleague",
      "🐈",
      "Own studio apartment!! Housewarming nasi lemak when?"
    );
  }

  toast(`✨ ${u.name} Activated!`, u.perk, "good");
  renderSentralMall();
  render();
}

// --- GOODPARTNER TAKAFUL HUB (0 Energy / 0 Time Review + 7-Day Cancel Cooldown!) ---
function renderTakafulHub() {
  const risk = computeRiskProfile(state);
  const emp = getEmployerMedicalInfo(state);
  const surplusIn = SURPLUS_CYCLE_DAYS - (state.totalDays % SURPLUS_CYCLE_DAYS);
  const monthly = getMonthlyContribution(state);
  const rebate = hasWellnessRebate(state);

  $("takafulSummaryStrip").innerHTML = `
    <article class="takaful-stat">
      <span>15-DAY BILL SHARE</span>
      <b class="num">${state.waiverActive ? "RM0" : `${fmt(monthly / 2)} / 15d`}</b>
      <small>${state.waiverActive ? "Waiver of Contribution active!" : rebate ? "15% Wellness Rebate applied" : `${fmt(monthly)}/mo total · 0 Energy to review`}</small>
    </article>
    <article class="takaful-stat">
      <span>EMPLOYER COVER</span>
      <b>${emp.hasGroupCover ? fmt(emp.cap) + " cap" : "None"}</b>
      <small>${emp.hasGroupCover ? "Appendectomy (~RM20.7k) blows past this cap" : "Freelancers carry 100% of hospital bills"}</small>
    </article>
    <article class="takaful-stat risk-stat-${risk.level}">
      <span>YOUR RISK EXPOSURE</span>
      <b class="num">${risk.label} (${risk.score}%)</b>
      <small>${esc(risk.reasons[0])}</small>
    </article>
    <article class="takaful-stat">
      <span>TABARRU' SURPLUS</span>
      <b class="num">In ${surplusIn}d</b>
      <small>Received: ${fmt(state.totals.surplusReceived || 0)} · Claims: ${fmt(state.totals.claims || 0)}</small>
    </article>`;

  const officeActionsEl = $("takafulOfficeActions");
  if (officeActionsEl) {
    const chattedToday = state.actionUsage?.daus_chat?.lastDay === state.totalDays;
    officeActionsEl.innerHTML = `
      <div class="tk-card" style="margin-bottom:14px">
        <div class="tk-card-head">
          <div>
            <h3>🛡️ Firdaus "Daus" Office Services</h3>
            <p>Always useful even after your plans are active. Check your real hospital numbers or catch up with Daus.</p>
          </div>
          <span class="tk-badge active">DAUS R${confidantRank(state, "thiru")}/5</span>
        </div>
        <div class="triage-btns" style="margin-top:8px">
          <button class="pixel-btn small" id="takafulCheckupBtn">🩺 Claim Simulator (0 Energy)</button>
          <button class="pixel-btn small" id="takafulWellnessBtn">🌿 Tabarru' Wellness Check (0 Energy)</button>
          <button class="pixel-btn primary small" id="takafulChatDausBtn" ${chattedToday || Math.round(state.stats.energy) < 4 ? "disabled" : ""}>💬 Chat with Daus (1 hr · -4 Energy)</button>
        </div>
        <div id="takafulSimResult" style="margin-top:10px"></div>
      </div>`;

    $("takafulCheckupBtn").onclick = () => {
      sound.play("click");
      const sampleBill = 20700;
      const sim = calculateMedicalClaim(state, sampleBill, { isEmergency: false, daysInWard: 4 });
      const outEl = $("takafulSimResult");
      if (outEl) {
        outEl.innerHTML = `
          <div class="event-warning">
            <b>POLICY CHECK-UP: SAMPLE RM20,700 PRIVATE HOSPITAL BILL (4 DAYS)</b>
            Employer Card pays <b>${fmt(sim.employerPaid || 0)}</b> · Personal Medical Takaful pays <b>${fmt(sim.takafulPaid || 0)}</b>${sim.dausWaiverSaved ? ` · Daus R2 Waiver saves <b>${fmt(sim.dausWaiverSaved)}</b>` : ""} · You pay <b>${fmt(sim.outOfPocket)}</b>${sim.hospitalAllowance ? ` (plus ${fmt(sim.hospitalAllowance)} ward cash allowance!)` : ""}.
            ${sim.outOfPocket > 3000 ? " That would dent your savings hard. Personal Medical Takaful closes that gap." : " Solid shield. Your savings stay safe if a real hospital bill hits."}
          </div>`;
      }
    };

    $("takafulWellnessBtn").onclick = () => {
      sound.play("click");
      const outEl = $("takafulSimResult");
      if (outEl) {
        const activeCount = Object.keys(TAKAFUL_PLANS).filter(id => isCoverActive(state, id)).length;
        const rebateMsg = rebate
          ? "15% Wellness Rebate is active from Personal Finance Rank 3."
          : "Reach Personal Finance Rank 3 at Asia Perfect College for a permanent 15% Takaful rebate.";
        const dausR2Msg =
          confidantRank(state, "thiru") >= 2
            ? `Daus R2 perk active: ${DAUS_RANK2_PERK.title} (${state.dausFirstClaimWaiverUsed ? "first-claim waiver used" : `RM${DAUS_RANK2_PERK.deductibleWaiver} deductible waiver ready`}).`
            : "Reach Daus Rank 2 to unlock his First-Claim Deductible Waiver and faster 4-day waiting period.";
        outEl.innerHTML = `
          <div class="event-warning">
            <b>TABARRU' WELLNESS CHECK</b>
            ${activeCount} active plan${activeCount === 1 ? "" : "s"} · Next Tabarru' Surplus sharing in <b>${surplusIn} day${surplusIn === 1 ? "" : "s"}</b> (every ${SURPLUS_CYCLE_DAYS} days). ${rebateMsg} ${dausR2Msg}
          </div>`;
      }
    };

    $("takafulChatDausBtn").onclick = () => {
      if (state.actionUsage?.daus_chat?.lastDay === state.totalDays) return;
      if (Math.round(state.stats.energy) < 4) return toast("Not enough Energy", "Rest or grab kopi first.", "bad");
      sound.play("click");
      state.stats.energy -= 4;
      state.actionUsage.daus_chat = { lastDay: state.totalDays, count: 1 };
      adjust({ bonds: 4, stress: -2, happiness: 2 });
      gainConfidantXP("thiru", 10);
      advanceTime(1);
      normaliseState(state);
      const line =
        typeof pickConfidantLine === "function"
          ? pickConfidantLine(state, "thiru", { period: period(state), context: "office" })
          : "Daus pours two cups of teh o suam and walks through a real hospital bill case with zero hard-selling.";
      const outEl = $("takafulSimResult");
      if (outEl) {
        outEl.innerHTML = `<div class="event-warning"><b>💬 FIRDAUS "DAUS"</b>${esc(line)}</div>`;
      }
      toast("💬 Chatted with Daus", "+10 Daus XP · +4 Bonds · -2 Stress", "good");
      renderTakafulHub();
      const restoredOut = $("takafulSimResult");
      if (restoredOut) {
        restoredOut.innerHTML = `<div class="event-warning"><b>💬 FIRDAUS "DAUS"</b>${esc(line)}</div>`;
      }
      render();
      if (pendingPerkPopups.length) {
        closeOverlay("takafulOverlay");
        showNextPerkPopup();
      }
    };
  }

  $("takafulPlanList").innerHTML = Object.values(TAKAFUL_PLANS)
    .map(plan => {
      const status = state.cover[plan.id] || "off";
      const blocked = state.preExisting && status === "off" && plan.preExistingBlocked;
      const cdLeft = coverCooldownDaysLeft(state, plan.id);
      const daysLeft = isCoverPending(state, plan.id) ? Math.max(0, state.coverActivate[plan.id] - state.totalDays) : 0;
      const activeTierId = state.coverTier[plan.id] || Object.keys(plan.tiers)[0];
      const tiers = Object.values(plan.tiers);

      const badge = blocked
        ? `<span class="tk-badge blocked">UNAVAILABLE (PRE-EXISTING)</span>`
        : status === "active"
        ? `<span class="tk-badge active">● ACTIVE${state.waiverActive ? " · WAIVED" : ""}</span>`
        : status === "pending"
        ? `<span class="tk-badge pending">⏳ WAITING · ${daysLeft}D LEFT</span>`
        : cdLeft > 0
        ? `<span class="tk-badge blocked">COOLING OFF · ${cdLeft}D</span>`
        : `<span class="tk-badge off">NOT COVERED</span>`;

      const tierCards = tiers
        .map(t => {
          const effPrice = tierPremiumForState(state, t);
          const isSelected = activeTierId === t.id;
          const isThisActive = status === "active" && isSelected;
          const isThisPending = status === "pending" && isSelected;
          let btnText = `APPLY ${t.name.toUpperCase()} (${fmt(effPrice)}/mo)`;
          let btnCls = "pixel-btn primary small";
          let actionType = "activate";
          let disabled = blocked || (status === "off" && cdLeft > 0);

          if (blocked) {
            btnText = "UNAVAILABLE AFTER MAJOR DIAGNOSIS";
            btnCls = "pixel-btn small";
          } else if (status === "off" && cdLeft > 0) {
            btnText = `RE-APPLY LOCKED FOR ${cdLeft}D (COOLING-OFF)`;
            btnCls = "pixel-btn small";
          } else if (isThisActive) {
            btnText = "CANCEL PLAN (7D RE-APPLY LOCK)";
            btnCls = "pixel-btn danger small";
            actionType = "cancel";
          } else if (isThisPending) {
            btnText = "CANCEL PENDING (7D RE-APPLY LOCK)";
            btnCls = "pixel-btn danger small";
            actionType = "cancel";
          } else if (status === "active" && !isSelected) {
            btnText = `SWITCH TO ${t.name.toUpperCase()} (${fmt(effPrice)}/mo)`;
            btnCls = "pixel-btn primary small";
            actionType = "switch";
          }

          return `
            <div class="tk-tier ${isThisActive ? "is-active" : isThisPending ? "is-pending" : ""}">
              <div class="tk-tier-head">
                <div>
                  <strong>${esc(t.name)}</strong>
                  <span class="tk-tag">${esc(t.tag)}</span>
                </div>
                <b class="tk-price num">${fmt(effPrice)}<span>/mo</span></b>
              </div>
              <p>${esc(t.desc)}</p>
              <button class="${btnCls}" data-takaful-plan="${plan.id}" data-takaful-tier="${t.id}" data-takaful-action="${actionType}" ${disabled ? "disabled" : ""}>${esc(btnText)}</button>
            </div>`;
        })
        .join("");

      return `
        <section class="tk-card">
          <div class="tk-card-head">
            <div>
              <h3><i class="ui-icon" aria-hidden="true">${plan.icon}</i> ${esc(plan.title)}</h3>
              <p>${esc(plan.summary)}</p>
            </div>
            ${badge}
          </div>
          <div class="tk-tiers ${tiers.length > 1 ? "two-col" : ""}">${tierCards}</div>
        </section>`;
    })
    .join("");
}

function handleTakafulAction(planId, tierId, action) {
  const plan = TAKAFUL_PLANS[planId];
  if (!plan) return;
  const tier = plan.tiers[tierId];
  if (!tier) return;
  if (state.preExisting && state.cover[planId] === "off" && plan.preExistingBlocked) {
    sound.play("warn");
    return toast("Application declined", "Unavailable after a major diagnosis.", "bad");
  }
  if (action === "activate" && coverCooldownDaysLeft(state, planId) > 0) {
    sound.play("warn");
    return toast("Cooling-off period", `You can re-apply in ${coverCooldownDaysLeft(state, planId)} days.`, "bad");
  }

  const effPrice = tierPremiumForState(state, tier);
  if (action === "cancel") {
    state.cover[planId] = "off";
    state.coverActivate[planId] = null;
    state.coverCooldown[planId] = state.totalDays + 7; // 7-day anti-abuse cooling-off lock!
    sound.play("warn");
    toast(`${plan.title} cancelled`, "Cooling-off lock active: 7 days before you can re-apply.", "bad");
  } else if (action === "switch") {
    state.coverTier[planId] = tierId;
    sound.play("shield");
    toast(`Switched to ${tier.name}`, `Updated to ${fmt(effPrice)}/mo (0 Energy used).`, "good");
  } else {
    // 0 Energy, 0 Time spent to submit cleanly!
    const waitDays = waitingDaysForState(state, planId);
    state.coverTier[planId] = tierId;
    state.cover[planId] = "pending";
    state.coverActivate[planId] = state.totalDays + waitDays;
    recordPlanBoughtDay(state, planId);
    gainConfidantXP("thiru", 10);
    sound.play("shield");
    toast(
      `${plan.title} Submitted`,
      `Daus filed your ${tier.name} form (0 Energy used). Activates in ${waitDays} days.`,
      "good"
    );
  }
  renderTakafulHub();
  render();
}

// --- STREAMLINED CAFFEINE & ORGANIC RISK/REWARD ACTIONS ---
function caffeineActions() {
  return [
    {
      id: "coffee",
      icon: "☕",
      title: "Kopi Kaw",
      desc: "1 stimulant dose. Quick focus boost.",
      hours: 0,
      energy: 0,
      cost: 6,
      consumable: true,
      run: coffee
    },
    {
      id: "drink",
      icon: "🥤",
      title: "Energy Can",
      desc: "2 stimulant doses. Big kick, slight Stress cost.",
      hours: 0,
      energy: 0,
      cost: 9,
      consumable: true,
      run: () => {
        const gain = Math.max(12, 26 - state.caffeineToday * 4);
        takeCaffeine(2);
        adjust({ energy: gain, health: -2, stress: 5 });
      }
    }
  ].map(a => {
    const doses = a.id === "drink" ? 2 : 1;
    const warn = state.caffeineToday + doses > 2 ? " Queues -20 Energy sleep crash." : " Safe up to 2 doses.";
    return { ...a, desc: `${a.desc} (${state.caffeineToday}/4 today.)${warn}` };
  });
}

function takeCaffeine(doses) {
  state.caffeineToday += doses;
  if (state.caffeineToday > 2) state.pendingCaffeinePenalty = 20;
}

function actionData(location) {
  const c = character();
  const salaried = isSalaried();
  const wknd = isWeekend(state);
  const w = getWeather(state);
  const mods = stateMods(state);
  const extraBonds = skillRank(state, "communication") >= 2 ? 3 : 0;
  const sideEnergy = hasUpgrade(state, "desk") ? 14 : 18;
  const sideStress = hasUpgrade(state, "desk") ? 2 : 4;
  const shiftEnergy = hasUpgrade(state, "myvi") ? 14 : hasUpgrade(state, "motorbike") ? 15 : 18;
  const shiftStress = Math.max(1, 4 - (skillRank(state, "data") >= 2 ? 2 : 0) + mods.shiftStress);
  const otStress = Math.max(3, 8 - (skillRank(state, "data") >= 2 ? 2 : 0));
  const bigClientPct = Math.round(freelanceBigClientChance() * 100);
  const ghostPct = Math.round(state.stats.stress >= 70 ? (confidantRank(state, "tessa") >= 4 ? 20 : 24) : 16);
  const noticePct = Math.round(mods.promo > 0 ? 30 : 20);
  const otCrashPct = state.stats.health < 55 || state.stats.stress >= 60 ? 25 : 0;
  const riginDiscount = confidantRank(state, "rigin") >= 1 ? 0.75 : 1;
  const riginTab = confidantRank(state, "rigin") >= 2;
  const lepakLeadPct = confidantRank(state, "rigin") >= 3 ? 45 : 25;
  const dateCost = Math.round(60 * (confidantRank(state, "tessa") >= 2 ? 0.75 : 1));
  const monsoonHappyBonus = w.id === "monsoon" ? (confidantRank(state, "tessa") >= 1 ? 5 : 0) : 0;
  const xpNeed = promotionXPRequirement();
  const rankNeed = promotionSkillRankRequirement();

  const common = {
    home: [
      {
        id: "sleep",
        icon: "🛏️",
        title: "Sleep Until 7 AM",
        desc: `Restores Energy overnight${hasUpgrade(state, "mattress") ? " (+10 Orthopedic Mattress!)" : ""}. Rolls tomorrow's KL weather.`,
        hours: 0,
        energy: 0,
        run: sleep
      },
      {
        id: "side",
        icon: "💻",
        title: state.inspiredCharges > 0 ? "✨ Freelance Gig (INSPIRED!)" : "Freelance Gig",
        desc: `${bigClientPct}% Big Client (${fmt(225 * sideHustleMultiplier())} to ${fmt(320 * sideHustleMultiplier())}) · ${ghostPct}% Messy/Ghost.${isFullTimeFreelancer(state) ? " Full-time indie: take as many gigs as your Energy allows." : ""}${isCoverActive(state, "income") ? " 🛡️ Income Shield boosts confidence (+6% odds)." : ""}`,
        hours: 4,
        energy: sideEnergy,
        run: () => {
          const inspired = state.inspiredCharges > 0;
          const bigChance = freelanceBigClientChance();
          const messyThreshold = 1 - ghostPct / 100;
          if (inspired) state.inspiredCharges--;
          const roll = Math.random();
          const mult = sideHustleMultiplier() * mode().reward * (DEBUG_CONSTANTS.freelancePayMult || 1);
          const crashChance = laptopCrashOdds(state);
          const crashed = crashChance > 0 && Math.random() < crashChance;

          if (crashed) {
            const repair = hasUpgrade(state, "laptop") ? 90 : 180;
            spend(repair, "Laptop breakdown repair");
            adjust({ stress: sideStress + 6, happiness: -4 });
            state.lastActivityStamp = "LAPTOP CRASH!";
            state.lastDialogue = `Your laptop froze mid-export and ate the whole afternoon. Emergency repair cost ${fmt(repair)}.${hasUpgrade(state, "laptop") ? "" : " A Pro Workstation from Sentral Mall halves breakdown risk."}`;
            return;
          }

          if (roll < bigChance) {
            const earn = Math.round(random(225, 320) * mult);
            gainCash(earn, "Big freelance client");
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + earn;
            adjust({ skill: 3, stress: sideStress, happiness: 5 + (skillRank(state, "creative") >= 2 ? 4 : 0) + (confidantRank(state, "tessa") >= 3 ? 4 : 0) }, 2);
            state.lastActivityStamp = "BIG CLIENT!";
            state.lastDialogue = inspired
              ? `That Mamak lead paid off huge! The client loved your pitch and wired ${fmt(earn)} instantly.`
              : `Nailed a high-tier freelance brief and pocketed ${fmt(earn)} straight into cash!`;
          } else if (roll < messyThreshold) {
            const earn = Math.round(random(110, 165) * mult);
            gainCash(earn, "Freelance gig");
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + earn;
            adjust({ skill: 2, stress: sideStress, happiness: skillRank(state, "creative") >= 2 ? 4 : 0 });
            state.lastDialogue = `Steady freelance turnaround done. ${fmt(earn)} transferred to your account.`;
          } else {
            const earn = Math.round(random(55, 85) * mult);
            gainCash(earn, "Messy freelance gig");
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + earn;
            adjust({ skill: 1, stress: sideStress + 5, happiness: -3 });
            state.lastDialogue = `Client dragged revisions and ghosted half the invoice. You salvaged ${fmt(earn)} and closed the laptop fast.`;
          }
        }
      },
      ...HIGH_TICKET_GIGS.map(gig => ({
        id: gig.id,
        icon: gig.icon,
        title: gig.title,
        desc: gig.desc,
        hours: gig.hours,
        energy: gig.energy,
        lock: () =>
          maxSkillRank(state) < gig.minSkillRank
            ? `Needs College Skill Rank ${gig.minSkillRank}+`
            : null,
        run: () => {
          const mult = mode().reward * (DEBUG_CONSTANTS.freelancePayMult || 1);
          const odds = clamp(
            gig.baseOdds +
              totalSkillRanks(state) * 0.04 +
              (hasUpgrade(state, "laptop") ? 0.14 : 0) +
              (state.inspiredCharges > 0 ? 0.18 : 0),
            0.15,
            0.9
          );
          if (state.inspiredCharges > 0) state.inspiredCharges--;
          if (Math.random() < odds) {
            const earn = Math.round(random(gig.minPay, gig.maxPay) * mult);
            gainCash(earn, gig.title);
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + earn;
            adjust({ skill: 4, stress: gig.stress, happiness: 8 }, 5);
            state.lastActivityStamp = "BIG WIN!";
            state.lastDialogue = `They signed the proposal on the spot! ${fmt(earn)} landed straight in your account.`;
          } else {
            const killFee = Math.round(gig.minPay * 0.15);
            gainCash(killFee, `${gig.title} kill fee`);
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + killFee;
            adjust({ skill: 2, stress: gig.stress + 3, happiness: -2 }, 2);
            state.lastDialogue = `The client went with a cheaper agency, though you collected a ${fmt(killFee)} pitch fee and sharper portfolio work.`;
          }
        }
      })),
      {
        id: "relax",
        icon: "🧘",
        title: "Unwind in Your Room",
        desc: `Energy +${Math.round(18 * repetitionScale("relax"))}, Stress -${Math.round(8 * repetitionScale("relax"))}, Happy +${Math.round(((w.id === "monsoon" ? 8 : 4) + monsoonHappyBonus) * repetitionScale("relax"))}${w.id === "monsoon" ? " (Cozy rain bonus!)" : ""}.`,
        hours: 2,
        energy: -18 * repetitionScale("relax"),
        run: () => adjust({ energy: 18, stress: -8, happiness: (w.id === "monsoon" ? 8 : 4) + monsoonHappyBonus }, 0, "", repetitionScale("relax"))
      },
      {
        id: "call",
        icon: "📞",
        title: "Call Ibu Leha",
        desc: `6 PM to 1 AM. Bonds +${4 + extraBonds}, Stress -${confidantRank(state, "ibuleha") >= 1 ? 5 : 3} (+10 Ibu Leha XP).`,
        hours: 1,
        energy: 3,
        lock: () => (hour(state) >= 18 || hour(state) < 1 ? null : "Available 6 PM to 1 AM"),
        run: () => {
          adjust({ bonds: 4 + extraBonds, stress: confidantRank(state, "ibuleha") >= 1 ? -5 : -3 });
          gainConfidantXP("ibuleha", 10);
          state.lastDialogue =
            typeof pickConfidantLine === "function"
              ? pickConfidantLine(state, "ibuleha", { period: period(state), context: "call" })
              : socialDialogue("call");
        }
      },
      {
        id: "movie",
        icon: "🎮",
        title: "Game or Show Night",
        desc: "7 PM to midnight. Energy +6, Happy +6, Stress -4.",
        hours: 2,
        energy: -6,
        lock: () => (hour(state) >= 19 ? null : "Available from 7 PM"),
        run: () => {
          adjust({ energy: 6, happiness: 6, stress: -4 });
          state.lastDialogue = socialDialogue("movie");
        }
      },
      ...caffeineActions()
    ],
    office: [
      {
        id: "shift",
        icon: "🧑‍💼",
        title: salaried ? "Clock In for Weekday Shift" : "Client Project (Instant Pay)",
        desc: salaried
          ? `Keeps your ${fmt(state.monthlySalary / 2)} Payday safe + 5 XP (${noticePct}% chance boss notices for +4 XP). Mon to Fri, 7 AM to 10 AM.`
          : `Any day (7 AM to 2 PM). Steady client payout (~${fmt(state.projectPay * mode().reward)}) + 5 Career XP.`,
        hours: 8,
        energy: shiftEnergy,
        lock: () => {
          if (salaried) {
            const check = canDoWeekdayShift(state);
            if (!check.ok) return check.reason;
            return null;
          }
          if (hour(state) < 7 || hour(state) > 14) return "Start client projects 7 AM to 2 PM";
          return null;
        },
        run: () => {
          const fri = weekdayName(state) === "Fri";
          if (salaried) {
            markShiftCompleted(state, false);
            state.shiftsThisCycle = (state.shiftsThisCycle || 0) + 1;
            const noticed = Math.random() < noticePct / 100;
            adjust({ stress: shiftStress, skill: 1, happiness: (fri ? 3 : 0) + (noticed ? 3 : 0) }, noticed ? 9 : 5, "work");
            gainConfidantXP("peishan", 4);
            if (noticed) state.lastActivityStamp = "NOTICED!";
            state.lastDialogue = noticed
              ? "The director stopped by your desk and praised your work in front of the team. +4 bonus Career XP!"
              : fri
              ? "Friday 5:59 PM laptop shut! Week wrapped, salary safely on track for Payday."
              : typeof pickConfidantLine === "function"
              ? pickConfidantLine(state, "peishan", { period: period(state), context: "shift" })
              : "Steady shift logged toward Payday. One step closer to your next review.";
          } else {
            const mult = hasUpgrade(state, "laptop") ? 1.25 : 1;
            const earned = Math.round(state.projectPay * mult * random(0.88, 1.15) * mode().reward);
            gainCash(earned, "Client project fee");
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + earned;
            adjust({ stress: shiftStress, skill: 1 }, 5, "work");
            state.lastDialogue = `Client approved the final cut and transferred ${fmt(earned)}.`;
          }
        }
      },
      {
        id: "overtime",
        icon: "🌙",
        title: salaried ? "Evening Overtime (+RM140 to Payday)" : "Rush Night Edit",
        desc: salaried
          ? `Weekdays right after your shift (from 6 PM). +RM140 OT onto Payday + 6 XP.${otCrashPct ? ` ⚠️ ${otCrashPct}% health strain risk while tired.` : ""}`
          : `From 6 PM. Instant ${fmt(165 * mode().reward)} payout + 6 XP.${otCrashPct ? ` ⚠️ ${otCrashPct}% health strain risk.` : ""}`,
        hours: 5,
        energy: 22,
        lock: () => {
          if (salaried) {
            const check = canDoOvertime(state);
            return check.ok ? null : check.reason;
          }
          return hour(state) < 18 ? "Starts from 6 PM" : null;
        },
        run: () => {
          const strained = otCrashPct > 0 && Math.random() < otCrashPct / 100;
          if (salaried) {
            const ot = Math.round(140 * mode().reward);
            state.accruedOT += ot;
            adjust({ stress: otStress + (strained ? 4 : 0), health: strained ? -6 : 0, skill: 1 }, 6, "work");
            state.lastDialogue = strained
              ? `Pushed past midnight for ${fmt(ot)} OT, though your shoulders and throat feel wrecked.`
              : `Empty office floor, buzzing air-cond, and ${fmt(ot)} OT locked onto your next Payday.`;
          } else {
            const pay = Math.round(165 * (hasUpgrade(state, "laptop") ? 1.2 : 1) * mode().reward);
            gainCash(pay, "Rush night edit");
            state.cycleFreelanceEarned = (state.cycleFreelanceEarned || 0) + pay;
            adjust({ stress: otStress + (strained ? 4 : 0), health: strained ? -6 : 0, skill: 1 }, 6, "work");
            state.lastDialogue = strained
              ? `Exported right before midnight for ${fmt(pay)}, though your eyes burn from screen fatigue.`
              : `Exported right before midnight for ${fmt(pay)}.`;
          }
        }
      },
      ...(canPromoteFurther(state)
        ? [
            {
              id: "promote",
              icon: "📈",
              title: `Pitch for ${nextJobTitle()}`,
              desc: `${salaried ? "+RM500/mo" : "+RM65/project"} (${Math.round(promotionChance() * 100)}% odds). Needs ${xpNeed} XP & Skill Rank ${rankNeed}+.`,
              hours: 3,
              energy: 12,
              lock: () =>
                wknd && salaried
                  ? "Reviews happen Mon to Fri"
                  : Math.round(state.careerXP) < xpNeed
                  ? `Need ${xpNeed} Career XP (now ${Math.round(state.careerXP)})`
                  : maxSkillRank(state) < rankNeed
                  ? `Need College Skill Rank ${rankNeed}+`
                  : hour(state) < 9 || hour(state) >= 18
                  ? "Available 9 AM to 6 PM"
                  : null,
              run: attemptPromotion
            }
          ]
        : []),
      {
        id: "search",
        icon: "🔎",
        title: salaried ? "Interview Elsewhere" : "Pitch Retainer Clients",
        desc: `${salaried ? "+RM250/mo counter-offer" : "+RM35/project"} (${Math.round(jobSearchChance() * 100)}% odds). 14d cooldown.`,
        hours: 4,
        energy: 14,
        lock: () =>
          Math.round(state.stats.skill) < 22
            ? "Requires Skill 22"
            : state.totalDays - state.lastJobSearchDay < 14
            ? `Reopens in ${14 - (state.totalDays - state.lastJobSearchDay)} days`
            : null,
        run: jobSearch
      },
      ...(salaried
        ? [
            {
              id: "go_freelance",
              icon: "🚀",
              title: "Quit Day Job & Go Full Freelance",
              desc:
                isCoverActive(state, "medical") && isCoverActive(state, "income")
                  ? "🛡️ PROTECTED LEAP: Your Medical & Income Shield stay with you! Switch to RM250/project independent work anytime."
                  : "⚠️ RISKY LEAP (No Personal Cover): Quitting drops your company medical card to RM0! Independent projects pay RM250+ anytime.",
              hours: 2,
              energy: 10,
              run: () => {
                state.wentFreelance = true;
                state.projectPay = Math.max(state.projectPay || 0, 250);
                state.monthlySalary = 0;
                state.job = `Independent ${state.job}`;
                const covered = isCoverActive(state, "medical") && isCoverActive(state, "income");
                if (covered) unlockLesson("income_courage");
                adjust({ happiness: 14, stress: covered ? -10 : 6 });
                state.lastActivityStamp = covered ? "SAFE LEAP!" : "BOLD LEAP!";
                pushMessage(
                  "Pei Shan",
                  "Senior Colleague",
                  "🐈",
                  covered
                    ? "You actually handed in your letter?! Smart move setting up your own Takaful with Daus first. Rootin' for you!"
                    : "Wait, you quit without personal medical cover?! Brave, bro. Please go see Daus before anything happens.",
                  "chat"
                );
                state.lastDialogue = covered
                  ? "You handed in your badge with a calm chest. Your personal Takaful stays active, and your calendar is finally yours."
                  : "You handed in your badge and walked out into KL sunlight. Total freedom, zero company safety net.";
              }
            }
          ]
        : []),
      ...(salaried && canUseShiftCover(state)
        ? [
            {
              id: "shift_cover",
              icon: "🐈",
              title: "Pei Shan's Shift Cover (0 Energy!)",
              desc: "Once per 15-day cycle (Pei Shan R2): she covers your desk handover so payday stays safe while you recover.",
              hours: 2,
              energy: 0,
              lock: () => (wknd ? "Weekday shifts only" : null),
              run: () => {
                markShiftCoverUsed(state);
                markShiftCompleted(state, true);
                state.shiftsThisCycle = (state.shiftsThisCycle || 0) + 1;
                adjust({ stress: -8, happiness: 5 }, 4, "work");
                gainConfidantXP("peishan", 6);
                state.lastActivityStamp = "COVERED!";
                state.lastDialogue = "Pei Shan handled the afternoon handover without breaking a sweat. You actually get to breathe today.";
              }
            }
          ]
        : [])
    ],
    gym: [
      {
        id: "walk",
        icon: "🚶",
        title: "Indoor Treadmill & Stretch",
        desc: `Health +4, Stress -3. Great Risk Meter control${w.id === "haze" ? " (Beats the haze outside!)" : ""}.`,
        hours: 1,
        energy: 6,
        run: () => adjust({ health: 4, stress: -3, happiness: w.id === "haze" ? 3 : 1 })
      },
      {
        id: "workout",
        icon: "🏋️",
        title: "Heavy Strength Session",
        desc: "Trade 20 Energy now for +1 Max Energy (up to 120), Health +7, Stress -4.",
        hours: 2,
        energy: 20,
        run: () => {
          state.maxEnergy = clamp(state.maxEnergy + 1, 100, 120);
          adjust({ health: 7, stress: -4, happiness: 2 });
        }
      },
      {
        id: "recovery",
        icon: "🧖",
        title: "Sauna & Mobility Reset",
        desc: "Energy +20, Stress -7, Health +3.",
        hours: 1,
        energy: -20,
        cost: 55,
        run: () => adjust({ energy: 20, stress: -7, health: 3 })
      }
    ],
    mamak: [
      {
        id: "mamak_leads",
        icon: "💡",
        title: "Chat with Abang Rigin's Night Regulars",
        desc: `Every 2 days. Sparks ${confidantRank(state, "rigin") >= 4 ? "2 Inspired charges" : "Inspired"} (+30% Big Client odds!) + Bonds +3 (+8 Abang Rigin XP).`,
        hours: 1,
        energy: 4,
        cost: Math.max(4, Math.round(6 * riginDiscount)),
        allowTab: riginTab,
        run: () => {
          const add = confidantRank(state, "rigin") >= 4 ? 2 : 1;
          state.inspiredCharges = Math.min(3, (state.inspiredCharges || 0) + add);
          adjust({ bonds: 3, happiness: 3, stress: -2 });
          gainConfidantXP("rigin", 8);
          state.lastActivityStamp = "INSPIRED!";
          state.lastDialogue = pick([
            "Over frothy teh tarik, Abang Rigin introduces you to an agency producer hunting for weekend help. Your next Freelance gig has +30% Big Client odds!",
            "A midnight conversation at table four sparks a killer pitch idea. Inspired buff active for your next Freelance gig!",
            "You trade contacts with a startup founder grabbing maggi goreng. Hot Lead ready for your next Freelance desk session!"
          ]);
        }
      },
      {
        id: "mamak_supper",
        icon: "🫓",
        title: mamakMealTitle(),
        desc: `KL comfort food${riginTab ? " (Notebook Tab OK at RM0!)" : ""}. Energy +18, Stress -5, Happy +${(w.id === "monsoon" ? 8 : 5) + monsoonHappyBonus} (+8 Abang Rigin XP).`,
        hours: 1,
        energy: -18,
        cost: Math.max(6, Math.round(12 * riginDiscount)),
        allowTab: riginTab,
        run: () => {
          adjust({ energy: 18, happiness: (w.id === "monsoon" ? 8 : 5) + monsoonHappyBonus, stress: -5 });
          gainConfidantXP("rigin", 8);
          state.lastDialogue =
            w.id === "monsoon"
              ? "Rain pouring off Abang Rigin's awning while you tear into hot crispy roti banjir and teh tarik. Pure KL magic."
              : "Hot plate from Abang Rigin's counter, iced drink sweating in the humidity. Instant energy back.";
        }
      },
      {
        id: "mamak_hangout",
        icon: "🍜",
        title: "Lepak Session with Pei Shan",
        desc: `Once/day. Bonds +${10 + extraBonds}, Happy +7, Stress -5 · ${lepakLeadPct}% chance of a surprise lead (+10 Pei Shan XP).`,
        hours: 2,
        energy: 6,
        cost: Math.max(12, Math.round(24 * riginDiscount)),
        allowTab: riginTab,
        run: () => {
          const spark = Math.random() < lepakLeadPct / 100;
          adjust({ bonds: 10 + extraBonds, happiness: 7, stress: -5 }, spark ? 2 : 0);
          gainConfidantXP("peishan", 10);
          gainConfidantXP("rigin", 5);
          if (spark) {
            state.inspiredCharges = Math.min(3, (state.inspiredCharges || 0) + 1);
            state.lastActivityStamp = "SURPRISE LEAD!";
            state.lastDialogue = "Mid-supper, Pei Shan remembers a friend needing quick help this week. Inspired buff (+30% freelance odds) added!";
          } else {
            state.lastDialogue =
              typeof pickConfidantLine === "function"
                ? pickConfidantLine(state, "rigin", { period: period(state), context: "lepak" })
                : socialDialogue("mamak_hangout");
          }
        }
      },
      {
        id: "network",
        icon: "🤝",
        title: "Kopi with Shalini (Recruiter)",
        desc: `Every ${recruiterCooldownDays()} days. Bonds +${4 + extraBonds}, Skill +1, Career XP +4.`,
        hours: 2,
        energy: 10,
        cost: Math.max(12, Math.round(22 * riginDiscount)),
        run: () => {
          adjust({ bonds: 4 + extraBonds, skill: 1, stress: 1 }, 4);
          state.lastDialogue =
            typeof pickConfidantLine === "function"
              ? pickConfidantLine(state, "shalini", { period: period(state), context: "network" })
              : socialDialogue("network");
        }
      },
      {
        id: "date",
        icon: "🏺",
        title: dateTitle(),
        desc: `${state.relationship} · Needs Bonds 35 · ${dateCooldownDays(state) === 0 ? "No cooldown (R5!)" : `${dateCooldownDays(state)}d cooldown`}. Bonds +${12 + extraBonds}, Happy +9, Stress -${confidantRank(state, "tessa") >= 2 ? 5 : 2} (+12 Tessa XP).`,
        hours: 3,
        energy: 12,
        cost: dateCost,
        lock: () => (Math.round(state.stats.bonds) < 35 ? "Requires Bonds 35" : null),
        run: () => {
          if (state.relationshipStartedDay === null) state.relationshipStartedDay = state.totalDays;
          state.dateCount++;
          state.relationship = relationshipStage(state);
          if (state.relationship === "Dating") state.partnerEstablished = true;
          state.lastDialogue =
            typeof pickConfidantLine === "function"
              ? pickConfidantLine(state, "tessa", { period: period(state), context: "date" })
              : socialDialogue("date");
          adjust({ bonds: 12 + extraBonds, happiness: 9, stress: confidantRank(state, "tessa") >= 2 ? -5 : -2 });
          gainConfidantXP("tessa", 12);
        }
      },
      {
        id: "coffee",
        icon: "🧋",
        title: "Teh Tarik Kaw",
        desc: "1 stimulant dose. Quick warm boost.",
        hours: 0,
        energy: 0,
        cost: Math.max(3, Math.round(5 * riginDiscount)),
        allowTab: riginTab,
        consumable: true,
        run: coffee
      }
    ]
  };

  return common[location] || [];
}

function actionRestriction(a) {
  const repeat = repetitionRestriction(a);
  if (repeat) return repeat;
  const own = a.lock?.();
  if (own) return own;
  const dose = a.id === "drink" ? 2 : a.id === "coffee" ? 1 : 0;
  if (dose && state.caffeineToday + dose > 4) {
    return state.caffeineToday >= 4 ? "Caffeine limit reached. Sleep resets it" : `Needs ${dose} doses; only ${4 - state.caffeineToday} left`;
  }
  if (Math.round(state.stats.stress) >= 80 && ["overtime", "side"].includes(a.id)) return "Burned out: rest before overtime or freelance";
  if (Math.round(state.stats.health) <= 25 && ["overtime", "workout"].includes(a.id)) return "Health too low for gym or overtime";
  if (Math.round(state.stats.energy) <= 20 && a.hours >= 4 && !a.recovery) return "Exhausted: rest before a 4+ hour activity";
  return null;
}

function renderActions(location) {
  const open = isOpen(location);
  const actions = actionData(location);
  const asks = activeIntents(state);
  $("actionList").classList.remove("skill-grid");
  $("actionList").innerHTML = actions
    .map(a => {
      const matchedAsk = asks.find(it => it.action === a.id);
      const reason =
        !open && location !== "home"
          ? hotspotHours(location)
          : actionRestriction(a) ||
            (a.energy > 0 && Math.round(state.stats.energy) < Math.round(a.energy)
              ? `Takes ${Math.round(a.energy)} Energy (have ${Math.round(state.stats.energy)})`
              : a.cost && state.cash < a.cost && !a.allowTab
              ? `Need ${fmt(a.cost)} cash`
              : null);
      const sleepHours = hour(state) < 7 ? 7 - hour(state) : 31 - hour(state);
      return `<button class="activity ${matchedAsk ? "activity-has-intent" : ""}" data-activity="${a.id}" data-place="${location}" ${reason ? "disabled" : ""}>
        <span class="activity-icon">${a.icon}</span>
        <span>
          ${matchedAsk ? `<span class="activity-ask-badge">📌 ACTIVE ASK · ${esc(matchedAsk.from)}: ${esc(matchedAsk.short)}</span>` : ""}
          <b>${esc(a.title)}</b><small>${esc(a.desc)}</small>${reason ? `<small class="locked-reason">${esc(reason)}</small>` : ""}
        </span>
        <span class="activity-costs">
          ${a.id === "sleep" || a.hours ? `<span>🕒 ${formatDuration(a.id === "sleep" ? sleepHours : a.hours)}</span>` : "<span>INSTANT</span>"}
          ${a.energy ? `<span class="energy">⚡ ${a.energy > 0 ? "-" : "+"}${Math.abs(Math.round(a.energy))}</span>` : ""}
          ${a.cost ? `<span class="money num">💵 ${fmt(a.cost)}</span>` : ""}
        </span>
      </button>`;
    })
    .join("");
}

function playSleepTransition(onDone) {
  const curtain = $("sleepCurtain");
  if (!curtain) return onDone();
  sound.play("sleep");
  curtain.classList.remove("sunrise");
  curtain.classList.add("active");
  $("sleepCurtainDay").textContent = `${weekdayName(state)} · Day ${state.day}`;
  $("sleepCurtainLabel").textContent = "Drifting off as KL quiets down...";
  setTimeout(() => {
    curtain.classList.add("sunrise");
    $("sleepCurtainLabel").textContent = "Morning light · 7:00 AM";
  }, 560);
  setTimeout(() => {
    curtain.classList.remove("active", "sunrise");
    onDone();
  }, 1180);
}

function doActivity(location, id) {
  const a = actionData(location).find(x => x.id === id);
  if (!a) return;
  if (!isOpen(location)) return toast(`${LOCATION_INFO[location].title} is closed`, hotspotHours(location), "bad");
  const reason = actionRestriction(a);
  if (reason) return toast("Unavailable", reason, "bad");
  if (a.energy > 0 && Math.round(state.stats.energy) < Math.round(a.energy)) return toast("Not enough Energy", "Rest or grab kopi first.", "bad");
  if (a.cost && state.cash < a.cost && !a.allowTab) return toast("Not enough cash", `You need ${fmt(a.cost)}.`, "bad");

  const runCore = () => {
    activityFunding = [];
    sleepNotes = [];
    morningEvents = [];
    const before = snapshot();
    const startedAt = absoluteMinutes();
    state.lastDialogue = "";
    state.lastActivityStamp = null;

    if (a.cost) {
      if (state.cash < a.cost && a.allowTab) {
        state.mamakTab = (state.mamakTab || 0) + a.cost;
        sleepNotes.push({ label: `Abang Rigin Redbook Tab +${fmt(a.cost)}`, type: "time" });
        if (!state.redbookTabSeen) {
          state.redbookTabSeen = true;
          pendingPerkPopups.push({
            kicker: "📒 PERK ACTIVATED · ABANG RIGIN",
            title: "Redbook Tab Opened",
            body: "Abang Rigin waved off your empty wallet and jotted your meal into his little red notebook. You can eat here even at RM0 cash, and the total settles cleanly on Bill Day with zero interest.",
            note: `"Eat first, settle when salary comes in. Nobody works well on an empty stomach."`
          });
        }
      } else {
        spend(a.cost, a.title);
      }
    }
    if (a.energy > 0) state.stats.energy -= a.energy;
    a.run();
    recordActionUse(a.id);
    recordHabit(state, a.id);
    const doneIntents = completeIntentsFor(state, a.id, directorHooks());
    if (doneIntents.length) {
      for (const item of doneIntents) {
        sleepNotes.push({ label: `Ask done: ${item.it.short}`, type: "happy" });
      }
      if (!state.lastActivityStamp) state.lastActivityStamp = "ASK DONE!";
    }
    if (shouldSuppressDefaultMessage(doneIntents) && state.messages?.length > 1) {
      // Keep the completed Ask message cleanly without duplicate generic chatter
    }
    if (a.hours > 0) advanceTime(a.hours);

    state.totals.actions++;
    state.actionCounts[a.id] = (state.actionCounts[a.id] || 0) + 1;
    normaliseState(state);

    const crisis = maybeBurnoutCrash();
    if (!crisis && a.id !== "sleep" && !a.recovery && crossedSleepBoundary(startedAt)) forceMainSleep();
    normaliseState(state);

    state.pendingOutcome = buildPostActivityOutcome(a);
    const after = snapshot();
    const results = diffResults(before, after);
    results.push(...sleepNotes);
    if (crisis) results.unshift({ label: "Burnout crash: 1 day lost", type: "stress-bad" });
    if (state.pendingOutcome?.notice) results.unshift({ label: state.pendingOutcome.notice, type: "stress-bad" });

    const actCopy = { ...a, stamp: state.lastActivityStamp || null };
    if (a.id === "sleep") {
      const w = getWeather(state);
      actCopy.progressVisual = {
        label: `Morning Energy · ${w.icon} ${w.label}`,
        fromPct: Math.round((before.energy / state.maxEnergy) * 100),
        toPct: Math.round((after.energy / state.maxEnergy) * 100),
        caption: `${Math.round(before.energy)} → ${Math.round(after.energy)} / ${state.maxEnergy} Energy`
      };
      if (morningEvents.includes("surplus")) actCopy.stamp = "SURPLUS!";
    } else if (a.id === "promote" && state.lastDialogue.includes("approved")) {
      actCopy.stamp = "PROMOTED!";
    }

    activityFunding = [];
    state.lastNarrator = narratorFor(a.id);
    showActivityScene(location, actCopy, results);
    render();
  };

  closeOverlay("locationOverlay");
  if (a.id === "sleep") playSleepTransition(runCore);
  else {
    if (a.cost) sound.play("coin");
    else sound.play("click");
    runCore();
  }
}

function snapshot() {
  return {
    time: absoluteMinutes(),
    cash: state.cash,
    energy: state.stats.energy,
    health: state.stats.health,
    stress: state.stats.stress,
    happiness: state.stats.happiness,
    skill: state.stats.skill,
    bonds: state.stats.bonds,
    career: state.careerXP,
    ledgerRefs: new Set(state.ledger)
  };
}

function diffResults(b, a) {
  const items = [];
  const transactions = state.ledger.filter(entry => !b.ledgerRefs.has(entry)).reverse();
  const grouped = new Map();
  for (const entry of transactions) grouped.set(entry.label, (grouped.get(entry.label) || 0) + entry.amount);
  if (grouped.size) {
    for (const [label, amount] of grouped) {
      items.push({ label: `${label} ${amount >= 0 ? "+" : "-"}${fmt(Math.abs(amount))}`, type: amount >= 0 ? "money-good" : "money-bad" });
    }
  } else if (a.cash !== b.cash) {
    const d = a.cash - b.cash;
    items.push({ label: `${d > 0 ? "+" : "-"}${fmt(Math.abs(d))}`, type: d > 0 ? "money-good" : "money-bad" });
  }
  for (const part of activityFunding) items.push({ label: `${part.label} ${fmt(part.amount)}`, type: "money-bad" });
  for (const [key, label] of [
    ["energy", "Energy"],
    ["health", "Health"],
    ["stress", "Stress"],
    ["happiness", "Happy"],
    ["skill", "Skill"],
    ["bonds", "Bonds"],
    ["career", "Career XP"]
  ]) {
    const d = Math.round(a[key]) - Math.round(b[key]);
    if (!d) continue;
    let type = key;
    if (key === "energy") type = d > 0 ? "energy-good" : "energy-bad";
    if (key === "stress") type = d > 0 ? "stress-bad" : "stress-good";
    if (key === "happiness") type = "happy";
    items.push({ label: `${label} ${d > 0 ? "+" : ""}${d}`, type });
  }
  const elapsed = (a.time - b.time) / 60;
  if (elapsed > 0) items.push({ label: `Time: ${formatDuration(elapsed)}`, type: "time" });
  return items;
}

function maybeShowWeekendBanner() {
  if (!state || weekdayName(state) !== "Sat") return false;
  if (state.lastWeekendBannerDay === state.totalDays) return false;
  state.lastWeekendBannerDay = state.totalDays;
  const salaried = isSalaried();
  $("weekendTitle").textContent = `It's the weekend! (Day ${state.day})`;
  $("weekendBody").innerHTML = `
    <p class="event-copy">${
      salaried
        ? "No office shift today or tomorrow. Take a breath, recover your Energy, or put the free hours to work."
        : "Saturday morning in KL. Great window to catch up with friends, hit the gym, or knock out a big client brief."
    }</p>
    <div class="weekend-pill">🎓 Asia Perfect College · 🏋️ UltraSoldier Gym · 💻 Freelance Gigs · 🫓 Mamak &amp; Dates</div>
    <div class="event-actions" style="margin-top:14px">
      <button class="pixel-btn primary" id="weekendContinueBtn">ENJOY THE WEEKEND</button>
    </div>`;
  openOverlay("weekendOverlay");
  $("weekendContinueBtn").onclick = () => {
    closeOverlay("weekendOverlay");
    finishPostActivity();
  };
  return true;
}

function finishPostActivity() {
  if (state.pendingSettlement) return openSettlementEnvelope(1);
  if (pendingPerkPopups.length) return showNextPerkPopup();
  if (maybeShowWeekendBanner()) return;
  checkEndpoint();
  if (pendingReturnLocation) {
    const back = pendingReturnLocation;
    pendingReturnLocation = null;
    if (isOpen(back)) openLocation(back, true);
  }
  render();
}

function resultIcon(type) {
  return (
    {
      health: "❤️",
      "energy-good": "⚡",
      "energy-bad": "⚡",
      "stress-good": "🌡️",
      "stress-bad": "🌡️",
      happy: "🙂",
      skill: "🛠️",
      career: "💼",
      bonds: "🤝",
      time: "🕒"
    }[type] || "💵"
  );
}

function showActivityScene(location, a, results) {
  state.activityReceipt = {
    location,
    action: { id: a.id, title: a.title, icon: a.icon, stamp: a.stamp || null, progressVisual: a.progressVisual || null, returnToLocation: a.returnToLocation },
    results,
    text: state.lastDialogue || state.lastNarrator
  };

  setScene(location, "activityScene");
  $("activityTitle").textContent = a.title;
  $("activityKicker").textContent = `${weekdayName(state).toUpperCase()} · ${clockText(state)} · DAY ${state.day}`;

  const stampEl = $("activityStamp");
  if (a.stamp) {
    stampEl.textContent = a.stamp;
    stampEl.classList.remove("hidden", "pop");
    void stampEl.offsetWidth;
    stampEl.classList.add("pop");
  } else {
    stampEl.classList.add("hidden");
  }

  const gaugeWrap = $("activityGaugeWrap");
  if (a.progressVisual) {
    gaugeWrap.classList.remove("hidden");
    gaugeWrap.innerHTML = `
      <div class="ag-head"><span>${esc(a.progressVisual.label)}</span><b class="num">${esc(a.progressVisual.caption)}</b></div>
      <div class="ag-track"><i id="activityGaugeFill" style="width:${a.progressVisual.fromPct}%"></i></div>`;
    requestAnimationFrame(() => {
      setTimeout(() => {
        const fill = $("activityGaugeFill");
        if (fill) fill.style.width = `${a.progressVisual.toPct}%`;
      }, 80);
    });
  } else {
    gaugeWrap.classList.add("hidden");
    gaugeWrap.innerHTML = "";
  }

  const sweep = $("sceneSweepFill");
  if (sweep) {
    sweep.style.transition = "none";
    sweep.style.width = "0%";
    requestAnimationFrame(() => {
      sweep.style.transition = "width 0.55s ease-out";
      sweep.style.width = "100%";
    });
  }

  $("activityResultChips").innerHTML =
    results.map(x => `<span class="result-chip ${x.type}">${resultIcon(x.type)} ${esc(x.label)}</span>`).join("") ||
    `<span class="result-chip">Done</span>`;
  $("activityResultText").innerHTML = state.lastDialogue
    ? esc(state.lastDialogue).replace(/\n/g, "<br>")
    : esc(state.lastNarrator);

  pendingReturnLocation = results.some(x => x.label.includes("mandatory sleep"))
    ? "home"
    : a.returnToLocation === false
    ? null
    : location;
  openOverlay("activityOverlay");
  pendingAfterActivity = () => {
    if (state.pendingSettlement) return openSettlementEnvelope();
    if (state.pendingOutcome) return showPendingOutcome();
    finishPostActivity();
  };
}

function narratorFor(id) {
  const w = getWeather(state);
  const lines = {
    sleep: [
      w.id === "monsoon"
        ? "Heavy rain taps the window at 7 AM. Good morning, Kuala Lumpur."
        : w.id === "dengue_alert"
        ? "Morning light slips in. Local clinics posted a Dengue Alert for the neighbourhood."
        : "Warm KL sunlight past the curtain, LRT humming in the distance. Fresh morning."
    ],
    coffee: ["Rich kopi kaw clicks your focus right back online."],
    drink: ["Ice-cold kick. Focus surges, pulse ticks a little faster."],
    relax: ["Ceiling fan spinning lazily overhead. Shoulders finally drop."],
    workout: ["Sweat dripping, muscles sore, mind crystal clear."],
    walk: ["Steady indoor pace, clean reset for your Risk Meter."],
    recovery: ["Warm sauna melted half this week's tension away."]
  };
  return pick(lines[id] || ["Wrapped cleanly and ready for the next move."]);
}

function adjust(changes, career = 0, context = "", rewardScale = 1) {
  const c = character();
  for (const [k, v] of Object.entries(changes)) {
    let amount = v;
    if (k === "skill" && v > 0) {
      if (c.trait === "creative") amount *= 1.2;
      if (Math.round(state.stats.stress) >= 80) amount = Math.max(1, amount - 2);
    }
    if (k === "stress" && v > 0 && (c.trait === "driven" || (c.trait === "creative" && context === "work"))) {
      amount *= 1.15;
    }
    if (k === "bonds" && v > 0 && Math.round(state.stats.happiness) >= 75) amount += 2;
    state.stats[k] += amount * rewardScale;
  }
  if (career) {
    let gain = career;
    if (c.trait === "driven") gain *= 1.2;
    if (Math.round(state.stats.stress) >= 80) gain = Math.max(0, gain - 2);
    state.careerXP += gain;
  }
}

function attemptPromotion() {
  if (!canPromoteFurther(state)) {
    state.lastDialogue = "You have already reached the top role on your career track.";
    return;
  }
  const salaried = isSalaried();
  const need = promotionXPRequirement();
  if (Math.random() < promotionChance()) {
    const newLevel = state.careerLevel + 1;
    const newTitle = getJobTitleForLevel(state, newLevel);
    state.job = newTitle;
    state.careerLevel = newLevel;
    if (salaried) state.monthlySalary += 500;
    else state.projectPay += 65;
    state.careerXP = Math.max(0, state.careerXP - need);
    adjust({ happiness: 10, stress: 2 }, 0, "work");
    sound.play("rankup");
    pushMessage("Encik Razak", "Director", "💼", `Well earned, ${state.name}! Welcome to ${state.job}. Treat yourself tonight.`, "chat");
    const payLine = salaried
      ? `Monthly net pay jumps +RM500 to ${fmt(state.monthlySalary)}/mo.`
      : `Base project rate rises +RM65 to ${fmt(state.projectPay)}/project.`;
    state.lastDialogue = `Promotion approved! Welcome to ${state.job}. ${payLine}`;
    pendingPerkPopups.push({
      kicker: `🎉 PROMOTION · LEVEL ${state.careerLevel}/${MAX_CAREER_LEVEL}`,
      title: `Promoted to ${state.job}!`,
      body: payLine,
      note: "Your updated title and pay take effect immediately."
    });
  } else {
    state.careerXP += 6;
    adjust({ stress: 4, happiness: -2 }, 0, "work");
    state.lastDialogue = "Management liked your pitch and asked to revisit next review. You gained +6 Career XP.";
  }
}

function jobSearch() {
  const c = character();
  state.lastJobSearchDay = state.totalDays;
  if (Math.random() < jobSearchChance()) {
    if (c.salaried) state.monthlySalary += 250;
    else state.projectPay += 35;
    adjust({ happiness: 7, stress: -3 });
    sound.play("coin");
    state.lastDialogue = c.salaried
      ? `Counter-offer landed! Monthly net jumps RM250 to ${fmt(state.monthlySalary)}/mo.`
      : `New recurring client signed! Base project rate rises to ${fmt(state.projectPay)}.`;
  } else {
    adjust({ stress: 2, skill: 2 });
    state.lastDialogue = "Good interview practice, no offer this round. Reopens in 14 days.";
  }
}

function coffee() {
  const gain = Math.max(5, 14 - state.caffeineToday * 3);
  takeCaffeine(1);
  adjust({ energy: gain, stress: 2 });
}

function sleep() {
  const h = hour(state);
  const hoursToMorning = h < 7 ? 7 - h : 24 - h + 7;
  advanceTime(hoursToMorning);
  let gain = Math.min(58, Math.round(hoursToMorning * 8));
  if (hoursToMorning >= 6 && Math.round(state.stats.health) >= 75) gain += 8;
  if (hoursToMorning >= 6 && Math.round(state.stats.stress) <= 25) gain += 8;
  if (hoursToMorning >= 6 && hasUpgrade(state, "mattress")) gain += 10;
  const before = state.stats.energy;
  state.stats.energy = clamp(before + gain, 0, state.maxEnergy);
  sleepNotes.push({ label: `Rested: Energy +${Math.round(state.stats.energy) - Math.round(before)}`, type: "energy-good" });
  if (state.caffeineToday > 2) state.pendingCaffeinePenalty = 20;
  applyPendingCaffeineCrash();
  state.caffeineToday = 0;
  adjust({ stress: -6, health: 1 });
  state.at = "home";
}

function absoluteMinutes() {
  return (state.totalDays - 1) * 1440 + state.minutes;
}
function crossedSleepBoundary(start) {
  const minute = start % 1440;
  const next = start + (minute < 180 ? 180 - minute : 1620 - minute);
  if (minute >= 180 && minute < 420) return true;
  return absoluteMinutes() >= next;
}
function forceMainSleep() {
  sleepNotes.push({ label: "Past 3 AM: mandatory sleep until 7 AM", type: "time" });
  sleep();
  pendingReturnLocation = "home";
}

function resolveLoadedConsequences(recoverLateSave = false) {
  const before = snapshot();
  if (maybeBurnoutCrash()) {
    const notice = "Burnout crash: one full day lost to recovery.";
    if (state.pendingOutcome) {
      state.pendingOutcome.notice = notice;
      if (Array.isArray(state.pendingOutcome.impacts)) state.pendingOutcome.impacts.push(["Burnout crash", "1 day lost", "bad"]);
    } else {
      state.pendingOutcome = { kind: "recovery", title: "Burnout Recovery", text: notice, impacts: [["Recovery time", "1 day", "bad"]] };
    }
    for (const [key, label] of [
      ["health", "Health"],
      ["energy", "Energy"],
      ["stress", "Stress"],
      ["happiness", "Happy"]
    ]) {
      const delta = Math.round(snapshot()[key]) - Math.round(before[key]);
      if (delta && Array.isArray(state.pendingOutcome.impacts)) {
        state.pendingOutcome.impacts.push([label, delta, (key === "stress" ? delta < 0 : delta > 0) ? "good" : "bad"]);
      }
    }
  }
  if (recoverLateSave && state.minutes >= 180 && state.minutes < 420 && !state.activityReceipt) {
    sleepNotes = [];
    const snapBefore = snapshot();
    forceMainSleep();
    normaliseState(state);
    const results = diffResults(snapBefore, snapshot()).concat(sleepNotes);
    state.activityReceipt = { location: "home", action: { id: "sleep", title: "Mandatory Sleep", icon: "🛏️" }, results, text: "Past 3 AM. Slept until 7:00 AM." };
  }
}

function restoreActivityReceipt() {
  const r = state.activityReceipt;
  if (r) {
    state.lastDialogue = r.text;
    showActivityScene(r.location, r.action, r.results);
  }
}

function maybeBurnoutCrash() {
  if (Math.round(state.stats.stress) < 100) return false;
  advanceTime(24);
  state.lastBurnoutDay = state.totalDays;
  state.stats.stress = 66;
  state.stats.energy = Math.min(state.stats.energy, 22);
  state.stats.health -= 6;
  state.stats.happiness -= 5;
  state.lastDialogue = "Stress hit 100. Your body forced a full recovery day off.";
  normaliseState(state);
  return true;
}

function gainCash(amount, label) {
  state.cash += amount;
  state.totals.earned += amount;
  addLedger(label, amount);
}

function spend(amount, label) {
  state.cash -= amount;
  state.totals.spent += amount;
  addLedger(label, -amount);
  if (state.cash < 0) {
    const gap = -state.cash;
    state.cash = 0;
    return drawFromLayers(gap);
  }
  return [];
}

function drawFromLayers(amount) {
  const used = [];
  let left = amount;
  let take = Math.min(left, state.savings);
  if (take > 0) {
    state.savings -= take;
    left -= take;
    used.push({ label: "Savings used", amount: take });
  }
  if (left > 0) {
    take = Math.min(left, state.investments);
    if (take > 0) {
      state.investments -= take;
      left -= take;
      used.push({ label: "Investments sold", amount: take });
    }
  }
  if (left > 0) {
    state.debt += left;
    used.push({ label: "New emergency debt", amount: left });
  }
  activityFunding.push(...used);
  return used;
}

function addLedger(label, amount) {
  state.ledger.unshift({ day: state.day, time: `${weekdayName(state)} ${clockText(state)}`, label, amount });
  state.ledger = state.ledger.slice(0, 60);
}

function advanceTime(hours) {
  state.minutes += hours * 60;
  while (state.minutes >= 1440) {
    state.minutes -= 1440;
    state.day++;
    state.totalDays++;
    processNewDay();
  }
}

function applyPendingCaffeineCrash() {
  if (!state.pendingCaffeinePenalty) return;
  state.pendingCaffeinePenalty = 0;
  const before = state.stats.energy;
  state.stats.energy = Math.max(0, before - 20);
  sleepNotes.push({ label: `Caffeine crash: Energy -${Math.round(before) - Math.round(state.stats.energy)}`, type: "energy-bad" });
}

function rollDailyWeather() {
  const r = Math.random();
  let next = "sunny";
  if (r < 0.52) next = "sunny";
  else if (r < 0.76) next = "monsoon";
  else if (r < 0.9) next = "haze";
  else next = "dengue_alert";

  if (next === "dengue_alert" && state.weather !== "dengue_alert") {
    state.weather = next;
    triggerDengueAlertNews(state, directorHooks());
    return;
  }
  state.weather = next;
}

function processNewDay() {
  const salaried = isSalaried();
  const hooks = directorHooks();

  // Check if yesterday's weekday shift was missed (ignoring MC or Pei Shan Shift Cover)
  const missedWork = checkMissedWeekdayWork(state, hooks);
  if (missedWork && missedWork.missed) {
    sleepNotes.push({ label: missedWork.note || "Missed weekday shift", type: "stress-bad" });
  }

  rollDailyWeather();
  spend(dailyLivingCost(), "Daily food & commute");

  // Tuned daily health/stress/happiness drift (includes Studio benefits & decay)
  const drift = computeDailyStatDrift(state);
  if (drift) {
    if (drift.health) state.stats.health = clamp(state.stats.health + drift.health, 0, 100);
    if (drift.stress) state.stats.stress = clamp(state.stats.stress + drift.stress, 0, 100);
    if (drift.happiness) state.stats.happiness = clamp(state.stats.happiness + drift.happiness, 0, 100);
  }
  const relFx = relationshipDailyEffects(state);
  if (relFx) {
    if (relFx.happiness) state.stats.happiness = clamp(state.stats.happiness + relFx.happiness, 0, 100);
    if (relFx.stress) state.stats.stress = clamp(state.stats.stress + relFx.stress, 0, 100);
  }

  const dailyStressDelta = stateMods(state).dailyStress;
  if (dailyStressDelta) {
    state.stats.stress = clamp(state.stats.stress + dailyStressDelta, 0, 100);
  }

  processDebtConsequences(state, hooks);

  const expired = expireIntents(state, hooks);
  if (expired.length) {
    sleepNotes.push({ label: `Missed ask: ${expired[0].it.short}`, type: "stress-bad" });
  }
  rollDailyIntents(state, hooks);
  storytellerDaily(state, hooks);

  // Queue Interactive 15-Day Payday & Bills Settlement Envelope!
  if (state.totalDays % 15 === 0) {
    const basePay = salaried ? Math.round((state.monthlySalary / 2) * mode().reward) : 0;
    const otPay = Math.round(state.accruedOT || 0);
    const savingsInterest = calculateCycleSavingsInterest(state);
    if (savingsInterest > 0) {
      state.savings += savingsInterest;
      addLedger("Savings interest credited", savingsInterest);
    }
    state.accruedOT = 0;
    state.shiftsThisCycle = 0;
    state.pendingSettlement = {
      day: state.day,
      basePay,
      otPay,
      savingsInterest,
      incomeAmount: basePay + otPay,
      epfGain: salaried ? 95 : 0,
      freelanceSummary: Math.round(state.cycleFreelanceEarned || 0),
      incomeCredited: false
    };
  }

  // 30-Day Tabarru' Surplus Sharing (Day 30, 60, 90)
  if (state.totalDays % SURPLUS_CYCLE_DAYS === 0) {
    const surplus = calculateSurplusSharing(state);
    if (surplus && surplus.payout > 0) {
      unlockLesson("tabarru_surplus");
      gainCash(surplus.payout, "Tabarru' Surplus Sharing");
      state.totals.surplusReceived = (state.totals.surplusReceived || 0) + surplus.payout;
      morningEvents.push("surplus");
      sound.play("shield");
      pushMessage(
        "Firdaus (Daus)",
        "GoodPartner Takaful",
        "🛡️",
        surplus.message || `Good news! Our shared Tabarru' pool had a healthy cycle. ${fmt(surplus.payout)} surplus cashback just landed in your Cash!`,
        "system"
      );
      toast("🛡️ Tabarru' Surplus Sharing!", `${fmt(surplus.payout)} cashback credited to Cash.`, "good");
    }
    state.takafulCycleContrib = 0;
    state.takafulClaimThisCycle = false;
  }

  // Daily investment return
  if (state.investments > 0) {
    const delta = calculateDailyInvestmentReturn(state);
    state.investments = Math.max(0, state.investments + delta);
    state.totals.investmentGains += delta;
  }

  // Activate pending Takaful plans after waiting period
  for (const id of Object.keys(TAKAFUL_PLANS)) {
    if (isCoverPending(state, id) && state.coverActivate[id] && state.totalDays >= state.coverActivate[id]) {
      state.cover[id] = "active";
      sound.play("shield");
      pushMessage(
        "Firdaus (Daus)",
        "GoodPartner Takaful",
        "🛡️",
        `Your ${TAKAFUL_PLANS[id].title} waiting period just cleared! You are officially covered.`,
        "system"
      );
      toast(`${TAKAFUL_PLANS[id].title} Active`, "Protected choices & perks are now live.", "good");
    }
  }
}

// --- BANK (Grouped Controls, Persistent Amount, EPF Akaun 3 & Ibu Leha Allowance!) ---
function syncBankQuickChips() {
  const input = $("bankAmount");
  if (!input) return;
  const isMax = input.dataset.max === "true";
  const val = String(input.value || "").trim();
  document.querySelectorAll(".quick-amounts [data-amount]").forEach(btn => {
    const target = btn.dataset.amount;
    btn.classList.toggle("active", isMax ? target === "max" : target === val);
  });
}

function renderBank() {
  const c = character();
  const dLeft = daysUntilSettlement(state);
  const estimate = state.debt * (c.debtRate / 100);
  $("debtNote").innerHTML = `<b>${esc(c.debtName)}</b> · ${c.debtRate.toFixed(2)}% monthly interest (est. +${fmt(estimate)}) · Next 15-Day Settlement in <b>${dLeft}d</b>.`;
  $("bankSummary").innerHTML = `
    <div class="bank-account-row" data-bank-stat="savings">
      <div class="bank-account-info">
        <span>💰 SAVINGS</span>
        <b class="num">${fmt(state.savings)}</b>
        <small>Deposited ${fmt(state.totals.saved)} · Earns interest every 15d</small>
      </div>
      <div class="bank-account-actions">
        <button class="bank-btn bank-btn-deposit" data-bank="save">Deposit</button>
        <button class="bank-btn bank-btn-withdraw" data-bank="withdraw" ${state.savings <= 0 ? "disabled" : ""}>Withdraw</button>
      </div>
    </div>
    <div class="bank-account-row" data-bank-stat="investments">
      <div class="bank-account-info">
        <span>📈 INVESTMENTS</span>
        <b class="num">${fmt(state.investments)}</b>
        <small>Net Gain ${fmt(state.totals.investmentGains)}</small>
      </div>
      <div class="bank-account-actions">
        <button class="bank-btn bank-btn-deposit" data-bank="invest">Invest</button>
        <button class="bank-btn bank-btn-withdraw" data-bank="sell" ${state.investments <= 0 ? "disabled" : ""}>Sell</button>
      </div>
    </div>
    <div class="bank-account-row" data-bank-stat="debt">
      <div class="bank-account-info">
        <span>🧾 DEBT</span>
        <b class="num">${fmt(state.debt)}</b>
        <small>Repaid ${fmt(state.totals.debtPaid)}</small>
      </div>
      <div class="bank-account-actions">
        <button class="bank-btn bank-btn-debt" data-bank="debt" ${state.debt <= 0 ? "disabled" : ""}>Pay Debt</button>
      </div>
    </div>`;

  syncBankQuickChips();

  $("bankExtras").innerHTML = `
    <div class="bank-extra-card">
      <div>
        <span>🏛️ EPF AKAUN FLEKSIBEL (AKAUN 3)</span>
        <b class="num">${fmt(state.epfAkaun3)}</b>
        <small>Emergency retirement reserve (${isSalaried() ? "+RM95 every payday" : "self-funded"}). Withdrawing now costs future compounding.</small>
      </div>
      <button class="pixel-btn danger small" id="bankWithdrawEpfBtn" ${state.epfAkaun3 < 50 ? "disabled" : ""}>WITHDRAW RM200</button>
    </div>
    <div class="bank-extra-card">
      <div>
        <span>❤️ IBU LEHA ALLOWANCE (EVERY 15 DAYS)</span>
        <b>${state.makAllowanceOn ? "ON · RM125 / 15d" : "OFF · RM0"}</b>
        <small>Sends RM125 to Ibu Leha on Bill Day (+6 Bonds, +4 Happy).</small>
      </div>
      <button class="pixel-btn small" id="bankToggleMakBtn">${state.makAllowanceOn ? "TURN OFF" : "TURN ON"}</button>
    </div>`;

  $("bankWithdrawEpfBtn").onclick = () => {
    const pull = Math.min(200, state.epfAkaun3);
    if (pull <= 0) return;
    state.epfAkaun3 -= pull;
    state.epfWithdrawnTotal += pull;
    state.cash += pull;
    addLedger("EPF Akaun 3 withdrawal", pull);
    sound.play("warn");
    toast("EPF Akaun 3 Drawn", `${fmt(pull)} moved to Cash. Future compounding reduced.`, "bad");
    renderBank();
    render();
  };

  $("bankToggleMakBtn").onclick = () => {
    state.makAllowanceOn = !state.makAllowanceOn;
    sound.play("click");
    toast("Ibu Leha Allowance", state.makAllowanceOn ? "Set to RM125 every 15 days." : "Paused for now.", "good");
    renderBank();
    render();
  };

  $("ledger").innerHTML = state.ledger.length
    ? state.ledger
        .map(
          x =>
            `<div class="ledger-entry"><time>Day ${x.day} · ${x.time}</time><span>${esc(x.label)}</span><b class="num ${x.amount >= 0 ? "good" : "bad"}">${x.amount >= 0 ? "+" : "-"}${fmt(Math.abs(x.amount))}</b></div>`
        )
        .join("")
    : `<div class="empty-note">No transactions logged yet.</div>`;
}

function showBankFeedback(type, amount) {
  const routes = { save: ["💰", "SAVINGS"], withdraw: ["💵", "CASH"], invest: ["📈", "INVESTMENTS"], sell: ["💵", "CASH"], debt: ["🧾", "DEBT"] };
  const route = routes[type];
  const box = $("bankFeedback");
  if (!route || !box) return;
  box.innerHTML = `<span>${route[0]} ${fmt(amount)} → ${route[1]}</span>`;
  box.classList.remove("show");
  void box.offsetWidth;
  box.classList.add("show");
}

function bankMaxAmount(type) {
  if (type === "withdraw") return state.savings;
  if (type === "sell") return state.investments;
  if (type === "debt") return Math.min(state.cash, state.debt);
  return state.cash;
}

function bankTransaction(type) {
  const input = $("bankAmount");
  const usingMax = input.dataset.max === "true";
  let amount = Math.max(0, usingMax ? bankMaxAmount(type) : Number(input.value) || 0);
  if (!amount) {
    sound.play("warn");
    shakeElement($("bankOverlay").querySelector(".window"));
    return toast("Nothing to transfer", "Amount is RM0.", "bad");
  }
  if (Math.round(state.stats.energy) < 1) return toast("No Energy", "Rest before managing transfers.", "bad");

  let ok = true;
  let label = "";
  let delta = 0;
  if (type === "save" && state.cash >= amount) {
    state.cash -= amount;
    state.savings += amount;
    state.totals.saved += amount;
    label = "Savings deposit";
    delta = -amount;
  } else if (type === "withdraw" && state.savings >= amount) {
    state.savings -= amount;
    state.cash += amount;
    label = "Savings withdrawal";
    delta = amount;
  } else if (type === "invest" && state.cash >= amount) {
    state.cash -= amount;
    state.investments += amount;
    state.totals.invested += amount;
    label = "Investment purchase";
    delta = -amount;
  } else if (type === "sell" && state.investments >= amount) {
    state.investments -= amount;
    state.cash += amount;
    label = "Investment sale";
    delta = amount;
  } else if (type === "debt" && state.cash >= Math.min(amount, state.debt) && state.debt > 0) {
    amount = Math.min(amount, state.debt);
    state.cash -= amount;
    state.debt -= amount;
    state.totals.debtPaid += amount;
    label = "Debt payment";
    delta = -amount;
  } else {
    ok = false;
  }

  if (!ok) {
    sound.play("warn");
    shakeElement($("bankOverlay").querySelector(".window"));
    return toast("Transfer declined", "Insufficient balance in source account.", "bad");
  }
  sound.play("coin");
  if (usingMax) {
    delete input.dataset.max;
    input.placeholder = "";
  }
  state.stats.energy -= 1;
  advanceTime(0.5);
  addLedger(label, delta);
  normaliseState(state);
  renderBank();
  showBankFeedback(type, amount);
  render();
  toast(label, `${fmt(amount)} transferred.`, "good");
  checkEndpoint();
}

// --- DILEMMAS, STORY CHAPTERS & RESULTS ---
function dilemmaContext() {
  return {
    state,
    mode,
    adjust,
    gainCash,
    spend,
    advanceTime,
    addLedger,
    pushMessage,
    fundingImpacts: parts => parts.map(x => [x.label, -x.amount, "bad"]),
    eventCost: (amount, label) => {
      const scaled = amount * mode().severity;
      const funding = spend(scaled, label);
      return [[label, -scaled, "bad"], ...funding.map(x => [x.label, -x.amount, "bad"])];
    }
  };
}

function settleOutcome(outcome, before) {
  normaliseState(state);
  const crisis = maybeBurnoutCrash();
  const after = snapshot();
  const labels = { health: "Health", energy: "Energy", stress: "Stress", happiness: "Happy", skill: "Skill", bonds: "Bonds", career: "Career XP" };
  outcome.impacts = (outcome.impacts || []).filter(x => !Object.values(labels).includes(x[0]) && x[0] !== "Happiness");
  for (const [key, label] of Object.entries(labels)) {
    const delta = Math.round(after[key]) - Math.round(before[key]);
    if (delta) outcome.impacts.push([label, delta, (key === "stress" ? delta < 0 : delta > 0) ? "good" : "bad"]);
  }
  if (crisis) {
    outcome.notice = "Burnout crash: one day lost to recovery.";
    outcome.impacts.push(["Burnout crash", "1 day lost", "bad"]);
  }
  return outcome;
}

function buildGoalOutcome() {
  if (state.goalCompleted || goalProgress().pct < 100) return null;
  const before = snapshot();
  state.goalCompleted = true;
  adjust({ energy: 8, happiness: 12, stress: -10 });
  sound.play("rankup");
  return settleOutcome(
    {
      kind: "goal",
      stamp: "GOAL REACHED!",
      title: character().goal.title,
      text: `${state.name} hit the 3-month financial milestone! Kuala Lumpur still moves fast, though you finally stand on solid ground.`,
      impacts: [["Happy", 12, "good"], ["Stress", -10, "good"]]
    },
    before
  );
}

function buildStoryChapterOutcome() {
  const chapters = buildStoryChapters(dilemmaContext())[state.characterId] || [];
  const ch = chapters.find(x => !state.storySeen[x.id] && state.day >= x.minDay);
  if (!ch) return null;
  const overdue = state.day >= ch.maxDay;
  if (!overdue && Math.random() > 0.34) return null;
  state.storySeen[ch.id] = true;
  state.lastEventDay = state.totalDays;
  return { kind: "story_chapter", id: ch.id, kicker: ch.kicker, title: ch.title, text: ch.text };
}

function buildEventOutcome(action) {
  if (!action.hours && action.id !== "sleep") return null;

  const events = buildEvents(dilemmaContext());
  const forcedId = takeForcedEvent(state);
  let chosen = forcedId ? events.find(e => e.id === forcedId) : null;

  if (!chosen) {
    if (state.lastEventDay === state.totalDays) return null;
    if (Math.random() > effectiveEventChance(state, mode().event)) return null;

    const eligible = events.filter(e => {
      const h = state.eventHistory[e.id] || { count: 0, lastDay: -999 };
      return (
        (!e.actions || e.actions.includes(action.id)) &&
        (!e.condition || e.condition()) &&
        (!e.max || h.count < e.max) &&
        (!e.cooldown || state.totalDays - h.lastDay >= e.cooldown)
      );
    });
    if (!eligible.length) return null;

    const habitMult = habitRiskMultiplier(state);
    const weightOf = e => {
      let w = e.weight * eventWeightMultiplier(state, e.id);
      if (isMedicalEvent(e.id)) w *= habitMult;
      return w;
    };
    const quietWeight = 24;
    const total = eligible.reduce((sum, e) => sum + weightOf(e), quietWeight);
    let roll = Math.random() * total;
    if (roll < quietWeight) return null;
    roll -= quietWeight;

    chosen = eligible[eligible.length - 1];
    for (const event of eligible) {
      roll -= weightOf(event);
      if (roll <= 0) {
        chosen = event;
        break;
      }
    }
  }

  const history = state.eventHistory[chosen.id] || { count: 0, lastDay: -999 };
  state.eventHistory[chosen.id] = { count: history.count + 1, lastDay: state.totalDays };
  state.lastEventDay = state.totalDays;
  state.totals.events++;
  noteMedicalHappened(state, chosen.id);
  activityFunding = [];

  if (typeof chosen.choices === "function") {
    return { kind: "dilemma", id: chosen.id, type: chosen.type, title: chosen.title, text: chosen.text };
  }

  const before = snapshot();
  const impacts = chosen.effect();
  return settleOutcome({ kind: "event", id: chosen.id, impacts }, before);
}

function buildPostActivityOutcome(action) {
  const goal = buildGoalOutcome();
  if (goal) return goal;
  if (Math.random() < 0.5) return buildStoryChapterOutcome() || buildEventOutcome(action);
  return buildEventOutcome(action) || buildStoryChapterOutcome();
}

function clearPendingOutcome() {
  state.pendingOutcome = null;
  activeDilemmaChoices = null;
  closeOverlay("eventOverlay");
  finishPostActivity();
}

function showPendingOutcome() {
  const outcome = state.pendingOutcome;
  if (!outcome) return finishPostActivity();
  refreshAllContextBars();
  if (outcome.kind === "goal" || outcome.kind === "recovery") return showEventResult(outcome);
  if (outcome.kind === "story_chapter") {
    const ch = (buildStoryChapters(dilemmaContext())[state.characterId] || []).find(x => x.id === outcome.id);
    if (ch) return showDilemmaPrompt({ ...ch, type: "story" }, ch.kicker);
  }
  if (outcome.kind === "dilemma") {
    const ev = buildEvents(dilemmaContext()).find(x => x.id === outcome.id);
    if (ev && typeof ev.choices === "function") return showDilemmaPrompt(ev);
  }
  if (outcome.kind === "dilemma_resolved") return showEventResult(outcome);
  if (outcome.kind === "event") {
    const ev = buildEvents(dilemmaContext()).find(x => x.id === outcome.id);
    if (ev) return showEventResult({ type: ev.type, title: ev.title, text: ev.text + (outcome.notice ? " " + outcome.notice : ""), impacts: outcome.impacts });
  }
  state.pendingOutcome = null;
  finishPostActivity();
}

function showDilemmaPrompt(ev, customKicker = null) {
  const choices = ev.choices();
  activeDilemmaChoices = { ev, choices };
  refreshAllContextBars();
  if (ev.type === "major") sound.play("warn");
  const compMedicalActive = isCoverActive(state, "medical") && state.coverTier?.medical === "comprehensive";
  const hasShieldChoice = choices.some(c => c.shield);
  const isHospitalDilemma = isMedicalEvent(ev.id) || ev.takafulLesson?.planId === "medical";

  $("eventKicker").textContent = customKicker || (ev.type === "major" ? "⚠️ MAJOR MOMENT" : ev.type === "story" ? "STORY MOMENT" : "KL DILEMMA");
  $("eventTitle").textContent = ev.title;
  $("eventBody").innerHTML = `
    <p class="event-copy">${esc(ev.text)}</p>
    <div class="dilemma-prompt-label">WHAT DO YOU DO?</div>
    <div class="dilemma-choices">
      ${choices
        .map((ch, idx) => {
          const isInferior =
            compMedicalActive &&
            (ch.inferiorWhenCovered || (isHospitalDilemma && hasShieldChoice && !ch.shield));
          return `
          <button class="dilemma-choice ${ch.shield ? "shield-choice" : ""} ${ch.danger ? "danger-choice" : ""} ${isInferior ? "inferior-option choice-inferior" : ""}" data-dilemma-idx="${idx}">
            <div class="dc-head"><b>${esc(ch.label)}</b><span class="num">${esc(ch.meta)}</span></div>
            <small>${esc(ch.desc)}</small>
            ${isInferior ? `<span class="choice-inferior-note">Your Comprehensive Medical Takaful already covers the panel option cleanly.</span>` : ""}
          </button>`;
        })
        .join("")}
    </div>`;
  openOverlay("eventOverlay");
}

function buildTakafulDebrief(ev, res) {
  const raw = res?.takafulLesson || ev?.takafulLesson;
  if (!raw) return null;
  const planId = raw.planId || "medical";
  const plan = TAKAFUL_PLANS[planId];
  const covered =
    typeof raw.covered === "boolean"
      ? raw.covered
      : isCoverActive(state, planId);
  const text =
    typeof raw.text === "string" && raw.text
      ? raw.text
      : covered
      ? raw.covered
      : raw.uncovered;
  if (!text) return null;
  const boughtDay = getPlanBoughtDay(state, planId);
  return {
    planId,
    planTitle: plan ? plan.title : "Personal Takaful",
    covered,
    boughtDay,
    title: raw.title || (covered ? `${plan ? plan.title : "Takaful"} Had Your Back` : "What Uncovered Looks Like"),
    text
  };
}

function resolveDilemmaChoice(idx) {
  if (!activeDilemmaChoices) return;
  const { ev, choices } = activeDilemmaChoices;
  const chosen = choices[idx];
  if (!chosen) return;

  activityFunding = [];
  const before = snapshot();
  const res = chosen.resolve();
  if (res.stamp === "COVERED!" || res.stamp === "BNM WAIVED!" || res.surpriseBanner) sound.play("shield");
  else sound.play("click");

  const takafulDebrief = buildTakafulDebrief(ev, res);

  const resolved = settleOutcome(
    {
      kind: "dilemma_resolved",
      type: ev.type,
      stamp: res.stamp || null,
      title: ev.title,
      text: res.summary || ev.text,
      impacts: res.impacts || [],
      surpriseBanner: res.surpriseBanner || null,
      counterfactual: res.counterfactual || null,
      takafulDebrief
    },
    before
  );

  state.pendingOutcome = resolved;
  activeDilemmaChoices = null;
  render();
  showEventResult(resolved);
}

function renderSurpriseBanner(sb) {
  if (!sb) return "";
  return `<div class="surprise-benefit-box"><div class="sb-head"><span class="sb-stamp">${esc(sb.stamp)}</span><strong>${esc(sb.title)}</strong></div><p>${esc(sb.text)}</p></div>`;
}
function renderCounterfactual(cf) {
  if (!cf) return "";
  return `<div class="counterfactual-box ${cf.tone === "saved" ? "cf-saved" : "cf-missed"}"><strong>${esc(cf.headline)}</strong><p>${esc(cf.detail)}</p></div>`;
}

function showTakafulDebrief(debrief) {
  closeOverlay("eventOverlay");
  $("takafulDebriefTitle").textContent = debrief.title;
  const receiptText =
    debrief.covered && debrief.boughtDay
      ? `You set up ${debrief.planTitle} back on Day ${debrief.boughtDay}. Today on Day ${state.day}, that single decision paid off.`
      : debrief.covered
      ? `Your ${debrief.planTitle} was active before trouble hit today.`
      : `No active ${debrief.planTitle} was in place today (Day ${state.day}).`;
  $("takafulDebriefBody").innerHTML = `
    <div class="takaful-debrief-badge ${debrief.covered ? "covered" : "uncovered"}">
      ${debrief.covered ? "🛡️ PROTECTED" : "⚠️ OUT OF POCKET"} · ${esc(debrief.planTitle.toUpperCase())}
    </div>
    <div class="takaful-debrief-receipt debrief-bought-tag">${esc(receiptText)}</div>
    <div class="takaful-debrief-lesson"><p>${esc(debrief.text)}</p></div>
    <div class="event-actions">
      <button class="pixel-btn primary" id="takafulDebriefContinue">GOT IT, CONTINUE</button>
    </div>`;
  openOverlay("takafulDebriefOverlay");
  $("takafulDebriefContinue").onclick = () => {
    closeOverlay("takafulDebriefOverlay");
    clearPendingOutcome();
  };
}

function showEventResult(outcome) {
  refreshAllContextBars();
  $("eventKicker").textContent = outcome.kind === "goal" ? "MILESTONE COMPLETE" : outcome.type === "good" ? "GOOD NEWS" : "OUTCOME";
  $("eventTitle").textContent = outcome.title;
  $("eventBody").innerHTML = `
    ${outcome.stamp ? `<div class="inline-stamp">${esc(outcome.stamp)}</div>` : ""}
    <p class="event-copy">${esc(outcome.text)}</p>
    ${renderSurpriseBanner(outcome.surpriseBanner)}
    <div class="impact-list">
      ${(outcome.impacts || []).map(x => `<div class="impact-row ${x[2]}"><span>${esc(x[0])}</span><b class="num">${formatImpactValue(x[0], x[1])}</b></div>`).join("")}
    </div>
    ${renderCounterfactual(outcome.counterfactual)}
    <div class="event-actions"><button class="pixel-btn primary" id="eventContinue">${outcome.takafulDebrief ? "WAIT, WHAT JUST HAPPENED? →" : "CONTINUE"}</button></div>`;
  openOverlay("eventOverlay");
  $("eventContinue").onclick = () => {
    if (outcome.takafulDebrief) {
      const debrief = outcome.takafulDebrief;
      outcome.takafulDebrief = null;
      showTakafulDebrief(debrief);
    } else {
      clearPendingOutcome();
    }
  };
}

function formatImpactValue(label, value) {
  if (typeof value !== "number") return esc(value);
  const money = /cash|money|income|cost|paid|payout|benefit|bonus|repair|investment|savings|debt|fee|allowance|waiver|share|return|gig|malam|ride|snacks|peishan|campaign|contract|edit|invoice|ot|salary|rate|physiotherapy|pharmacy|painkillers|clinic/i.test(label);
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${money ? fmt(Math.abs(value)) : Math.abs(Math.round(value))}`;
}

// --- DAY 90 REFLECTIVE FINANCIAL DEBRIEF (Research-Backed!) ---
function checkEndpoint() {
  if (state.director?.ended === "balik_kampung") {
    showReport("balik_kampung");
    return;
  }
  if (state.endlessMode || state.day <= mode().days || state.reportedAt === mode().days) return;
  state.reportedAt = mode().days;
  showReport();
}

function buildBiasInsight() {
  const dsr = computeDSRPercent(state);
  const uninsuredHit = state.totals.uninsuredMedicalPaid || 0;
  const takafulBenefit = (state.totals.claims || 0) + (state.totals.surplusReceived || 0) + (state.totals.bnmWaiverSaved || 0);

  if (uninsuredHit >= 2000) {
    return {
      tag: "OPTIMISM BIAS SPOTTED",
      text: `You paid ${fmt(uninsuredHit)} out of pocket for hospital bills without personal Takaful. Most 23-year-olds assume 'it won't happen to me' until a single bill wipes out months of discipline.`
    };
  }
  if (hasUpgrade(state, "myvi") && dsr >= 38) {
    return {
      tag: "PRESENT BIAS · CAR LOAN SQUEEZE",
      text: `Taking the RM0-down Myvi Graduate Loan pushed your Debt Service Ratio to ${dsr}%. The comfort felt great immediately, while quietly squeezing every 15-day settlement!`
    };
  }
  if (state.epfWithdrawnTotal > 0) {
    return {
      tag: "RETIREMENT LIFELINE TAPPED",
      text: `You withdrew ${fmt(state.epfWithdrawnTotal)} from EPF Akaun 3 to survive tight cycles. It rescued your short-term cashflow, showing why a separate liquid buffer protects future compounding.`
    };
  }
  if (takafulBenefit > 0 || isCoverActive(state, "medical")) {
    return {
      tag: "RESILIENT KL BLUEPRINT",
      text: `You paired steady earning and skill mastery with personal Takaful protection (${fmt(takafulBenefit)} in claims, waivers, and Tabarru' surplus unlocked). That is how young adults build wealth that survives surprises.`
    };
  }
  return {
    tag: "STEADY BUILDER",
    text: "You kept your head above water across 6 settlement cycles. Try replaying as Freelancer Mei (zero employer cover!) to feel the full power of personal risk planning."
  };
}

function showReport(endingReason = null) {
  const isBalik = endingReason === "balik_kampung" || state.director?.ended === "balik_kampung";
  const goal = goalProgress();
  const worth = netWorth(state);
  const worthDelta = worth - (state.createdWorth || 0);
  const dsr = computeDSRPercent(state);
  const savingsRate = state.totals.earned > 0 ? clamp(Math.round(((state.totals.saved + state.totals.invested + state.totals.debtPaid) / state.totals.earned) * 100), 0, 100) : 0;
  const totalTakafulReturn =
    (state.totals.claims || 0) +
    (state.totals.surplusReceived || 0) +
    (state.totals.bnmWaiverSaved || 0) +
    (state.totals.dausWaiverSaved || 0);
  const masteredSkills = SKILL_TRACKS.filter(t => skillRank(state, t.id) >= 3).length;
  const totalRanks = totalSkillRanks(state);
  const ownedItems = UPGRADES.filter(u => hasUpgrade(state, u.id)).length;
  const maxBonds = CONFIDANTS.filter(c => confidantRank(state, c.id) >= 5).length;
  const bias = buildBiasInsight();
  const d = ensureDirector(state);
  const ending = resolveEnding(state, isBalik, goal.pct);
  const newlyUnlocked = recordRunCompletion(state, ending);
  const topAlly = topConfidant(state);

  const score = isBalik
    ? 25
    : clamp(45 + worthDelta / 1200 + (state.stats.health + state.stats.happiness + state.stats.bonds) / 8 - state.stats.stress / 5 + goal.pct / 4 + totalRanks * 3);
  const grade = isBalik ? "BK" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
  $("reportTitle").textContent = `${ending.icon} ${ending.title} (Day ${state.day})`;

  const recapText = buildShareableRecapText(state, ending, grade);
  const unlockStrip = newlyUnlocked.length
    ? `<div class="meta-unlock-strip">✨ NEW META UNLOCKS: ${esc(newlyUnlocked.join(" · "))}</div>`
    : "";

  $("reportBody").innerHTML = `
    <div class="grade">${grade}</div>
    <div class="recap-zine">
      <div class="recap-zine-head">
        <h3>${ending.icon} ${esc(ending.title)}</h3>
        <span class="sb-stamp">${esc(ending.badge)}</span>
      </div>
      <p>${esc(ending.story)}</p>
      ${unlockStrip}
    </div>
    <div class="debrief-bias">
      <span class="sb-stamp">${esc(bias.tag)}</span>
      <p>${esc(bias.text)}</p>
    </div>
    <div class="report-grid">
      <article class="report-stat"><span>NET WORTH SHIFT</span><b class="num">${worthDelta >= 0 ? "+" : "-"}${fmt(Math.abs(worthDelta))}</b></article>
      <article class="report-stat"><span>TAKAFUL VALUE UNLOCKED</span><b class="num">${fmt(totalTakafulReturn)}</b></article>
      <article class="report-stat"><span>SKILLS MASTERED</span><b class="num">${masteredSkills}/${SKILL_TRACKS.length} (${totalRanks}/12 Ranks)</b></article>
      <article class="report-stat"><span>OWNED GEAR &amp; LIFESTYLE</span><b class="num">${ownedItems} Items</b></article>
      <article class="report-stat"><span>MAX BONDS (RANK 5)</span><b class="num">${maxBonds}/${CONFIDANTS.length} · Top: ${esc(topAlly.def.shortName)} (R${topAlly.rank})</b></article>
      <article class="report-stat"><span>SAVINGS RATE / DSR</span><b class="num">${savingsRate}% · DSR ${dsr}%</b></article>
    </div>
    <div class="event-actions">
      <button class="pixel-btn" id="copyRecapBtn">📋 COPY KL RECAP</button>
      ${isBalik ? `<button class="pixel-btn primary" id="balikRetry">START NEW LIFE</button>` : `<button class="pixel-btn primary" id="continueEndless">KEEP PLAYING (MONTH 4+)</button>`}
      <button class="pixel-btn" id="reportMenu">${isBalik ? "LOAD SAVE / MENU" : "TRY ANOTHER CHARACTER"}</button>
    </div>`;
  sound.play(isBalik ? "warn" : "rankup");
  openOverlay("reportOverlay");

  if ($("copyRecapBtn")) {
    $("copyRecapBtn").onclick = () => {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(recapText).then(
          () => toast("Copied!", "KL Life Recap copied to clipboard.", "good"),
          () => toast("Recap Ready", "Copy blocked by browser permissions.", "bad")
        );
      } else {
        toast("Recap Ready", "Clipboard unavailable in this browser.", "bad");
      }
    };
  }
  if ($("continueEndless")) {
    $("continueEndless").onclick = () => {
      state.endlessMode = true;
      closeOverlay("reportOverlay");
      toast("Endless Mode Active", "Month 4 begins!", "good");
      render();
    };
  }
  if ($("balikRetry")) {
    $("balikRetry").onclick = () => {
      closeOverlay("reportOverlay");
      showMenu();
      openOverlay("setupOverlay");
    };
  }
  $("reportMenu").onclick = showMenu;
}

function toast(title, text, type = "") {
  const stack = $("toastStack");
  const key = `${title}|${text}`;
  const existing = [...stack.children].find(x => x.dataset.key === key);
  if (existing) {
    clearTimeout(existing._timer);
    stack.appendChild(existing);
    existing._timer = setTimeout(() => existing.remove(), 3800);
    return;
  }
  while (stack.children.length >= 3) stack.firstElementChild.remove();
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.dataset.key = key;
  el.innerHTML = `<strong>${esc(title)}</strong><span>${esc(text)}</span>`;
  stack.appendChild(el);
  el._timer = setTimeout(() => el.remove(), 3800);
}

function centreMobileMap() {
  if (typeof window === "undefined" || !window.matchMedia("(max-width: 520px)").matches) return;
  const viewport = $("mapViewport");
  if (!viewport) return;
  setTimeout(() => {
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  }, 0);
}

// --- EVENT DELEGATION ---
document.addEventListener("click", e => {
  const close = e.target.closest("[data-close]");
  if (close) return closeOverlay(close.dataset.close);

  const char = e.target.closest(".character-card[data-character]");
  if (char) {
    selectedCharacter = char.dataset.character;
    $("nameInput").value = CHARACTERS.find(x => x.id === selectedCharacter).name;
    renderSetup();
    return;
  }
  const modeBtn = e.target.closest("[data-mode]");
  if (modeBtn) {
    selectedMode = modeBtn.dataset.mode;
    renderSetup();
    return;
  }
  const traitBtn = e.target.closest("[data-trait]");
  if (traitBtn && !traitBtn.disabled) {
    selectedTrait = traitBtn.dataset.trait;
    renderSetup();
    return;
  }
  const slot = e.target.closest("[data-slot]");
  if (slot) {
    selectedSlot = Number(slot.dataset.slot);
    renderSetup();
    return;
  }
  const load = e.target.closest("[data-load-slot]");
  if (load) {
    if (loadSlot(Number(load.dataset.loadSlot))) enterGame();
    return;
  }
  const loc = e.target.closest("[data-location]");
  if (loc) {
    openLocation(loc.dataset.location);
    return;
  }
  const skillBtn = e.target.closest("[data-skill-track]");
  if (skillBtn) {
    trainSkillSession(skillBtn.dataset.skillTrack);
    return;
  }
  const buyBtn = e.target.closest("[data-buy-upgrade]");
  if (buyBtn) {
    buyUpgrade(buyBtn.dataset.buyUpgrade);
    return;
  }
  const act = e.target.closest("[data-activity]");
  if (act) {
    doActivity(act.dataset.place, act.dataset.activity);
    return;
  }
  const tkBtn = e.target.closest("[data-takaful-plan]");
  if (tkBtn) {
    handleTakafulAction(tkBtn.dataset.takafulPlan, tkBtn.dataset.takafulTier, tkBtn.dataset.takafulAction);
    return;
  }
  const dilemmaBtn = e.target.closest("[data-dilemma-idx]");
  if (dilemmaBtn) {
    resolveDilemmaChoice(Number(dilemmaBtn.dataset.dilemmaIdx));
    return;
  }
  const amount = e.target.closest("[data-amount]");
  if (amount) {
    const input = $("bankAmount");
    if (amount.dataset.amount === "max") {
      input.value = "";
      input.placeholder = "ALL FOR ACTION";
      input.dataset.max = "true";
    } else {
      input.value = amount.dataset.amount;
      input.placeholder = "";
      delete input.dataset.max;
    }
    syncBankQuickChips();
    return;
  }
  const bank = e.target.closest("[data-bank]");
  if (bank) {
    bankTransaction(bank.dataset.bank);
    return;
  }
});

// --- PIN-LOCKED DEBUG MENU ---
function openDebugMenu() {
  renderDebugMenu();
  openOverlay("debugOverlay");
}

function renderDebugMenu(errorMsg = "") {
  const body = $("debugBody");
  if (!body) return;
  if (!debugUnlocked) {
    body.innerHTML = `
      <div class="debug-pin-gate">
        <p>Enter developer PIN to unlock live balance constants and state controls.</p>
        <input id="debugPinInput" class="debug-pin-input num" type="password" inputmode="numeric" maxlength="8" placeholder="PIN" autocomplete="off">
        ${errorMsg ? `<div class="debug-pin-error">${esc(errorMsg)}</div>` : ""}
        <button class="pixel-btn primary" id="debugPinSubmit">UNLOCK DEBUG MENU</button>
      </div>`;
    const pinInput = $("debugPinInput");
    const submit = () => {
      if ((pinInput?.value || "").trim() === DEBUG_PIN) {
        debugUnlocked = true;
        sound.play("rankup");
        renderDebugMenu();
      } else {
        sound.play("warn");
        renderDebugMenu("Wrong PIN. Try again.");
      }
    };
    $("debugPinSubmit").onclick = submit;
    pinInput?.addEventListener("keydown", ev => {
      if (ev.key === "Enter") submit();
    });
    setTimeout(() => pinInput?.focus(), 40);
    return;
  }

  const constEntries = Object.entries(DEBUG_CONSTANTS);
  body.innerHTML = `
    <div class="debug-panel">
      <section class="debug-section">
        <h3>Live Balance Constants</h3>
        <div class="debug-grid">
          ${constEntries
            .map(
              ([k, v]) => `
            <label class="debug-row">
              <span>${esc(k)}</span>
              <input class="debug-num-input num" type="number" step="0.1" data-debug-const="${esc(k)}" value="${v}">
            </label>`
            )
            .join("")}
        </div>
        <div class="debug-quick-actions">
          <button class="pixel-btn small" id="debugApplyConsts">APPLY CONSTANTS</button>
          <button class="pixel-btn danger small" id="debugResetConsts">RESET DEFAULTS</button>
        </div>
      </section>
      ${
        state
          ? `<section class="debug-section">
              <h3>Live Run State (Day ${state.day})</h3>
              <div class="debug-grid">
                <label class="debug-row"><span>Cash (RM)</span><input class="debug-num-input num" id="dbgCash" type="number" value="${Math.round(state.cash)}"></label>
                <label class="debug-row"><span>Savings (RM)</span><input class="debug-num-input num" id="dbgSavings" type="number" value="${Math.round(state.savings)}"></label>
                <label class="debug-row"><span>Debt (RM)</span><input class="debug-num-input num" id="dbgDebt" type="number" value="${Math.round(state.debt)}"></label>
                <label class="debug-row"><span>Energy</span><input class="debug-num-input num" id="dbgEnergy" type="number" value="${Math.round(state.stats.energy)}"></label>
                <label class="debug-row"><span>Stress</span><input class="debug-num-input num" id="dbgStress" type="number" value="${Math.round(state.stats.stress)}"></label>
                <label class="debug-row"><span>Health</span><input class="debug-num-input num" id="dbgHealth" type="number" value="${Math.round(state.stats.health)}"></label>
                <label class="debug-row"><span>Day</span><input class="debug-num-input num" id="dbgDay" type="number" value="${state.day}"></label>
                <label class="debug-row"><span>Career XP</span><input class="debug-num-input num" id="dbgXp" type="number" value="${Math.round(state.careerXP)}"></label>
              </div>
              <div class="debug-quick-actions">
                <button class="pixel-btn primary small" id="debugApplyState">APPLY STATE PATCH</button>
                <button class="pixel-btn small" id="debugAddCash">+RM5,000 Cash</button>
                <button class="pixel-btn small" id="debugFullEnergy">Full Energy / 0 Stress</button>
              </div>
            </section>`
          : `<p class="muted-note">Start or load a run to edit live state fields.</p>`
      }
    </div>`;

  $("debugApplyConsts").onclick = () => {
    body.querySelectorAll("[data-debug-const]").forEach(inp => {
      applyDebugOverride(inp.dataset.debugConst, inp.value);
    });
    toast("Debug Constants Updated", "Live balance multipliers applied.", "good");
    if (state) render();
  };
  $("debugResetConsts").onclick = () => {
    resetDebugConstants();
    renderDebugMenu();
    toast("Debug Constants Reset", "Back to default balance.", "good");
    if (state) render();
  };
  if (state && $("debugApplyState")) {
    $("debugApplyState").onclick = () => {
      applyDebugStatePatch(state, {
        cash: Number($("dbgCash").value),
        savings: Number($("dbgSavings").value),
        debt: Number($("dbgDebt").value),
        energy: Number($("dbgEnergy").value),
        stress: Number($("dbgStress").value),
        health: Number($("dbgHealth").value),
        day: Number($("dbgDay").value),
        careerXP: Number($("dbgXp").value)
      });
      render();
      renderDebugMenu();
      toast("State Patched", "Live run values updated.", "good");
    };
    $("debugAddCash").onclick = () => {
      applyDebugStatePatch(state, { cash: state.cash + 5000 });
      render();
      renderDebugMenu();
    };
    $("debugFullEnergy").onclick = () => {
      applyDebugStatePatch(state, { energy: state.maxEnergy, stress: 0, health: 100 });
      render();
      renderDebugMenu();
    };
  }
}

$("newGameBtn").onclick = () => {
  selectedCharacter = "aina";
  selectedMode = "standard";
  selectedSlot = [1, 2, 3].find(x => !getSlot(x)) || 1;
  $("nameInput").value = "Aina";
  renderSetup();
  openOverlay("setupOverlay");
};
$("loadBtn").onclick = () => {
  renderLoadSlots();
  openOverlay("loadOverlay");
};
$("howBtn").onclick = () => openOverlay("helpOverlay");
if ($("collectionBtn")) $("collectionBtn").onclick = openCollectionModal;
if ($("confidantsBtn")) $("confidantsBtn").onclick = openConfidantsDrawer;
$("helpBtn").onclick = () => openOverlay("helpOverlay");
$("effectsHelp").onclick = explainEffects;
$("careerBtn").onclick = openCareerDrawer;
$("identityCareerTrigger").onclick = openCareerDrawer;
if ($("vitalsStatsLink")) $("vitalsStatsLink").onclick = openCareerDrawer;
$("phoneBtn").onclick = openPhoneInbox;
if ($("openPhoneFromAsks")) $("openPhoneFromAsks").onclick = openPhoneInbox;
$("soundBtn").onclick = () => {
  sound.toggle();
  updateSoundBtn();
};
$("beginBtn").onclick = () => {
  state = createNewState(
    selectedCharacter,
    selectedMode,
    $("nameInput").value.trim() || CHARACTERS.find(x => x.id === selectedCharacter).name,
    selectedSlot,
    selectedTrait
  );
  rollDailyIntents(state, directorHooks());
  enterGame();
  renderIntro();
  save();
};
$("introContinue").onclick = () => {
  closeOverlay("introOverlay");
  toast("Monday · Day 1", "Pei Shan just texted you! Check 💬 Messages.", "good");
};
$("activityContinue").onclick = () => {
  closeOverlay("activityOverlay");
  const next = pendingAfterActivity;
  pendingAfterActivity = null;
  state.activityReceipt = null;
  save();
  if (next) next();
};
$("bankAmount").oninput = () => {
  delete $("bankAmount").dataset.max;
  $("bankAmount").placeholder = "";
  syncBankQuickChips();
};
$("menuBtn").onclick = () => openOverlay("pauseOverlay");
$("goHomeBtn").onclick = () => openLocation("home");
$("pauseHelpBtn").onclick = () => {
  closeOverlay("pauseOverlay");
  openOverlay("helpOverlay");
};
if ($("pauseDebugBtn")) {
  $("pauseDebugBtn").onclick = () => {
    closeOverlay("pauseOverlay");
    openDebugMenu();
  };
}
if ($("menuDebugBtn")) {
  $("menuDebugBtn").onclick = () => openDebugMenu();
}
if (typeof document !== "undefined") {
  document.addEventListener("keydown", ev => {
    if (ev.ctrlKey && ev.shiftKey && (ev.key === "D" || ev.key === "d")) {
      ev.preventDefault();
      openDebugMenu();
    }
  });
}
$("resetRequestBtn").onclick = () => {
  closeOverlay("pauseOverlay");
  openOverlay("resetOverlay");
};
$("resetConfirmBtn").onclick = () => {
  if (state) localStorage.removeItem(slotKey(state.slot));
  state = null;
  closeAll();
  showMenu();
  toast("Slot cleared", "Save slot reset cleanly.", "bad");
};
$("mainMenuBtn").onclick = showMenu;

if (typeof window !== "undefined") window.addEventListener("resize", centreMobileMap);
preloadAssets();
updateSoundBtn();
updateSaveUI();
showMenu();
centreMobileMap();
