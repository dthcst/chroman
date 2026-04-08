# Reddit post draft - CHROMAN

**Subreddits objetivo**: r/ClaudeAI (primario), r/LocalLLaMA (secundario), r/ChatGPTCoding (terciario)
**Hora óptima**: martes-jueves 14:00-17:00 CET (08:00-11:00 EST)
**Tono**: técnico, neutral, "complemento no reemplazo"

---

## Versión A — r/ClaudeAI (principal)

**Title**: A Playwright-based supplement for Chrome MCP that keeps the DOM out of the LLM context

**Body**:

If you're using Claude Code with the official Chrome MCP and hitting the token cap on the MAX plan more often than expected, the architecture is probably the reason rather than your usage pattern.

Chrome MCP pipes the DOM, the accessibility tree and a screenshot into the model context on every interaction. For a snapshot of an authenticated Shopify admin page that translates to roughly 40-80k tokens. Per click. Multiply by a normal afternoon of e-commerce work and the cap evaporates.

There is a simple architectural fix that works as a supplement (not a replacement) for the cases where full DOM-in-context isn't actually needed:

1. Run a real Chromium locally via Playwright
2. Write HTML and PNG to local disk (cache dir)
3. Return only a small JSON to the model with file paths and minimal metadata
4. Let the model decide when to actually open the cached HTML using normal file tools

The model only pays for the deep inspection when it actively decides to do it. For navigation, clicks, fills and confirmations, the cost drops one to two orders of magnitude.

Measured ratio on a real Shopify admin snapshot: ~700×. The same operation that cost 40-80k tokens via Chrome MCP cost ~60 tokens via the wrapper. HTML on disk: 463 KB. Tokens consumed by the model for the same task: 60.

Caveats worth knowing before trying this approach:

- Anti-bot detection. Sites with aggressive challenges (Cloudflare interstitials, hCaptcha) need a stealth plugin on top of Playwright. Without it, headless Chromium gets walled.
- Persistent profiles. Auth is done once per platform via a visible Chromium window, then the profile cookies live in a local directory and survive across runs.
- Not for exploratory work. If you want to "see what's on a page", a visible browser is still better. This pattern shines for scripted, repeatable operations where the model already knows what it's looking for.

Reference implementation lives at github.com/dthcst/chroman (PowerShell wrapper + Node + Playwright + stealth, MIT). Four commands: snapshot, click, fill, auth. Built as a one-night fix after hitting the cap twice in a single day.

Writeup with the reasoning, the trade-offs and the measured ratios:
https://ai.costa-da-morte.com/chrome-mcp-token-tax.html

Curious whether others have hit the same wall and what patterns ended up working. The pattern is generic and would apply to any agentic browser tool that defaults to dumping the entire DOM into context.

---

## Versión B — r/LocalLLaMA (más técnica)

**Title**: Pattern: keep the DOM out of LLM context by writing it to disk and returning a 60-token JSON

**Body**:

Sharing a generic architectural pattern for agentic browser tools that tend to burn context.

Problem: the standard approach (Chrome MCP and similar) loads the rendered DOM, the a11y tree and a screenshot into the model context for every interaction. For real-world admin panels (Shopify, Meta Business, GA4) this is 40-80k tokens per snapshot, before any actual reasoning happens.

Pattern:
- Browser runs out-of-process (Playwright + stealth in this case)
- All payload (HTML, PNG, metadata) written to a local cache directory
- Tool returns only `{ok, title, finalUrl, htmlPath, pngPath, htmlBytes}` to the model
- Model reads the file deliberately when (and only when) it needs to inspect content
- Persistent profiles per platform so authentication is amortized

Measured cost on a real authenticated Shopify admin snapshot: ~60 tokens to the model versus 40-80k with the standard MCP. Ratio is roughly 700×.

Trade-off is real: if the agent ends every operation with "now load the full DOM", the savings collapse. So this pattern needs the agent to be disciplined about lazy reads. Works well for navigation, clicks, fills and state confirmations. Not a fit for free-form exploration.

Open source reference impl with the four primitives (snapshot, click, fill, auth) at github.com/dthcst/chroman.

Writeup: https://ai.costa-da-morte.com/chrome-mcp-token-tax.html

The pattern itself is the interesting part, the implementation is intentionally minimal (~300 LoC across four scripts).

---

## Notas

- NO mencionar "I built" en ningún lado
- NO atacar a Anthropic directamente, posicionar como "complemento" técnico
- Linkear blog post + repo GitHub (mañana lo subimos)
- Si baja al fondo: no insistir, dejar correr
- Cross-link a fregonator solo si hay comentario natural
- Responder a comentarios técnicos rápido las primeras 2h
