# Adulting : LifeSim RPG

## Development Roadmap and V0.3 Implementation Briefs

**Document status:** V0.3.6 implemented and verified locally; V0.4 onward remains deferred design
**Current implemented version:** V0.3.6 — Time, Recovery & Readability
**Source of truth:** Private GitHub repository `Adulting-Life-Sim-RPG`  
**Primary working copy:** `C:\GitHub\Adulting-Life-Sim-RPG`  
**Deployment rule:** Do not modify or deploy the existing ChatGPT Site unless Jay explicitly requests deployment.

---

## 1. How release status must be described

Every change must be identified as one of these stages. Never describe a design decision as though it already exists in the game.

| Stage | Meaning |
|---|---|
| 1. Design decision | Intended behaviour has been agreed, but no code has changed. |
| 2. Codex implementation request | A copy-paste technical brief has been prepared for Desktop Codex. |
| 3. Implemented and tested | Code has changed locally and the required tests pass. |
| 4. Committed and pushed | The tested change exists in the GitHub repository. |
| 5. Deployed | A specific GitHub version was intentionally published to the live Site. |

At the time this document was created, everything described for V0.3.5 and later is at **Stage 1: Design decision**, except for the V0.3.5 Codex brief in Section 4, which is ready for Stage 2.

**Current V0.3.5 status:** Stage 3 — implemented and tested locally. See `V035_IMPLEMENTATION.md` for behaviour, migration and verification. Commit/push and deployment remain separate, unperformed stages. Historical design findings below are retained.

**Current V0.3.6 status:** Stage 3 — local implementation and verification. See `V036_IMPLEMENTATION.md`. This follow-up supersedes the V0.3.5 date pacing, caffeine reset and presentation rules below; historical Sections 3–4 are retained. No commit, push or deployment.

---

## 2. What V0.3 is meant to prove

V0.3 must prove that the basic daily loop works. A player should understand their situation, choose an activity, spend believable time and resources, receive a proportionate result, and continue without discovering a cheap action that makes the rest of the game pointless.

Testing priority for the remainder of V0.3:

| Area | What must be proven |
|---|---|
| Functionality and integrity | Actions, clocks, limits, saves, location hours, events and consequences work consistently. |
| Gross balance | No low-cost activity dominates work, study, recovery, socialising or money management. |
| Clarity and feedback | Players can see income, expenses, restrictions, calculations and stat consequences. |
| Minimum daily variety | Morning, daytime and nighttime each offer at least one meaningful choice. |
| Deferred depth | Complex careers, relationships, certifications, long-term health, deep debt and expanded world content belong to later versions. |

V0.3 is not the stage for perfect long-campaign balancing. It is the stage for removing obvious exploits, broken rules, misleading labels and invisible calculations.

---

## 3. V0.3.5 design findings and decisions

### 3.1 Repetition limits are inconsistent

Normal shifts, overtime, side hustles, caffeine and supplements have limits, while social activities and courses can be repeated without believable restrictions. A universal one-action-per-day rule would make the game rigid, so V0.3.5 should support three kinds of repetition control:

- **Daily limits** for actions such as normal work, overtime, side hustles, meeting a best friend and dating.
- **Multi-day cooldowns** for unusually valuable actions such as meeting a recruiter.
- **Diminishing returns** for repeatable recovery actions such as Relax and Sit in the Park.

Recommended limits:

| Action | V0.3.5 rule |
|---|---|
| Normal shift | Once per day. Keep current behaviour. |
| Overtime | Once per day. Keep current behaviour. |
| Side hustle | Once per day. Keep current behaviour. |
| Coffee with Recruiter | Once every 7 in-game days. |
| Lunch with Best Friend | Once per day. |
| Date / Partner dinner | Once per day. |
| College courses | Each named course may be completed once per day. Different courses remain possible if time, money and closing hours allow. |
| Relax / Sit in the Park | First use gives full rewards, second use gives 50%, later uses give 25%. Time and costs remain unchanged. |
| Stimulants and supplements | Keep current dose and daily restrictions. |

Disabled actions must state the exact reason and, where relevant, the remaining cooldown.

### 3.2 Coffee with Arvind is a dominant strategy

