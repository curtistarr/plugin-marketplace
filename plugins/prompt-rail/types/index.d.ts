/** One of the person's prompts, as the rail marks it. */
export type Mark = {
  /** The prompt row's message id: what `$.ui.scroll` takes. */
  id: string
  /** The prompt's text. */
  prompt: string
  /** The opening words of the reply to it; '' before one arrives. */
  reply: string
}

declare module 'claude-code' {
  interface PluginState {
    'prompt-rail': { marks: Shaped<Mark[]> }
  }
}
