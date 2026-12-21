# Admin pick control, goals markets, odds N/A and Newsroom Trash (2026-12-20)

## How the final pick works
- The AI keeps making its own pick. Its original pick is frozen on the report in the `ai_*` columns and can never be rewritten.
- The pick that is published and tracked is `featured_*`. `pick_source` says `ai` or `admin`.
- Analysis Desk: **Change pick** opens the editor on any analysis waiting for approval, and on any published analysis before kickoff (button **Pick**). **Use AI pick** goes back to the original.
- A published pick can be changed only before kickoff and only while it is unsettled. Each change updates the live pick and the track-record row together and is written to `prediction_corrections` and the audit log.
- Only markets the results engine can settle can be picked: 1X2, Double chance, GG/NG, Over/Under 1.5, Over/Under 2.5. Draw no bet cannot.
- An outcome can only be picked if the analysis holds a probability for it, so the pick, the probabilities and the odds always agree.

## Over/Under 1.5
New analyses carry Over/Under 1.5 next to 2.5 (the model must keep Over 1.5 at or above Over 2.5). Settlement: Over 1.5 wins on 2+ goals, Under 1.5 on 0 or 1. Older analyses have no 1.5 figures; re-run them to add it.
The AI does not choose 1.5 on its own by default, because it would win on probability for almost every match. To allow it, edit `app_settings` key `decision_exclude_markets` and remove `OVER_UNDER_1_5` from the list.

## Odds are optional
Missing bookmaker odds show as **N/A**. They no longer mark an analysis as needing review and never block publishing. With no odds, the prediction status is Neutral instead of Insufficient data.
If there are no verified statistics and no research at all, the engine makes no pick and says so; the administrator can still choose one.

## Newsroom Trash
Delete moves a story to the Trash after a confirmation naming it. Trashed stories are hidden from the News page, search, trending, related stories and the sitemap at once (the status is no longer PUBLISHED). Restore puts it back as it was. Delete forever needs typing DELETE and never touches media files, so images shared with other stories are safe. Public pages may keep a cached copy for up to about a minute.
