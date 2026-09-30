# V0.3.5 — Balance & Clarity

Stage 3: implemented and tested locally on 30 September 2026. Nothing committed, pushed or deployed. The initial working tree was clean on main at C:\GitHub\Adulting-Life-Sim-RPG.

## Scope and behaviour

Required scope follows ROADMAP.md Sections 3–4: shared repetition rules; recruiter balance; role-based rotating social dialogue and relationship stages; work formulas; Wallet income/cost clarity; two nighttime Home choices; existing stat effects and version/documentation updates. Small clarity improvements include fractional result chips and stronger disabled-card contrast. V0.4 onward, new frameworks, art, and deployment are deferred.

- Normal shift, overtime and side hustle retain their daily limits. Lunch, dates, individual courses, calls and movie/game nights each have a daily limit. Recruiter coffee has a seven-day cooldown. Locks explain their reason and cooldown.
- Relax and Sit in the Park independently grant full, 50%, then 25% rewards per calendar day; time and costs do not change.
- Recruiter coffee costs RM25 and two hours for base Bonds +4, Skill +1, Stress +1 and Career XP +2. Existing mode, trait, mood and burnout modifiers remain.
- Three rotating outcomes exist for lunch, recruiter coffee, dates and both nighttime activities. First date changes Single to Seeing Someone; the third changes it to Dating. Titles reflect the stage.
- Aina/Hakim pay is base × mode reward. Mei projects use a 0.85–1.15 multiplier. Overtime/rush work pays base ÷ 8 × 1.5 × 6 × mode reward, with Mei's same variance. Results display the calculation and fractional stat changes.
- Wallet shows base pay, mode-adjusted expected normal/overtime income (ranges for Mei), daily living cost and active monthly premiums.
- Call a Friend starts 6 PM–1 AM (end exclusive), one hour, once per day, Energy −3, Bonds +4 and Stress −3. Movie or Game Night starts 7 PM–midnight, two hours, once per day, Energy +6, Happiness +6 and Stress −4. These are start windows; actions may finish after midnight.
- Stress 60 warns. Existing Stress 80 burnout and Stress 100 forced crash remain. Effects/action cards show thresholds, promotion/job-search formulas, and date unlocks.

## Save decisions

Save version 3 and adulting-life-v03-slot-1 through slot-3 stay unchanged. dailyPay, flat raises, career progress, event history and pending outcomes remain intact. rulesVersion is 5.

New actionUsage stores each governed action's last starting day and count that day. Midnight-spanning actions belong to their starting calendar day. Legacy lastShiftDay, lastOvertimeDay and lastSideHustleDay seed restrictions and remain maintained. Old saves have no reliable timestamps for other actions, so these begin available; newly recorded rules survive reload.

New dateCount defaults from historical date action counts, with at least three for legacy Dating and one for Seeing Someone. This preserves existing relationship status without resetting a partner to Single. New Single saves start at zero. Values and usage entries receive compatible normalisation.

## Verification results

- node --check dist/game.js: passed, exit 0.
- node --check scripts/serve.mjs: passed, exit 0.
- node tests/game-smoke.cjs: game-smoke: all assertions passed, exit 0.
- git diff --check: passed after removing whitespace introduced in the roadmap status lines.
- Original regression tests remain; the event fixture now accounts for salaried work no longer consuming a variance roll, and the visible version assertion is V0.3.5.
- New tests cover every social/course daily limit, prevented repeated costs, recruiter day 7/8 boundaries, XP and burnout modifiers, independent diminishing returns, migrated missing fields and existing Dating status, reload persistence, all four difficulty pay formulas, both work types for all characters, Mei range boundaries, Wallet values, date progression/dialogue rotation, nighttime windows and limits, midnight behaviour, and Stress 60/80 with existing Stress 100 coverage.
- Eight-day automated activity/save/reload loops pass for Aina, Hakim and Mei, using recruiter coffee on days 1 and 8.
- Local server at http://127.0.0.1:5173/ serves the updated source. An existing server already occupied that port; it was reused without changing origin.
- Browser checked at 1366×768 desktop and 390×844 portrait mobile. Wallet labels/values are readable at 12px, document scrolling reaches the sidebar, mobile content has no horizontal document overflow, and long Home modals/activity actions remain reachable by scrolling.
- Disposable browser save: slot 3, V035 Test (initially all slots empty). Verified menu, start, fixed shift calculation, recruiter cooldown, lunch lock and dialogue, both nighttime results and Home return, real reload/load with preserved locks, hourly overtime and separately named living costs. A random dental event triggered and completed correctly. No browser warnings/errors captured.
- Mobile screenshot is stored outside the repository in the chat visualization directory. Temporary viewport override is reset after checks.

## Remaining issues and limits

No blocking defect was observed in the tested flows. Broader human playtesting across all characters/modes and long campaigns remains advisable; the eight-day automated loops intentionally use quiet event rolls and do not replace that assessment. Real browser testing used Aina; Hakim and Mei formulas/limits/migrations were exercised by the automated suite. The disposable V035 Test save remains in this Codex browser profile; no existing player slots were overwritten.

npm is unavailable in this shell, so the equivalent required direct Node commands were used. No dependency installation or build is needed. Historical ignored migration reports/hash manifest remain absent. V0.4 systems and Life/TPD activation remain deferred.

## Files changed

AGENTS.md, README.md, GAME_SPEC.md, BACKLOG.md, ROADMAP.md, V035_IMPLEMENTATION.md, dist/game.js, dist/index.html, dist/styles.css, package.json, scripts/serve.mjs, tests/game-smoke.cjs. Art/Voice guides and hosting configuration are unchanged. Implementation files remain uncommitted; use git status --short to inspect.