The current activity awards almost the same Career XP as an eight-hour shift while taking two hours and RM25. For Hakim, his trait increases both activities to nearly the same displayed XP. This makes employment look like an optional hobby.

V0.3.5 decision:

- Rename it **Coffee with Recruiter**.
- Give it a 7-day cooldown.
- Reward approximately **+4 Bonds, +1 Skill, +1 Stress and +2 base Career XP**.
- Keep its two-hour duration and RM25 cost unless testing shows that the cost needs adjustment.
- Career XP must continue to respect character modifiers and burnout penalties.
- The action description must explain that it is an occasional networking opportunity, not substitute employment.

### 3.3 Café actions have numbers but little meaning

Lunch, the park and dating already award sizeable stat changes. The problem is that Bonds and Happiness do not currently create enough visible consequences, so the rewards feel decorative. V0.3.5 should improve repetition rules, labels, dialogue variety and effect explanations. V0.4 will deepen the actual stat-consequence system.

Rename role-based activities:

| Current label | V0.3.5 label |
|---|---|
| Lunch with Farah | Lunch with Best Friend |
| Coffee with Arvind | Coffee with Recruiter |
| Dinner date | Date with App Match, Dinner with Someone You're Seeing, or Dinner with Partner depending on relationship stage |

Remove hard-coded personal names from the action titles and routine dialogue. Add several short rotating dialogue outcomes. Introduce a save-compatible `dateCount` or equivalent progression value so the relationship can move from **Single → Seeing Someone → Dating** rather than resetting to Dating after every meal.

This remains a lightweight relationship loop. Multiple romanceable NPCs, breakups, compatibility and longer relationship stories are V0.5 systems.

### 3.4 Salary and recurring costs are too difficult to understand

The sidebar currently shows cash, savings, investments, debt and net worth but does not show the player's pay. V0.3.5 should make the Wallet/Profile card explain the player's earning power and basic commitments.

Display, without overcrowding mobile:

- Base pay per normal shift.
- Expected normal-shift earnings in the selected difficulty.
- Expected overtime earnings.
- Current daily living cost.
- Active protection premium per month.

The activity result must show a short pay calculation, such as `Base RM170 × Easy 1.25 = RM213`. Mei's variable freelance calculation should display its variance instead of quietly producing a surprising number.

### 3.5 Normal shift and overtime pay use unclear formulas

The current system applies difficulty rewards, character variance and accumulated raises without explaining the calculation. Mei's freelance range of 60–140% is especially wide. Overtime is calculated as 110% of a full shift rather than from an hourly overtime rate.

V0.3.5 pay rules:

- **Aina and Hakim normal shift:** `base shift pay × difficulty reward`. Remove random variance.
- **Mei normal client project:** `base project pay × difficulty reward × random 0.85–1.15`.
- **Overtime/rush work:** `(base shift pay ÷ 8) × 1.5 × 6 hours × difficulty reward`.
- Mei may retain the same 0.85–1.15 freelance variance on rush work.
- Promotions and successful job changes continue to increase the stored base shift pay by their existing flat amounts.
- Every work result must display the calculation and identify any mode or freelance modifier.

The internal save field may remain `dailyPay` if renaming it would create unnecessary migration risk. The player-facing label should say **Base Shift Pay** or **Base Project Pay**.

### 3.6 Nighttime has too few meaningful choices

V0.3.5 should add two small Home activities rather than building an entire nightlife system:

| Activity | Suggested rule |
|---|---|
| Call a Friend | Available from 6 PM until 1 AM, one hour, once per day, small Energy cost, raises Bonds and lowers Stress. |
| Movie or Game Night | Available after 7 PM, two hours, once per day, improves Happiness and Stress with modest recovery. |

The exact numbers should be compared with Relax so these activities provide different purposes rather than becoming renamed copies. Expanded nightlife, more venues and night events belong to V0.8.

### 3.7 Stats are insufficiently visible and impactful

Current stats already affect some systems: Health changes sleep and physical restrictions, Energy locks long actions, Stress creates burnout penalties, Happiness improves social Bonds, Skill affects career actions, and Bonds affect dating and job-search chances. Most of this is either threshold-based or poorly explained.

