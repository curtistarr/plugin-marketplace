import { expect, test } from 'claude-code/testing'

import { isOwnPrompt, marksFrom } from '../hooks/register'

const ROWS = [
  { role: 'user', text: 'could you give me an example of what the skill looks like?', toolUses: [], uuid: 'u1' },
  { role: 'assistant', text: 'These are examples to read and adapt.', toolUses: [], uuid: 'a1' },
  { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 't1', text: 'ok' }], uuid: 'r1' },
  { role: 'user', text: '<task-notification>done</task-notification>', toolUses: [], uuid: 'n1' },
  { role: 'user', text: 'now write it', toolUses: [], uuid: 'u2' },
] as const

// The mod reads the transcript back once the start has settled, unawaited.
const { setTimeout } = globalThis as unknown as { setTimeout: (run: () => void, ms: number) => void }
const settle = () => new Promise<void>(resolve => setTimeout(resolve, 50))

const BAND = {
  plugin: 'prompt-rail',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'terminal',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 135,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
  viewport: { columns: 140, rows: 40 },
} as const

test('only prompts the person typed become marks, each with the reply after it', () => {
  const marks = marksFrom(ROWS as never)

  expect(marks.map(mark => mark.id)).toEqual(['u1', 'u2'])
  expect(marks[0]?.reply).toBe('These are examples to read and adapt.')
  expect(marks[1]?.reply).toBe('')
  expect(isOwnPrompt(ROWS[3] as never)).toBe(false)
})

test('each prompt is a mark to press, with a preview of its prompt and reply', async ($, on) => {
  on('session.messages', () => ({ value: ROWS }) as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await settle()

  const ui = await $.ui.mount(BAND)
  expect(await ui.findAll({ type: 'Button' })).toHaveLength(2)
  expect(await ui.find({ key: 'jump-1' })).toBeTruthy()
  // The previews are in the tree, hidden until the surface shows one on hover.
  expect(await ui.find({ type: 'Text', text: /could you give me/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /examples to read/ })).toBeTruthy()
  await ui.unmount()
})

test('with no prompts yet the band is left to the engine', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Button' })).toBeFalsy()
  await ui.unmount()
})
