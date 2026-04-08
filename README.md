# CHROMAN

**Chrome automation layer for Claude Code - keeps DOM and screenshots OUT of the LLM context.**

Drop-in replacement patterns for Chrome MCP, built because the official Chrome MCP burns 20.000-50.000 tokens per browser interaction, making the Claude MAX plan infeasible for daily browser-heavy work.

CHROMAN moves all the expensive work (HTML, screenshots, DOM trees) to local disk. The LLM only receives a minimal JSON response (~50-100 tokens per operation).

## Why

When you pay for Claude MAX and hit the token cap twice in a single day because Chrome MCP pipes every screenshot and DOM snapshot into context, the tooling isn't the problem. The architecture is.

CHROMAN is the architecture response: real Chromium running locally via Playwright, snapshots saved to disk, LLM only sees URLs and minimal metadata.

Born out of frustration. Built in one night.

## Architecture

```
Claude Code (CTO) -> chroman.ps1 -> Node + Playwright -> Chromium (local)
                                              |
                                              v
                                    CHROMAN_CACHE/ (HTML + PNG on disk)
                                              |
                                              v
                          JSON response (~50 tokens) -> back to LLM
```

The LLM never sees the HTML. It sees a file path. If it needs to inspect content, it reads the file deliberately using normal file tools (which are prompt-cached efficiently by Claude Code).

## Install

```bash
cd _APPS/_CHROMAN
npm install
npx playwright install chromium
```

## Commands

### snapshot
Take a snapshot (HTML + PNG) of a URL.
```
./chroman.ps1 snapshot <url> [--profile=name] [--wait=ms]
```
Response:
```json
{"ok":true,"title":"...","finalUrl":"...","htmlPath":"...","pngPath":"...","htmlBytes":12345}
```

### click
Navigate to URL, click a selector, capture post-click state.
```
./chroman.ps1 click <url> <selector> [--profile=name] [--wait=ms]
```

### fill
Fill an input/textarea, optionally submit via another selector.
```
./chroman.ps1 fill <url> <selector> <value> [--submit=selector] [--profile=name]
```

### auth
Open a visible Chromium window with a persistent profile. Login manually, close the window, profile saved. Subsequent commands use `--profile=name` to reuse the session.
```
./chroman.ps1 auth <profile-name> [start-url]
```

Example:
```
./chroman.ps1 auth shopify https://admin.shopify.com/store/costadamorte-deathcoast
# Login manually, close window
./chroman.ps1 snapshot https://admin.shopify.com/store/costadamorte-deathcoast/products --profile=shopify
```

## Why this is cheap

| Operation | Chrome MCP | CHROMAN | Ratio |
|---|---|---|---|
| Open page and "see what's there" | ~40.000 tok | ~50 tok | 800x |
| Click button | ~30.000 tok | ~50 tok | 600x |
| Fill form + submit | ~50.000 tok | ~100 tok | 500x |
| Full list scrape | ~100.000 tok | ~500 tok (+1K if CTO reads file) | 70-200x |

The tradeoff: CTO must be disciplined about when to actually read the cached HTML. If every operation ends with "now let me inspect the full HTML", the savings drop. But for navigation, clicks, and simple confirmations, CHROMAN is 1-2 orders of magnitude cheaper.

## Not a silver bullet

- **Anti-bot detection**: sites that aggressively detect automation (Cloudflare challenges, hCaptcha) may need `playwright-extra` + stealth plugin. Not included by default.
- **Selector maintenance**: when Shopify, Meta, Google change their DOM, selectors break. Same issue CCD has indirectly.
- **Not for exploratory work**: CHROMAN shines for scripted, repeatable operations. For "let me explore what's on this page", a visible browser is still better.

## Author

DTHCST / CudtreMan (@dthcst). Built in one session because the alternative was rationing browser operations on a paid plan. If it saves you tokens too, star the repo and send feedback.

## License

MIT. Use it, fork it, improve it. Especially if you work for Anthropic and want to understand why your paying MAX users are burning cap.