V0.3.5 should:

- Show exact threshold effects in Active Effects and relevant action descriptions.
- Add a visible warning tier at Stress 60 before full burnout at 80.
- Show how Skill and Bonds influence promotion or job-search chances.
- Make relationship stages and social unlocks visible.
- Avoid adding a collection of hidden percentage modifiers.

V0.4 will perform the deeper consequence pass where low and high stats materially change available choices, recovery, emergencies and longer-term outcomes.

### 3.8 V0.3.5 completion criteria

V0.3.5 is complete when:

- No two-hour social activity produces almost the same career progress as an eight-hour shift.
- Repeat limits, cooldowns and diminishing returns behave consistently and survive save/reload.
- Pay is predictable for salaried characters and moderately variable for Mei.
- Overtime is based on hourly pay and explains its calculation.
- The Wallet shows income and major recurring outflows.
- Dating no longer repeats one hard-coded named person with identical dialogue.
- At least two meaningful nighttime Home choices exist.
- Stat effects and thresholds are visible enough for a player to make informed choices.
- Existing V0.3.4 save slots still load safely.
- Automated tests cover all new limits, formulas and migrated fields.

---

## 4. Copy-paste Desktop Codex implementation request

```text
Work in the existing GitHub repository at:
C:\GitHub\Adulting-Life-Sim-RPG

This task is V0.3.5: Balance & Clarity for Adulting : LifeSim RPG.

Workflow boundaries:
- GitHub is the source of truth.
- Read AGENTS.md and inspect the current repository before editing.
- Check git status first and preserve unrelated user changes.
- Do not access, modify or deploy the existing ChatGPT Site.
- Do not rewrite the application into a new framework.
- Do not commit or push yet. Implement, test and report first.
- Preserve compatibility with existing V0.3.4 local save slots. Add safe defaults for every new field.

Goal:
Remove obvious dominant strategies, make repetition limits consistent, explain salary calculations, improve lightweight café/relationship behaviour, add minimal nighttime choices and expose existing stat consequences.

Required changes:

1. Create reusable action repetition rules rather than scattered one-off checks where practical. Support:
   - daily limits,
   - multi-day cooldowns,
   - diminishing returns.
   Keep current once-per-day limits for normal shift, overtime and side hustle.
   Add these rules:
   - Coffee with Recruiter: 7-day cooldown.
   - Lunch with Best Friend: once per day.
   - Date/partner dinner: once per day.
   - Each named College course: once per day.
   - Relax and Sit in the Park: first use full rewards, second use 50%, later uses 25%; time and costs remain unchanged.
   Every disabled action must display the exact reason and remaining cooldown when applicable.

2. Rebalance the café networking action:
   - Rename Coffee with Arvind to Coffee with Recruiter.
   - Keep two hours and RM25.
   - Reward approximately +4 Bonds, +1 Skill, +1 Stress and +2 base Career XP.
   - Keep character and burnout modifiers working.
   - Update its description so it is clearly an occasional networking opportunity.

3. Update social labels and lightweight relationship progression:
   - Lunch with Farah becomes Lunch with Best Friend.
   - Replace Dinner date with a relationship-aware label: Date with App Match, Dinner with Someone You're Seeing, or Dinner with Partner.
   - Remove hard-coded personal names from routine titles and dialogue.
   - Add several rotating dialogue results.
   - Add a save-compatible dateCount or equivalent and progress Single → Seeing Someone → Dating.
   - Do not build multiple romanceable NPCs, compatibility, breakups or a large relationship system in this patch.

4. Fix and explain work income:
   - Aina and Hakim normal shift = base shift pay × difficulty reward, with no random variance.
   - Mei normal client project = base project pay × difficulty reward × random 0.85–1.15.
   - Overtime/rush work = (base shift pay ÷ 8) × 1.5 × 6 hours × difficulty reward.
   - Mei may retain random 0.85–1.15 variance on rush work.
   - Existing flat raises from promotions and successful job changes remain.
   - Show a concise calculation in the activity result, including difficulty and freelance modifiers.
   - Preserve the internal dailyPay save field if renaming it would create migration risk.

5. Add income and recurring-cost clarity to the existing Wallet/Profile card without harming mobile layout:
   - Base Shift Pay or Base Project Pay.
   - Expected normal-shift income for the current mode; show a range for Mei.
   - Expected overtime/rush income.
   - Current daily living cost.
   - Active protection premium per month.

6. Add two Home nighttime activities:
   - Call a Friend: available 6 PM–1 AM, one hour, once per day, small Energy cost, raises Bonds and lowers Stress.
   - Movie or Game Night: available after 7 PM, two hours, once per day, improves Happiness and lowers Stress with modest recovery.
   Choose restrained values that do not make Relax obsolete. Explain time, Energy and effects in the action cards.

7. Improve stat clarity without building the full V0.4 consequence system:
   - Show exact current threshold effects in Active Effects and relevant action descriptions.
   - Add a visible Stress 60 warning tier before Burned Out at Stress 80.
   - Show how Skill and Bonds affect promotion and job-search chances.
   - Show relationship-stage unlocks clearly.
   - Avoid adding numerous hidden percentage modifiers.

8. Update visible version text and relevant project documentation from V0.3.4 to V0.3.5. Record this release as Balance & Clarity. Do not remove historical V0.3.4 notes.

Testing requirements:
- Extend the existing automated tests rather than replacing them.
- Test daily limits, the 7-day recruiter cooldown and diminishing returns.
- Test that cooldown and relationship fields migrate safely from V0.3.4 saves and persist after reload.
- Test recruiter Career XP against normal shift Career XP.
- Test fixed Aina/Hakim income, Mei's bounded range and the hourly overtime formula.
- Test Wallet income/cost values.
- Test date-stage progression and removal of hard-coded routine names.
- Test nighttime availability and daily limits.
- Test the Stress 60 warning and existing Stress 80/100 consequences.
- Run the full existing test suite plus any relevant syntax/build checks.

Manual verification:
- Check desktop and narrow mobile layouts.
- Confirm all critical Wallet information remains visible and does not require browser zoom.
- Confirm locked actions explain why they are locked.
- Confirm activity results show understandable pay calculations.
- Confirm the player returns to the current location after social and nighttime activities.

When finished, report:
1. Files changed.
2. Behaviour implemented.
3. Save migration decisions.
4. Tests and manual checks run, including exact results.
5. Remaining risks or design questions.
6. Git status.

Stop after implementation and verification. Do not commit, push or deploy until explicitly requested.
```

