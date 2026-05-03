import { registerBundledSkill } from '../bundledSkills.js'

const HOOKIFY_WRITING_RULES_PROMPT = `> 源自 Open-ClaudeCode 插件: hookify

# Writing Hookify Rules

## Overview

Hookify rules are markdown files with YAML frontmatter that define patterns to watch for and messages to show when those patterns match. Rules are stored in \`.claude/hookify.{rule-name}.local.md\` files.

## Rule File Format

### Basic Structure

\`\`\`markdown
---
name: rule-identifier
enabled: true
event: bash|file|stop|prompt|all
pattern: regex-pattern-here
---

Message to show when this rule triggers.
\`\`\`

### Frontmatter Fields

**name** (required): Unique identifier for the rule
**enabled** (required): Boolean to activate/deactivate
**event** (required): Which hook event to trigger on
  - \`bash\`: Bash tool commands
  - \`file\`: Edit, Write, MultiEdit tools
  - \`stop\`: When agent wants to stop
  - \`prompt\`: When user submits a prompt
  - \`all\`: All events
**action** (optional): \`warn\` (default) or \`block\`
**pattern** (simple format): Regex pattern to match

### Advanced Format (Multiple Conditions)

\`\`\`markdown
---
name: rule-name
enabled: true
event: file
conditions:
  - field: file_path
    operator: regex_match
    pattern: pattern
  - field: new_text
    operator: contains
    pattern: text
---
Message here
\`\`\`

### Condition Operators

- \`regex_match\`: Match field against regex
- \`contains\`: Field contains text
- \`equals\`: Exact match
- \`starts_with\`: Field starts with text
- \`ends_with\`: Field ends with text

### Available Fields by Event

**bash**: \`command\`, \`working_directory\`
**file**: \`file_path\`, \`new_text\`, \`old_text\`, \`tool\` (Edit/Write/MultiEdit)
**stop**: \`reason\`, \`subagent_type\`
**prompt**: \`text\`, \`message_count\`

## Examples

\`\`\`markdown
---
name: warn-dangerous-rm
enabled: true
event: bash
pattern: rm\\s+-rf\\s+/
action: block
---

DANGER: Recursive root deletion detected! This would destroy the entire filesystem.
\`\`\`

\`\`\`markdown
---
name: warn-env-api-keys
enabled: true
event: file
conditions:
  - field: file_path
    operator: regex_match
    pattern: \\.env$
  - field: new_text
    operator: contains
    pattern: API_KEY
---
Warning: You're adding an API key to an .env file. Ensure this file is in .gitignore.
\`\`\``

/**
 * 源自 Open-ClaudeCode 插件: hookify
 * Easily create hooks to prevent unwanted behaviors by analyzing conversation patterns
 */
export function registerHookifySkills(): void {
  // /hookify
  registerBundledSkill({
    name: 'hookify',
    description: '创建Hook规则(Create hooks to prevent unwanted behaviors from conversation analysis)',
    argumentHint: 'Optional specific behavior to address',
    allowedTools: ['Read', 'Write', 'AskUserQuestion', 'Task', 'Grep', 'TodoWrite'],
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: hookify

# Hookify - Create Hooks from Unwanted Behaviors

Create hook rules to prevent problematic behaviors by analyzing the conversation or from explicit user instructions.

## Your Task

You will help the user create hookify rules to prevent unwanted behaviors.

### Step 1: Gather Behavior Information

**If user provides specific instructions:**
- Use their description of the behavior

**If no specific behavior described:**
- Analyze recent conversation for problematic behaviors
- Look for corrections, frustrated reactions, or repeated issues

### Step 2: Present Findings to User

Show the user what you found and ask:
- "Would you like to create a hook to prevent this?"
- Ask one behavior at a time

### Step 3: Create Hook Rule

For each confirmed behavior:
1. Create \`.claude/hookify.{rule-name}.local.md\`
2. Set appropriate event type and pattern
3. Set action based on severity

### Step 4: Enable the Hook

1. Inform the user the hook is created and active
2. Explain what will happen when the rule triggers
3. Tell user they can disable by setting \`enabled: false\`

## Rule Writing Guide

Use the writing-rules skill to understand rule syntax and patterns.`,
      },
    ],
  })

  // /hookify-writing-rules (sub-skill)
  registerBundledSkill({
    name: 'hookify-writing-rules',
    description: 'Hook规则编写指南(Guide for writing hookify rule syntax and patterns)',
    userInvocable: false,
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: HOOKIFY_WRITING_RULES_PROMPT,
      },
    ],
  })

  // /hookify-list
  registerBundledSkill({
    name: 'hookify-list',
    description: '列出所有Hook规则(List all configured hookify rules)',
    allowedTools: ['Glob', 'Read'],
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: hookify

List all configured hookify rules by reading \`.claude/hookify.*.local.md\` files.

For each rule found, display:
- Rule name
- Whether enabled or disabled
- Event type (bash/file/stop/prompt/all)
- Brief description of what it does

Summarize the total count of active and inactive rules.`,
      },
    ],
  })
}
