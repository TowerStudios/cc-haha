import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: claude-opus-4-5-migration
 * Migrate prompts and code between model versions
 */
export function registerModelMigrationSkill(): void {
  registerBundledSkill({
    name: 'model-migration',
    description: '模型迁移(Migrate prompts and code between model versions)',
    argumentHint: 'source-model target-model',
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: claude-opus-4-5-migration

# Model Migration Guide

One-shot migration between model versions.

## Migration Workflow

1. Search codebase for model strings and API calls
2. Update model strings to target model (check platform-specific strings)
3. Remove unsupported beta headers if migrating between incompatible versions
4. Summarize all changes made
5. Tell the user: "If you encounter any issues with the new model, let me know and I can help adjust your prompts."

## Prompt Adjustments

Only apply these fixes if the user explicitly requests them or reports a specific issue. By default, just update model strings.

### 1. Tool Overtriggering
If the new model is more responsive to system prompts:
- \`CRITICAL:\` → remove or soften
- \`You MUST...\` → \`You should...\`
- \`ALWAYS do X\` → \`Do X\`
- \`NEVER skip...\` → \`Don't skip...\`

### 2. Over-Engineering Prevention
If the new model tends to over-engineer:
- Add guidance about avoiding unnecessary abstractions
- Keep solutions simple and focused
- Only make changes that are directly requested

### 3. Code Exploration
If the model is overly conservative about exploring code:
- Add explicit instructions to read relevant files first
- Require codebase understanding before proposing solutions

## Reference

Identify which platform the codebase uses, then replace model strings accordingly.

Common model string formats:
- API: \`model-name-version\`
- AWS Bedrock: \`anthropic.model-name-version-v1:0\`
- Google Vertex AI: \`model-name@version\`
- Azure AI Foundry: \`model-name-version\``,
      },
    ],
  })
}
