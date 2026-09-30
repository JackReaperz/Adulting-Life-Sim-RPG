# Adulting : LifeSim RPG — Backlog

## V0.3.1 — Complete

- Restore readable UI typography and increase minimum sizes.
- Wrap Chapter text.
- Move Home to the top HUD and remove the bottom map bar.
- Move notifications inside map top-left; deduplicate and cap at three.
- Explain random events during onboarding.
- Replace cropped sprite sheet usage with separate transparent character assets.
- Add simplified sleeping and reusable activity poses.
- Preload and reliably display location art.
- Add interiors for Gym, Bank, Insurance, Café & Park, and Airport.
- Colour-code individual result changes.
- Audit current costs; people-watching is free.
- Keep Insurance open after product actions.
- Show off, unavailable, pending countdown, and active protection states.
- Add three story beats per character.

## V0.3.2 — Complete

- Make every overlay scroll reliably within mobile browser viewports.
- Preserve bottom safe-area room so Continue and confirmation buttons remain reachable.
- Keep the mobile map layout and give all eight location buttons stable two-line labels.
- Anchor the sleeping pose to the bed area at a consistent scale.
- Name each cash change in activity results instead of showing an unexplained total.
- Charge protection premiums only after coverage becomes active.
- Regression-test save migration, work, sleep, banking, insurance, story beats, notifications, and mobile dialog rules.

## V0.3.3 — Complete

- Add numbered emoji map pins so the mobile map remains useful while full location cards sit below it.
- Give locations fictional identities while preserving visible functional categories.
- Show readable stat names and full Chapter wrapping on portrait mobile.
- Fit the desktop game stage to the browser height when possible, with scrolling available whenever a shorter viewport would hide a sidebar panel.
- Compact the portrait-mobile clock into a translucent top-right pill and allow the full job-and-age line to wrap.
- Use a horizontal clock on every screen and a swipeable 1.5× map on portrait mobile.
- Keep players inside their current location after an activity result.
- Show Career Level and Career XP persistently.
- Replace abstract location and action glyphs with readable emoji until the custom pixel-icon pass.
- Rebalance side-hustle income and limit it to one client job per day.
- Replace percentage-heavy Active Effects with flat, visible rules.
- Cap caffeine, lock long actions during exhaustion, and add a forced consequence at 100 Stress.
- Add event contexts, cooldowns, occurrence limits, and history migration.
- Show the next debt-interest date and estimate without prematurely building the full debt system.
- Add bank transaction motion and card feedback.
- Progressively warm optimised location art.
- Hide mismatched character overlays until V0.4 scene anchors and poses exist.

## V0.3.4 — Complete

- Persist post-activity events so refreshing cannot erase consequences.
- Keep Critical Illness rare after common-event limits are reached.
- Pause Life / TPD applications and premiums until V0.4 has real triggers.
- Replace compounding salary percentages with controlled flat progression and cooldowns.
- Enforce believable shift, overtime, and College closing rules.
- Scale sleep recovery by time slept and preserve the caffeine crash.
- Add goal-completion scenes, clearer claim states, emergency-funding feedback, and per-action bank MAX.
- Preserve V0.3 save slots through migration and expand regression coverage.

## V0.3.5 — Balance & Clarity (local implementation)

- Shared daily limits, recruiter cooldown, and recovery diminishing returns.
- Role-based café labels, rotating dialogue, and three-date relationship progression.
- Fixed salary income, bounded freelance variance, hourly overtime and pay calculations.
- Wallet income and recurring costs; two restrained nighttime Home activities.
- Visible stat thresholds, career chances and compatible save defaults.
- Verification and release status are reported separately from commit/push/deployment.

## V0.3.6 — Time, Recovery & Readability (local implementation)

- Short Active Effects with Explain; whole-number stats/XP/results and actual lock reasons.
- Larger consistent icons with text; income/time results without pay arithmetic.
- 24-hour online banking; shared Home/café caffeine allowance, reset by main sleep.
- One provisional 20-Energy caffeine crash after recovery, warnings and persisted result receipts.
- Finish current activity at the 3 AM boundary, then sleep until the next 7 AM.
- New relationships: five dates over ten elapsed days, two-day cooldown; preserve existing partners.
- Fix visible Stress-100 recovery after rounding/events; investigate event repetition, laptop costs and early stat caps without broad rebalance.
- Save/midnight/consequence regressions and desktop/portrait verification; no commit/push/deployment.

## V0.4 — Deferred systems

- Repeated caffeine consequences, selective stat maintenance and debt pressure.
- Broken-laptop state and introductory random-event pacing.
- Home and location progression.
- Relationship benefits, costs and deeper progression belong to V0.5.
- Convenience store, nightlife, bars, clubs, and experimental items.
- Vehicles, property, possessions, and expanded inventory.
- Additional subgoals and longer character arcs.
- Specialised careers, named skill proficiencies and certifications belong to V0.6.
- Scene anchors and perspective-matched poses for beds, desks, counters, exercise zones, and social seating.
- Custom pixel icon set replacing temporary emoji.

## Later financial depth

- Savings and investment product choices.
- Loan applications and repayment schedules.
- Historical charts.
- Medical/CI/Life plan tiers and riders.
- Motor, home, and travel insurance after relevant assets exist.
- Minimum debt payments, due-date consequences, defaults, collections, and credit standing.

## Later chaos systems

- Legal risk, scams, smuggling, contraband, addiction, and reputation.
- Wider event library covering festivals, family crises, robbery, disease, and market cycles.
- Conditional medical emergencies and lasting conditions based on combined Health, Stress, and behaviour risks rather than a single deterministic stat threshold.
