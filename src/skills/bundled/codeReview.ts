import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: code-review
 * Automated code review for pull requests using multiple specialized agents with confidence-based scoring
 */
export function registerCodeReviewSkill(): void {
  registerBundledSkill({
    name: 'code-review',
    description: '代码审查(Code review a pull request using multiple specialized agents)',
    aliases: ['review-pr'],
    argumentHint: '[PR-number]',
    allowedTools: [
      'Bash(gh issue view:*)',
      'Bash(gh search:*)',
      'Bash(gh issue list:*)',
      'Bash(gh pr comment:*)',
      'Bash(gh pr diff:*)',
      'Bash(gh pr view:*)',
      'Bash(gh pr list:*)',
    ],
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: code-review

Provide a code review for the given pull request.

**Agent assumptions (applies to all agents and subagents):**
- All tools are functional and will work without error. Do not test tools or make exploratory calls. Make sure this is clear to every subagent that is launched.
- Only call a tool if it is required to complete the task. Every tool call should have a clear purpose.

To do this, follow these steps precisely:

1. Launch a haiku agent to check if any of the following are true:
   - The pull request is closed
   - The pull request is a draft
   - The pull request does not need code review (e.g. automated PR, trivial change that is obviously correct)
   - An AI agent has already commented on this PR (check \`gh pr view <PR> --comments\` for existing comments)

   If any condition is true, stop and do not proceed.

2. Launch a haiku agent to return a list of file paths (not their contents) for all relevant CLAUDE.md files including:
   - The root CLAUDE.md file, if it exists
   - Any CLAUDE.md files in directories containing files modified by the pull request

3. Launch a sonnet agent to view the pull request and return a summary of the changes

4. Launch 4 agents in parallel to independently review the changes. Each agent should return the list of issues, where each issue includes a description and the reason it was flagged (e.g. "CLAUDE.md adherence", "bug"). The agents should do the following:

   Agents 1 + 2: CLAUDE.md compliance sonnet agents
   Audit changes for CLAUDE.md compliance in parallel.

   Agent 3: Bug agent (parallel subagent with agent 4)
   Scan for obvious bugs. Focus only on the diff itself without reading extra context. Flag only significant bugs; ignore nitpicks and likely false positives.

   Agent 4: Bug agent (parallel subagent with agent 3)
   Look for problems that exist in the introduced code. This could be security issues, incorrect logic, etc.

   **CRITICAL: We only want HIGH SIGNAL issues.** Flag issues where:
   - The code will fail to compile or parse
   - The code will definitely produce wrong results regardless of inputs
   - Clear, unambiguous CLAUDE.md violations where you can quote the exact rule being broken

   Do NOT flag:
   - Code style or quality concerns
   - Potential issues that depend on specific inputs or state
   - Subjective suggestions or improvements

5. For each issue found in the previous step by agents 3 and 4, launch parallel subagents to validate the issue.

6. Filter out any issues that were not validated in step 5.

7. Output a summary of the review findings to the terminal.

8. If \`--comment\` argument is provided and issues were found, post inline comments.

Use this list when evaluating issues (false positives, do NOT flag):
- Pre-existing issues
- Something that appears to be a bug but is actually correct
- Pedantic nitpicks that a senior engineer would not flag
- Issues that a linter will catch
- General code quality concerns unless explicitly required in CLAUDE.md`,
      },
    ],
  })
}
