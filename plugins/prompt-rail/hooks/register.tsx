import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionMessage } from 'claude-code'

import type { Mark } from '../types'

// Change a tag when the value's fields change: it declines what an earlier
// version of the mod left in the session, which outlives a reload.
const marksAtom = atom({ plugin: 'prompt-rail', key: 'marks' } as const, [] as Mark[], { shape: 'marks-1' })

// The rows of the transcript read back to find the prompts.
const HISTORY = 4000
// Marks shown at most; older prompts fold into a `…` before them.
const MAX_MARKS = 40
// Each mark: two cells and the gap after it.
const MARK_COLUMNS = 3
// Columns kept clear either side of the marks.
const SIDE_COLUMNS = 4
const REPLY_CHARS = 400

// User rows the person did not type: the engine's wrapped notices, command
// echoes and a skill's loaded instructions.
const MACHINE_PREFIXES = ['<', 'Base directory for this skill', 'Caveat:', '[Request interrupted']

export const isOwnPrompt = (message: SessionMessage): boolean => {
  const text = message.text.trim()

  return (
    message.role === 'user' &&
    (message.toolResults?.length ?? 0) === 0 &&
    text !== '' &&
    !MACHINE_PREFIXES.some(prefix => text.startsWith(prefix))
  )
}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()

// The person's prompts in order, each with the first words of the reply to it.
export const marksFrom = (messages: readonly SessionMessage[]): Mark[] => {
  const marks: Mark[] = []

  for (const message of messages) {
    if (message.role === 'user') {
      if (message.uuid !== undefined && isOwnPrompt(message)) {
        marks.push({ id: message.uuid, prompt: oneLine(message.text), reply: '' })
      }
      continue
    }

    const last = marks.at(-1)
    const text = oneLine(message.text)
    if (last !== undefined && last.reply === '' && text !== '') {
      last.reply = text.slice(0, REPLY_CHARS)
    }
  }

  return marks
}

const sameMarks = (a: readonly Mark[], b: readonly Mark[]): boolean =>
  a.length === b.length && a.every((mark, i) => mark.id === b[i]?.id && mark.reply === b[i]?.reply)

const refresh = async ($: EngineInterface): Promise<void> => {
  const rows = await $.session.messages({ last: HISTORY })
  if (!Array.isArray(rows)) return

  const marks = marksFrom(rows)
  await update($, marksAtom, old => (sameMarks(old, marks) ? old : marks))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    void refresh($).catch(() => undefined)

    return started
  })

  on('prompt.submit', async ($, e, next) => {
    const submitted = await next(e)
    void refresh($).catch(() => undefined)

    return submitted
  })

  on('turn.complete', async ($, e, next) => {
    const completed = await next(e)
    void refresh($).catch(() => undefined)

    return completed
  })

  // A strip in the band above the prompt: a centred row with a mark for each
  // prompt, and over it, while the pointer is over one, its prompt and reply. The marks
  // are Buttons because a press is the person's own input, which `$.ui.scroll`
  // needs before it moves the transcript.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.view.agentId !== undefined) return next(e)

    const marks = await read($, marksAtom)
    const room = Math.min(MAX_MARKS, Math.floor((e.props.bodyColumns - 2 * SIDE_COLUMNS) / MARK_COLUMNS))
    if (marks.length === 0 || room < 2) return next(e)

    const hasMore = marks.length > room
    const shown = marks.slice(-(hasMore ? room - 1 : room))
    const latest = shown.at(-1)?.id
    const lead = hasMore ? MARK_COLUMNS : 0
    const columns = e.props.bodyColumns
    const stripWidth = lead + shown.length * MARK_COLUMNS - 1
    const stripLeft = Math.max(0, Math.floor((columns - stripWidth) / 2))

    const jump = async (id: string) => {
      const reason = await $.ui
        .scroll({ to: { requestId: id }, block: 'start' })
        .then(moved => ('deny' in moved ? moved.deny : undefined))
        .catch((error: unknown) => String(error))
      if (reason !== undefined) $.ui.toast(`prompt-rail: could not jump to that prompt (${reason})`)
    }

    const { Box, Button, Text } = $.ui.resolve(e)

    // The first row stays blank but for the preview, so the band keeps its
    // room and nothing moves when one shows.
    return (
      <Box flexDirection="column" height={2}>
        <Box height={1} />
        <Box flexDirection="row" gap={1} paddingLeft={stripLeft}>
          {hasMore && <Text dimColor>…</Text>}
          {shown.map((mark, i) => (
            // A keyed Box is a hover scope: its preview shows while the pointer
            // is over the mark (or the preview itself), drawn with no hook run.
            <Box key={`mark-${i}`} width={MARK_COLUMNS - 1}>
              <Button
                key={`jump-${i}`}
                plain
                label={mark.id === latest ? '━━' : '──'}
                dimColor={mark.id !== latest}
                hover={{ color: 'suggestion', bold: true }}
                onPress={() => jump(mark.id)}
              />
              <Box
                position="absolute"
                top={-1}
                left={-(stripLeft + lead + i * MARK_COLUMNS)}
                width={columns}
                justifyContent="center"
                display="none"
                hover={{ display: 'flex' }}
              >
                <Text wrap="truncate-end">
                  <Text bold>{mark.prompt}</Text>
                  {mark.reply !== '' && <Text dimColor>{`  → ${mark.reply}`}</Text>}
                </Text>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    )
  })
}
