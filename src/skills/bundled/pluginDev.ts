import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: plugin-dev
 * Plugin development toolkit - create, validate, and review plugins
 */
export function registerPluginDevSkill(): void {
  // /create-plugin
  registerBundledSkill({
    name: 'create-plugin',
    description: '创建插件(Guided end-to-end plugin creation workflow with component design, implementation, and validation)',
    argumentHint: 'Optional plugin description',
    allowedTools: ['Read', 'Write', 'Grep', 'Glob', 'Bash', 'TodoWrite', 'AskUserQuestion', 'Task'],
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: plugin-dev

# Create Plugin

Guided end-to-end plugin creation workflow.

## Overview

This command helps you create a complete plugin with optional components:
- Commands (slash commands)
- Agents (subagents)
- Skills
- Hooks (lifecycle hooks)
- MCP Servers

## Workflow

### Step 1: Gather Requirements

Ask the user:
1. What's the plugin name and description?
2. What components do they need? (commands, agents, skills, hooks, MCP)
3. Any specific requirements for each component?

### Step 2: Create Plugin Structure

Create the plugin directory structure:
\`\`\`
plugin-name/
├── .claude-plugin/
│   └── plugin.json
├── commands/
├── agents/
├── skills/
├── hooks/
└── README.md
\`\`\`

### Step 3: Create Manifest

Create \`.claude-plugin/plugin.json\`:
\`\`\`json
{
  "name": "plugin-name",
  "description": "Plugin description",
  "version": "1.0.0"
}
\`\`\`

### Step 4: Create Components

For each requested component, create the appropriate files with proper frontmatter.

### Step 5: Validate

Validate the plugin structure and fix any issues.

## Component Types

### Commands
Markdown files with YAML frontmatter in \`commands/\`:
- \`description\`: Brief description
- \`allowed-tools\`: Tool restrictions
- \`argument-hint\`: Usage hint

### Agents
Markdown files in \`agents/\` with frontmatter:
- \`name\`: Agent identifier
- \`description\`: When to use
- \`model\`: Model preference
- \`tools\`: Allowed tools
- \`color\`: Display color

### Skills
Markdown files in \`skills/\` with SKILL.md:
- \`name\`: Skill identifier
- \`description\`: When to use

### Hooks
JSON config in \`hooks/hooks.json\`:
- Event types: PreToolUse, PostToolUse, Stop, SessionStart, etc.
- Script references with \${CLAUDE_PLUGIN_ROOT}

### MCP
Configure in \`.mcp.json\`:
- Server type (stdio, SSE, HTTP)
- Command and args for stdio
- URL for SSE/HTTP`,
      },
    ],
  })
}
