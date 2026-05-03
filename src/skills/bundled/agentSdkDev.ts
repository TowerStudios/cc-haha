import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: agent-sdk-dev
 * Agent SDK Development Plugin - create and verify Agent SDK applications
 */
export function registerAgentSdkDevSkills(): void {
  // /new-sdk-app
  registerBundledSkill({
    name: 'new-sdk-app',
    description: '创建Agent SDK应用(Create and setup a new Agent SDK application)',
    argumentHint: '[project-name]',
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: agent-sdk-dev

You are tasked with helping the user create a new Agent SDK application. Follow these steps carefully:

## Gather Requirements

IMPORTANT: Ask these questions one at a time. Wait for the user's response before asking the next question.

Ask the questions in this order (skip any that the user has already provided via arguments):

1. **Language** (ask first): "Would you like to use TypeScript or Python?"
2. **Project name** (ask second): "What would you like to name your project?"
3. **Agent type** (ask third): "What kind of agent are you building?"
4. **Starting point** (ask fourth): "Would you like a minimal example, a basic agent, or a specific example?"
5. **Tooling choice** (ask fifth): Confirm package manager preferences

## Setup Plan

Based on the user's answers, create a plan:

1. **Project initialization**: Create project directory, initialize package manager, add config files
2. **Check for Latest Versions**: Check npm/PyPI for latest SDK version
3. **SDK Installation**: Install the SDK package
4. **Create starter files**: Create main entry file with a basic example
5. **Environment setup**: Create .env.example, add .env to .gitignore

## Implementation

After gathering requirements and getting user confirmation:

1. Check for latest package versions
2. Execute the setup steps
3. Create all necessary files
4. Install dependencies
5. Create a working example based on their agent type
6. **VERIFY THE CODE WORKS BEFORE FINISHING**:
   - For TypeScript: Run \`npx tsc --noEmit\` and fix ALL type errors
   - For Python: Verify imports are correct

## Verification

After all files are created and dependencies are installed, verify the setup.

## Getting Started Guide

Once setup is complete, provide the user with next steps:
- How to set their API key
- How to run their agent
- Useful resources and common next steps`,
      },
    ],
  })
}