---

## 4A. V0.3.6 — Time, Recovery & Readability

Follow-up to V0.3.5 playtesting, implemented locally on 30 September 2026:

- Concise status/consequence cards in Active Effects, explanations behind Explain; no formulas, comparison symbols, career calculations or relationship tutorials in those cards.
- Whole-number stats, XP and results; result deltas equal displayed after minus displayed before. Larger consistent icons with text and plain actual-cause locks.
- Work results retain earned money and time, remove pay arithmetic. Existing V0.3.5 work formulas remain.
- Ordinary online banking operates 24 hours; café drinks use shared caffeine rules across locations.
- Caffeine usage resets on main sleep, never midnight or short rests. Main sleep recovery precedes a one-time provisional 20-Energy crash after overuse. Warn before exceeding two doses, retain the four-dose limit, persist sleep results across reload/Continue.
- Agreed 3 AM boundary: allow current activity to finish, then force sleep until the next 7 AM. Exact boundary triggers; ordinary banking follows it. Recovery trips, hospital stays and burnout recovery already include rest. An activity finishing after 7 AM wakes at the following day's 7 AM.
- New relationships require at least five dates over ten elapsed days, with a two-day date cooldown. Preserve existing partner status and recorded progression.
- Fix Stress displayed as 100 with no visible recovery: align rounding and check all stat-changing paths, including events/stories/loaded saves.
- Investigate fresh-campaign laptop/dental repetition, event weights/eligibility, laptop cost against starting income and early stat caps. Repetition is not proof of a deterministic bug. Report causes before broad decay/rebalance.
- Preserve version-3 saves and pending consequences; add regression tests for migration, midnight, thresholds, receipts and recovery. Verify desktop/portrait UI and update docs.

