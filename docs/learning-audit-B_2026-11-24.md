# Learning audit B (machine): can the day be won without understanding? (2026-11-24, night)

Run by the checker helper on a frozen static build of the open valley (the state after "Round 5, slice 4": deeds not cards, the light rule, free torch and mirror, Grandfather's glove, the cat). Headless, 1366x768 and 1920x1080. Scripts: `tools/play-open-day.mjs` (routes 1-8), `qa/learning-audit/audit-play.mjs` (MODE=guess), `qa/learning-audit/audit-hints.mjs` (new).

## Part 1: the cheaters
| Player | Wins the day? | Ideas at the end |
|---|---|---|
| Reads every card, film and villager line, does no deed (route 5) | No: the gate stays closed, the day ends at 14:20 with the mirrors asleep | all five "seen", none "held" |
| Guesses the first option everywhere (MODE=guess) | No: stopped at the ledge at 11:25, Thor says the mirrors are not open, 0 sends | four "seen", none "held" |
| Takes every hint and "show me" (new) | No: 11:45, square not lit | three "seen", none "held" |
All routes 1-8: 323 of 323 checks passed at both sizes, no console errors; the linear game reaches its end.

Findings from the hint-taker, sent to the builder as fixes: (1) the idle hint sent her to the plumber for "light travels straight" more than 20 times without the idea ever being gained: a child who follows hints can loop (hint ladder must escalate and never repeat a followed hint); (2) the per-deed help log in the profile was empty; (3) the cat at the mirror's spot is about 20 px high, too small to notice.

## Part 2: the transfer test (from the light-jobs builder's own run; a clean re-run is still owed)
The workshop's solving mirror angle, copied into the cafe, lands on the counter, not the board. A bot that applies the rule (turn the mirror to the bisecting angle) solves the cafe in 1 move. A bot that turns at random solved 0 of 20 seeds within 3 moves and 5 of 20 within 30 moves (at moves 9, 12, 12, 22, 26).

## Reading
The game can no longer be won by reading, by guessing or by leaning on hints, and the second light job needs the rule or a long patient search. What this does not show: that a real child understands. That is audit C (Nitzan, children).
