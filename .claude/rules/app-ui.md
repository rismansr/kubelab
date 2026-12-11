---
paths:
  - "dist/app.js"
  - "dist/ux.js"
  - "dist/concepts.js"
  - "dist/style.css"
  - "dist/index.html"
---

# App UI rules

- Progress is `localStorage['kube.study.v1']`, read only through `loadState()`/`cleanState()` and written through `persist()` (`ux.js`). Preferences use separate `kube.ui.*` keys:
  `rail` (sidebar collapsed to an icon rail above 750px), `theme` (`light` or `dark`, defaults to the OS setting), `labReady` (`1` once the visitor confirmed a lab cluster before a quick mock),
  `lastLesson`, `lastStudy`, `openDomains`, `lastBackup`. A damaged copy of progress is kept in `kube.study.v1.bak`.
- Escape with `esc()` every string that is not a literal in the source before it goes into an HTML string.
- Every new colour is a `var(--...)` token. Check dark and light: the smoke test asserts the light theme has its own colours and the header a background; axe must stay at 0 violations in both.
- Navigation is LEARN (Cluster concepts, Lessons), REFERENCE (Commands, YAML examples) and PRACTISE (Practice lab, Mock exams).
  The Full mock exam page (`#full-exam`) belongs to Mock exams: it keeps that item selected and is not in the menu or the More sheet.
- Under 750px the sidebar is replaced by a bottom tab bar (`#tabbar`) plus a "More" sheet listing the seven menu pages. Test 375px as well as desktop.
- Search (`/` or the header button) is `searchPage()` in `ux.js`: lessons, commands, YAML, concepts, pages and mock tasks, with the `SYN` synonym map.
  The Lessons filter, Commands search and YAML filter share its matcher (`qtok`/`matchAll`). When a curriculum term finds nothing, add a synonym to `SYN`.
- Commands, YAML examples and Practice lab (setup tab and tasks tab each have their own list) get an "On this page" panel built from headings marked `data-toc` (`tocLayout`/`buildToc` in `app.js`).
  A new section on those pages needs an `h2` (or `data-toc`) to appear in it.
- The Cluster concepts page (`dist/concepts.js`, hash `#how-it-works` kept for old links) links to lessons by their default title.
  `check-invariants.js` fails if a title is renamed or a flow step names a part that is not on the diagram.
- Keyboard and focus: after navigation focus must land on the page heading (there is a skip link); controls need an accessible name that contains their visible text.