Defer repeated caffeine consequences, selective stat maintenance, debt pressure, broken-laptop state and introductory event pacing to V0.4; relationship benefits/costs/deeper progression to V0.5; specialised career/skill progression to V0.6. No commit, push or deployment requested.

## 5. Version roadmap: V0.4 to V1.0

The roadmap is a scope contract, not a prison. A feature may move if it blocks the current version, but moving it must be an explicit design decision rather than a quiet expansion during coding.

### V0.4 — Consequences and Survival

**Purpose:** Make stats, health, stress, debt and protection meaningfully change the player's life.

**Planned systems:**

- Repeated caffeine consequences and selective stat maintenance, informed by V0.3.6 diagnostics.
- Broken-laptop state and introductory event pacing.
- Clear low, normal and high tiers for each major stat.
- Stress escalation: warning, burnout, forced recovery and medical emergencies at extreme levels.
- Lasting but understandable health effects with recovery requirements.
- Basic debt consequences: minimum obligations, missed-payment consequences, interest timing and emergency debt.
- Proper Medical and Critical Illness claim states, waiting periods and exclusions.
- Decide and implement the actual purpose of Life/TPD before allowing purchase or premiums.
- Clear explanation of how emergencies consume cash, savings, investments and debt.
- Random-event logic that respects current activity, time, health and previous events.

**Testing focus:** Push every stat to its extremes, deliberately miss financial obligations, trigger insured and uninsured emergencies, reload during consequences, and confirm the game explains what happened.

**Exit criteria:** Stats can no longer be ignored, debt creates pressure, protection has observable value, and emergency outcomes remain coherent and save-safe.

### V0.5 — People, Relationships and Character Stories

**Purpose:** Make social choices and the three protagonists feel different without turning the game into a full dating simulator.

**Planned systems:**

- Relationship benefits, costs and deeper progression.
- Relationship stages for friends, family and romantic partners.
- Recurring role-based NPCs with varied dialogue and event chains.
- Social availability, cooldowns, support and conflict.
- Character-specific story arcs with choices and consequences.
- Prevent contradictory story events and excessive repetition.
- More meaningful Bonds and Happiness outcomes.
- Relationship-aware random events and assistance during crises.

**Testing focus:** Play each protagonist socially and antisocially, repeat interactions, change relationship stages, trigger support events and verify that dialogue remembers the current state.

**Exit criteria:** Social actions create progression, each protagonist has a recognisable arc, and repeated interactions no longer feel like a vending machine dispensing Bonds.

### V0.6 — Careers, Skills and Education

**Purpose:** Replace the single broad Skill number with understandable career development and meaningful learning choices.

**Planned systems:**

- Separate proficiencies such as Excel, Power BI, communication, design/sculpting and profession-specific skills.
- Certifications distinct from ordinary skill growth.
- Courses with prerequisites, completion state and practical career uses.
- Career tracks, performance requirements, promotions and job changes.
- Profession-specific work actions and side hustles.
- Clear salary progression and employability feedback.
- Character advantages that create different strategies rather than simple percentage bonuses.

**Testing focus:** Compare courses, attempt jobs without requirements, earn certifications, pursue different career paths and confirm that one skill cannot solve every profession.

**Exit criteria:** Players understand why they are studying something, qualifications unlock specific opportunities, and the three careers play differently.

### V0.7 — Financial Life, Assets and Protection Depth

**Purpose:** Turn money management and protection into a strategic system rather than a set of changing boxes.

**Planned systems:**

- Recurring income and bill calendar.
- Debt schedules, minimum payments, arrears, credit consequences and restructuring options.
- Savings goals, emergency funds and clearer investment risk/reward.
- Deeper insurance/protection comparison, applications, premiums, claims and beneficiaries.
- Possessions and assets such as housing, transport, devices and upgrades.
- Lifestyle costs and meaningful trade-offs between comfort, speed and financial resilience.
- Improved tactile transaction feedback and financial summaries.

**Testing focus:** Run debt-heavy, savings-heavy, investment-heavy and fully protected strategies across multiple difficulty modes. Test missed payments, claims and emergency funding paths.

