---
name: verify-ui
description: Verify a KubeLab UI or exam change before pushing: invariants, the 131-check Playwright smoke test, axe in both themes, and optional Firefox/WebKit/Lighthouse passes. Use after editing dist/ or docs/verification/.
---

# Verify a KubeLab change

Run from the repo root. Everything here is read-only except the temporary web server.

## 1. Always

```bash
node docs/verification/check-invariants.js | grep -v '^PASS' ; echo "invariants rc=${PIPESTATUS[0]}"   # no output lines = all passed
python3 -m http.server 8099 --bind 127.0.0.1 --directory dist >/dev/null 2>&1 & SRV=$!
(cd docs/verification && node ui-smoke.js > /tmp/smoke.txt 2>&1; echo "smoke rc=$?"); kill $SRV
grep -c '^PASS' /tmp/smoke.txt; grep '^FAIL' /tmp/smoke.txt
```

Green means: invariants silent, `smoke rc=0`, zero `FAIL` lines, and `PASS no console errors` as the last line. Pass count was 131 when this skill was written; it must not drop.
Playwright and Chromium are preinstalled in cloud sessions (`require('playwright')` works from any directory; do not run `playwright install`). Port 8099 busy? Pick another and set `BASE=http://127.0.0.1:<port>`.

On a failure rerun only that part of the flow while you fix it (open `docs/verification/ui-smoke.js`, find the failing message, reproduce it in a scratch Playwright script); run the whole smoke test again once before pushing.

## 2. New behaviour needs a new check

Add `ok(condition, 'what a learner can now do')` lines to `docs/verification/ui-smoke.js` next to related ones. Confirm the new check fails on `git stash`ed code, then passes with the change.
Test the phone layout too (`p.setViewportSize({ width: 375, height: 812 })`) and both themes (`localStorage['kube.ui.theme']` = `light` or `dark`, then reload).

## 3. Accessibility (after any markup or CSS change)

The owner's bar is axe 0 violations in both themes and Lighthouse accessibility 100. `axe-core` is not in the repo; install it outside the repo:

```bash
mkdir -p /home/user/axe && cd /home/user/axe && npm i axe-core
```

Then in a Playwright script: `ctx.addInitScript({ path: '/home/user/axe/node_modules/axe-core/axe.min.js' })`, set `kube.ui.theme`, open each hash page
(`overview, topics, commands, yaml, practice, exams, full-exam, how-it-works, lesson/0-0`), wait for `#app h1, #app h2`, then run `axe.run(document, { runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] })` and print `violations`.
A hex colour in a new CSS rule or `filter` tricks for the light theme will show up here as contrast failures.

## 4. Other browsers and Lighthouse (only when layout, CSS, dialogs or storage code changed)

See [cross-browser.md](cross-browser.md) for Firefox, WebKit and Lighthouse recipes that work in this cloud environment.
Do not claim Safari or iOS was tested: WebKitGTK is not Safari, and a real iPhone has never been tried (WebKit also caps script-written storage after 7 days without a visit).

## 5. Report

State the invariants result, the smoke pass count, and which of axe, Firefox, WebKit and Lighthouse you ran. Say plainly which you skipped.
