# explainify

An agent skill that builds explainer diagrams in a dark technical style: self-contained interactive HTML, with PNG/PDF export.

![Component gallery](skills/explainify/assets/gallery.png)

## Install

### Claude Code

```bash
claude plugin marketplace add iilativpy/explainify
claude plugin install explainify@explainify
```

### GitHub Copilot CLI

```bash
copilot plugin marketplace add iilativpy/explainify
copilot plugin install explainify@explainify
```

### Codex CLI

```bash
codex plugin marketplace add iilativpy/explainify
codex plugin add explainify@explainify
```

Then ask your agent for a diagram, for example: "use explainify to show how a TLS handshake works".

## Requirements

Python 3 builds the pages. The layout check and PNG/PDF export also need [Playwright](https://playwright.dev/python/):

```bash
pip install playwright
```

```bash
playwright install chromium
```

To use an installed browser instead, set `CHROME=/path/to/chrome`.

## Layout

- `skills/explainify/`: the skill (`SKILL.md`, `assets/`, `scripts/`, `examples/`, `tests/`)
- `.claude-plugin/`: plugin manifest and marketplace for Claude Code and Copilot CLI
- `.codex-plugin/`, `.agents/plugins/`: plugin manifest and marketplace for Codex

Run the tests with `python3 skills/explainify/tests/selftest.py`. The wide-font case needs the DejaVu fonts installed.
