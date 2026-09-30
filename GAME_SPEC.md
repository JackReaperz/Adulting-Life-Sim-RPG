# Adulting : LifeSim RPG — Confirmed Game Spec

## Current release track

- Current local V0.3.6 is Time, Recovery & Readability, built on V0.3.5 Balance & Clarity and the V0.3.4 rules-integrity baseline.
- The game is a browser-based 2D life RPG with three preset characters and three local save slots.
- Campaign lengths are Easy 90 days, Normal 180 days, Hard 270 days, and Realistic 360 days.
- Every normal action consumes time and usually Energy. Consumables restore Energy instantly but can create tolerance or negative effects.
- The simulated 24-hour clock controls opening hours, lighting, normal shifts, and overtime.

## Interface rules

- Persistent functional UI belongs at the top and sides.
- The bottom of the map stays clear of controls and messages.
- Home, Help, and Menu live in the top HUD.
- Temporary notifications appear inside the map at top-left, deduplicate identical messages, and never stack beyond three.
- Major events, reports, and story scenes may use modal windows.
- Modal windows must scroll within the current mobile browser viewport and keep their final action reachable above device safe areas.
- Readability wins over visual density. Condense spacing and labels before reducing font size.
- On desktop, the main game stage aims to fit the live browser height, but document scrolling remains available whenever the sidebar is taller than the viewport. Modals may scroll internally.
- On portrait mobile, map pins remain visible over buildings and match the location cards below the map.
- On portrait mobile, the town map is displayed at 1.5× scale and can be swiped horizontally without detaching its location pins.
- Mobile stats always show their text labels and values; the identity, job, age, and Chapter lines wrap without truncation.
- The clock uses one horizontal line on desktop and mobile, with period, time, and day distinguished by colour and type size.

## Current simulation scope

- Locations: Home, Workplace, College, Gym, Bank, Insurance, Café & Park, Airport.
- Workplace, Gym, Home, Airport and ordinary online banking are available 24 hours. Normal work and overtime depend on time of day.
- Protection currently includes Medical Card and Critical Illness. Life/TPD remains visible as a V0.4 preview and cannot be activated or charge a premium yet.
- Protection states are unavailable, off, pending with days remaining, and active.
- V0.4 may add possessions, romance depth, convenience stores, nightlife, home upgrades, additional NPC systems, and new locations.
- V0.4 also adds named course proficiencies, certifications, and the scene-anchor system for believable character interaction with furniture.
- Later financial versions may add account products, loans, asset insurance, riders, and charts.

## Core-loop rules added in V0.3.3

- Activity results return the player to the current location unless the activity explicitly moves them elsewhere.
- Career Level and Career XP remain visible in the HUD. The first promotion requires 30 XP and the required Skill; each later level adds 10 XP to the promotion requirement.
- Side-hustle income scales from the character's shift pay and is limited to one client job per day.
- Four caffeine doses is the ceiling between main sleeps; caffeine pills count as two doses. Home and café share the allowance.
- Exhaustion locks activities lasting four hours or longer. Burnout locks overtime and side hustles. Low Health locks workouts and overtime.
- Reaching 100 Stress causes a forced one-day burnout crash with Health, Energy, and Happiness consequences.
- Random events declare eligible actions, cooldowns, and maximum occurrences.
- Debt interest remains a 30-day cycle in V0.3.3, but the estimated amount and countdown are visible. Repayment schedules, defaults, and credit consequences stay reserved for the financial-depth release.

## Balance & Clarity in V0.3.5 (historical; superseded where noted below)

- A shared action-usage record enforces daily work/social/course/nighttime limits and a seven-day recruiter cooldown. Rules use the day an activity starts, including actions crossing midnight.
- Relax and Sit in the Park independently grant full, 50%, then 25% rewards each calendar day, with unchanged duration and cost.
- Coffee with Recruiter gives base +4 Bonds, +1 Skill, +1 Stress and +2 Career XP before existing modifiers; it costs RM25 and takes two hours.
- Single becomes Seeing Someone after one date and Dating after three. Existing Dating saves retain partner status. Routine social dialogue rotates without named NPCs.
- Salaried shifts pay base × mode reward; Mei projects vary from 0.85–1.15. Six-hour overtime pays base ÷ 8 × 1.5 × 6 × mode reward, with the same Mei variance. Results explain the calculation.
- Wallet & Profile shows base pay, expected normal/overtime earnings, daily living costs and active monthly protection premiums.
- Call a Friend is available 6 PM–1 AM (end exclusive), once per day: one hour, Energy −3, Bonds +4, Stress −3. Movie or Game Night starts 7 PM–midnight: two hours, once per day, Energy +6, Happiness +6, Stress −4. Existing positive Bonds modifiers apply.
- Active Effects and action cards explain thresholds and career chance formulas. Stress 60 warns; the existing 80/100 burnout consequences remain.
- Save slot keys and version 3 remain unchanged. New actionUsage and dateCount defaults retain legacy work restrictions and pending outcomes.

