Summary: `npx playwright install` removes browser builds of other Playwright versions from the shared cache; on this Mac set `PLAYWRIGHT_SKIP_BROWSER_GC=1` when you install a browser.

On 26 December 2026 the builder ran `npx playwright install chromium` to draw the share card. The installer put
`chromium-1260` into `~/Library/Caches/ms-playwright` and removed `chromium-1248`, `chromium_headless_shell-1248`,
`firefox-1555` and `webkit-2370`, which this session had not made. Both this repository and the Egypt repository pin
Playwright 1.66.1, which uses build 1260, so nothing of the two museums broke; a project on an older Playwright gets
its browsers back with its own `npx playwright install`. The builder reports it to the founder in the recap of the set.

How to apply:
- `PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install <browser>` on a machine that other projects share.
- Before a tool that "installs", read what it removes. A cache outside the repository is not this museum's folder.
