# PourLog

A pour-over timer and grind dial-in log for a Chemex and a Timemore C3 ESP. It runs entirely on the phone: no account, no server, works offline.

## Put it on an iPhone

1. In this repo, open **Settings > Pages** and set **Source** to **GitHub Actions**.
2. Open **Actions > Build and deploy** and re-run the latest run. Every push to the default branch deploys after that.
3. Open the Pages address in Safari, tap **Share**, then **Add to Home Screen**.

Install it before logging brews. The Home Screen app keeps its own data, separate from Safari.

## Develop

```sh
npm install
npm run dev
npm test
npm run build
```

The build assumes it is served from `/coffee-timer/`. For a root domain, use `BASE_PATH=/ npm run build`.

## Where things live

| File | What it decides |
| --- | --- |
| `src/lib/grind.ts` | C3 ESP notation: 30 clicks per rotation, 3 per number, so `1.6.2` plus one click is `1.7.0` |
| `src/lib/recipe.ts` | Default recipe, pour schedule, input limits, target window |
| `src/lib/suggest.ts` | The next-brew rules |
| `src/lib/storage.ts` | Validation for saved data and imported backups |
| `src/lib/timer.ts` | Elapsed time from `Date.now()` deltas |

## Next-brew rules

Taste comes first, and drawdown time decides how far to move.

| Result | Suggestion |
| --- | --- |
| Balanced | Change nothing, even outside the window |
| Bitter | 1 click coarser, or 2 if it ran long. Past `1.7.2`, add water instead |
| Bitter but fast | Add a little water |
| Sour | 1 click finer. At `1.6.0`, pour slower instead |
| Sour but slow | Hold the grind, use hotter water, pour evenly |
| Watery | Less water, never below 1:15.5. If it ran fast, 1 click finer |
| Too strong | A little more water |
| Not tasted | Coarser if it ran long, finer if it ran fast |

Any change other than Balanced also turns the final swirl off.
