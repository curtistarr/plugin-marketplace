# prompt-rail

Adds a strip above the Claude Code prompt with a mark for each prompt you sent. Use it to jump back to an earlier prompt in a long conversation.

```
      could you give me an example of what the… → These are examples…
                         ── ── ── ━━ ──
```

- **Hover** a mark to see the prompt and the start of Claude's reply on the row above the marks.
- **Click** a mark to scroll the transcript to that prompt.

The marks are centred, and the latest prompt's mark is brighter. When there are more prompts than fit, the strip shows the newest ones, with `…` before them.

Only prompts you typed, or sent from a phone or the web, get a mark. Tool results, task notifications and skill instructions are left out.

The strip hides while a survey is showing and while you are viewing an agent's transcript. Collapse the band above the prompt (ctrl+x ctrl+a) to hide it.

## Install

```
/plugin marketplace add curtistarr/plugin-marketplace
/plugin install prompt-rail@curtis-plugin-marketplace
```

## Development

```
claude plugin validate plugins/prompt-rail
claude plugin test plugins/prompt-rail
claude --plugin-dir plugins/prompt-rail
```
