# KubeLab — CKA workspace

A static, build-free study workspace for the Certified Kubernetes Administrator (CKA) exam:
topic map with mastery tracking, command reference, YAML examples, hands-on practice,
30-minute quick drills and a 20-task / 120-minute self-assessed mock exam.

Everything runs in the browser. Progress is stored in `localStorage` (`kube.study.v1`);
use **Export / Import progress** on the Overview page to back it up or move it between browsers.

## Layout

| Path | Purpose |
| --- | --- |
| `dist/index.html` | App shell |
| `dist/data.js`, `dist/extra.js` | Domains, lessons, YAML manifests, exam guide |
| `dist/exam.js` | Full mock exam: task pool, setup-script generator, grading |
| `dist/local-edits.js` | Migration of lesson/YAML edits saved by older versions |
| `dist/app.js`, `dist/style.css` | UI and styling |
| `dist/_headers` | Security headers served by Cloudflare |
| `wrangler.jsonc` | Cloudflare Workers static-assets config |

## Run locally

```bash
python3 -m http.server 8080 --directory dist
```

## Deploy (Cloudflare Workers static assets)

```bash
npx wrangler deploy
```

Needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the environment.

### Moving progress from another host

`localStorage` is per origin. In the browser console of the old site run
`copy(localStorage['kube.study.v1'])`, save the clipboard as `progress.json`, then use
**Import progress** on the new site.
