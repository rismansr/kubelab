# Cross-browser and Lighthouse recipes (cloud container)

Only Chromium is preinstalled (`/opt/pw-browsers`). Work in a scratch directory outside the repo, e.g. `/home/user/xb`. Serve `dist/` on localhost first (`python3 -m http.server 8099 --directory dist`).

## Firefox (puppeteer-core over WebDriver BiDi; no geckodriver)

```bash
mkdir -p /home/user/xb/ff && cd /home/user/xb
curl -sL "https://download.mozilla.org/?product=firefox-latest-ssl&os=linux64&lang=en-US" -o ff.tar.xz && tar -xf ff.tar.xz -C ff   # GitHub release downloads are blocked by the proxy
npm i puppeteer-core
```

Launch with `puppeteer.launch({ browser: 'firefox', executablePath: '/home/user/xb/ff/firefox/firefox', headless: true, protocol: 'webDriverBiDi' })`.
Only `http://localhost` works; the live HTTPS site fails through the proxy. `ff-overflow.js` in this folder checks every page at 1440, 1024 and 390px in both themes for horizontal overflow and the Inter font.

```bash
BASE=http://localhost:8099 FIREFOX=/home/user/xb/ff/firefox/firefox NODE_PATH=/home/user/xb/node_modules node .claude/skills/verify-ui/ff-overflow.js
```

## WebKit (WebKitGTK, not Safari)

```bash
apt-get update && apt-get install -y gir1.2-webkit2-4.1 python3-gi-cairo xvfb
xvfb-run -a /usr/bin/python3.12 your_script.py      # the default python3 lacks `gi`; python3-gi-cairo is needed as well as gir1.2-webkit2-4.1
```

Use `Gtk.OffscreenWindow` + `WebKit2.WebView`, set `localStorage['kube.ui.theme']`, reload, then read `document.documentElement.scrollWidth - innerWidth` through `run_javascript`.
`WebView.get_snapshot` gives PNGs. Past runs (Firefox 162, WebKitGTK 2.52) passed on every page at the three widths.

## Lighthouse

```bash
cd /home/user/xb && npm i lighthouse
CHROME_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome | head -1) \
  npx lighthouse "http://localhost:8099/#overview" --preset=desktop --chrome-flags="--headless=new --no-sandbox" \
  --only-categories=accessibility,performance,best-practices,seo --output=json --output-path=lh.json --quiet
node -e "const r=require('./lh.json');for(const[k,v]of Object.entries(r.categories))console.log(k,Math.round(v.score*100))"
```

Omit `--preset=desktop` for the mobile run. Accessibility was 100 after the token and light-theme rework; treat a drop as a regression.

## Screenshots a person will look at

Use `deviceScaleFactor: 2`; use 1 for screenshots only you inspect. Put files someone should review into `/mnt/project-files/<topic>/`.