## Time, Recovery & Readability in V0.3.6

- Active Effects contains short status/consequence cards. Explain holds recovery thresholds, caffeine, relationships and career guidance.
- HUD, stats, Career XP and result stat deltas show whole numbers. Deltas equal rounded after minus rounded before, including events and caps; fractional simulation values are retained in saves.
- Locks use displayed thresholds and explain their actual cause. Shared larger emoji with text cover stats, action costs, Wallet and results. Work results show earned money and time; V0.3.5 pay formulas remain internally unchanged.
- Ordinary online banking is available 24 hours. Café drinks use the same dose/cost/effect rules as Home.
- Midnight and short recovery actions do not reset caffeine. Main sleep recovers Energy first, then applies one provisional 20-Energy crash if more than two doses were used or an older penalty was queued, then resets use. Pills count as two. Warn before a dose that would exceed two; enforce the four-dose allowance.
- An ordinary activity reaching/crossing 3 AM finishes, then forces main sleep until the next 7 AM. Exact 3 AM counts; midnight alone does not. If an overrun finishes after 7 AM, wake at the following day's 7 AM. Multi-day recovery trips/hospital stays and burnout recovery already include rest. Banking follows the ordinary boundary.
- New partners require at least five dates and ten elapsed days since the first date, with a two-calendar-day date cooldown. Existing Dating saves keep their partner and date count. Earlier Seeing Someone progress retains its count and starts a timing clock on migration because earlier saves have no first-date timestamp.
- Displayed Stress 100 triggers one-day burnout recovery, including fractional rounding, events, stories and loaded saves. Recovery resets Stress to 68, caps Energy at 20, and costs 6 Health/5 Happiness. Consequences are stored before Continue.
- Save version 3 and slot keys remain unchanged. Compatible relationship/receipt defaults use rulesVersion 6. Pending events remain intact; activity receipts restore completed results without rerunning the action or consequences.
- Event weights, laptop cost and broad stat balance are unchanged. Findings and deferred V0.4/V0.5/V0.6 scope are recorded in V036_IMPLEMENTATION.md and ROADMAP.md.

## Rules-integrity changes in V0.3.4

- Random outcomes are decided and saved with the completed activity, so reloading cannot erase their consequences.
- A quiet outcome remains in the event pool even when common events reach their occurrence limits; Critical Illness stays a rare risk.
- Life / TPD applications and premiums are unavailable until V0.4 supplies proper disability and benefit triggers.
- Promotions add RM20 shift pay with rising XP requirements. Job changes add RM10 and have a 14-day cooldown.
- Players may complete one normal shift and one overtime block per day. College courses must finish before closing.
- Sleep recovery scales with hours slept, and the next-day caffeine penalty applies after recovery.
- Emergency spending identifies Savings used, Investments sold, and New emergency debt.
- Main goals trigger a completion scene and one-time recovery reward. Mei's buffer target is RM12,000.
- Campaign reports trigger after the final stated day has been played.

## V0.3.3 acceptance rules

- Existing V0.3 save slots continue loading.
- Location art is visible immediately when a location opens.
- Insurance selections return to Insurance so the player can review other products.
- Activity results show separate colour-coded changes.
- Character portraits fit their frames without clipped heads or opaque background squares.
- Story progression contains at least three character-specific beats per character.
- Pending insurance applications do not charge premiums. Premiums begin after coverage becomes active.
- Activity result money changes identify their source, including daily living costs and insurance premiums.
- All eight mobile map buttons retain readable labels without crossing into another row.
- All eight map locations retain visible pins on portrait mobile.
- The desktop game stage fits common laptop and desktop viewports while keeping every sidebar panel reachable on shorter screens.
- Career XP is persistently visible.
- Meeting-cancelled events can follow only normal shifts; repeatable events obey their cooldowns.
- Side hustles no longer outperform normal shifts by several multiples per hour.