**Exit criteria:** Financial choices have understandable short- and long-term consequences, and no single money strategy dominates every character and mode.

### V0.8 — World, Locations and Replayability

**Purpose:** Expand what players can do and reduce repetition over longer campaigns.

**Planned systems:**

- Additional daytime and nighttime activities.
- Location progression, upgrades and unlockable services.
- Larger event library with contextual eligibility, cooldowns and mutually exclusive chains.
- Expanded travel and vacation choices.
- More home activities and location-specific interactions.
- Map, signage and icon refinement.
- More goals, subgoals, endings and replay incentives.
- Content distribution across 90-, 180-, 270- and 360-day campaigns.

**Testing focus:** Play long stretches, record repeated events, test every location by time of day, check locked and upgraded states, and look for dead periods where no choice feels worthwhile.

**Exit criteria:** A long campaign does not depend on repeating the same few actions, every location has a reason to exist, and event repetition remains controlled.

### V0.9 — Polish, Accessibility, Performance and Packaging

**Purpose:** Freeze major features and prepare a release candidate that works well outside the development environment.

**Planned systems and work:**

- Full desktop, tablet, portrait-mobile and landscape-mobile layout pass.
- Keyboard support, focus states, readable labels, colour contrast and reduced-motion settings.
- Art loading, compression, preloading and caching improvements.
- Scene anchors and appropriate character poses so characters interact believably with backgrounds.
- Final icon and menu-art upgrade.
- Tutorial, onboarding, help text and feedback polish.
- Save export/import, corruption handling and migration verification.
- Sound and music settings if audio is included.
- Select and test the Windows packaging route, preferably a lightweight wrapper unless the game requires a heavier desktop runtime.
- Prepare a local installable Windows build alongside the browser build.

**Testing focus:** Test on Jay's Surface Pro, desktop PC and mobile devices; test offline/local launching, installation, upgrades, old saves, slow asset loading, narrow screens and keyboard-only operation.

**Exit criteria:** No critical responsive or accessibility blockers, acceptable loading performance, reliable save handling and a reproducible release build.

### V1.0 — Complete First Release

**Purpose:** Deliver the first version that can be handed to ordinary players without explaining which half of the machinery is temporary.

**Release requirements:**

- Three complete and distinct playable protagonists.
- Stable daily loop across every campaign length and difficulty mode.
- Integrated health, stress, relationships, careers, education, money, debt and protection systems.
- Sufficient content for the advertised campaign lengths.
- Complete onboarding, settings, accessibility and save management.
- Browser release and installable Windows release, unless packaging scope is explicitly changed before V0.9.
- Final balancing, credits, fictional-finance disclaimers and release documentation.
- No known save-loss, progression-blocking, payment-calculation or inaccessible-interface bugs.

**Testing focus:** Fresh saves, migrated saves, every protagonist, every difficulty, goal completion, failure/recovery paths, long campaigns, mobile, desktop and packaged Windows builds.

**Exit criteria:** No open release-blocking defects, the intended systems are present rather than represented by placeholders, and the release build can be reproduced from the GitHub repository.

---

## 6. Playtest method for each version

Each playtest report should include:

| Field | Example |
|---|---|
| Version and build | V0.3.5, local Git commit if available |
| Character and mode | Hakim, Easy |
| In-game day and time | Day 6, 8:30 PM |
| Action or screen | Coffee with Recruiter |
| Expected behaviour | Small networking gain with 7-day cooldown |
| Actual behaviour | Received 5 Career XP and could repeat immediately |
| Why it matters | Makes an eight-hour shift strategically pointless |
| Reproduction | Exact clicks needed to repeat it |

For V0.3.5, play approximately seven in-game days with each character and deliberately search for dominant strategies. For later versions, use the testing focus listed under that milestone rather than judging every future system during every build.

---

## 7. Scope-control rule

Before coding any version, copy its planned systems into a version-specific implementation brief and divide them into:

- **Required for this version**
- **Useful if low-risk**
- **Explicitly deferred**

After Codex finishes, compare its report with the required list. A release number changes only after implementation and automated/manual verification. Committing, pushing and deploying remain separate decisions.
