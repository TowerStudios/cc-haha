import type { SlashCommandOption } from './composerUtils'
import type { LocalSlashCommandName } from './inspectorUtils'
import { SessionInspectorPanel } from './sessionInspectorPanel'
import { McpPanel, SkillsPanel, HelpPanel } from './commandPanels'

export type { LocalSlashCommandName } from './inspectorUtils'

type Props = {
  command: LocalSlashCommandName
  sessionId?: string
  cwd?: string
  commands?: SlashCommandOption[]
  onClose: () => void
}

export function LocalSlashCommandPanel({ command, sessionId, cwd, commands, onClose }: Props) {
  if (command === 'mcp') return <McpPanel cwd={cwd} onClose={onClose} />
  if (command === 'skills') return <SkillsPanel cwd={cwd} onClose={onClose} />
  if (command === 'status' || command === 'cost' || command === 'context') {
    return <SessionInspectorPanel command={command} sessionId={sessionId} commands={commands} onClose={onClose} />
  }
  return <HelpPanel commands={commands} onClose={onClose} />
}
