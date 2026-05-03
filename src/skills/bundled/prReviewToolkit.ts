import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: pr-review-toolkit
 * Comprehensive PR review agents specializing in comments, tests, error handling, type design, code quality, and simplification
 */
export function registerPrReviewToolkitSkill(): void {
  registerBundledSkill({
    name: 'pr-review-toolkit',
    description: 'PR审查工具包(Comprehensive PR review using specialized agents for comments, tests, errors, types, and simplification)',
    argumentHint: '[review-aspects]',
    allowedTools: ['Bash', 'Glob', 'Grep', 'Read', 'Task'],
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: pr-review-toolkit

# Comprehensive PR Review

Run a comprehensive pull request review using multiple specialized agents, each focusing on a different aspect of code quality.

**Review Aspects (optional):** "$ARGUMENTS"

## Review Workflow:

1. **Determine Review Scope**
   - Check git status to identify changed files
   - Parse arguments to see if user requested specific review aspects
   - Default: Run all applicable reviews

2. **Available Review Aspects:**
   - **comments** - Analyze code comment accuracy and maintainability
   - **tests** - Review test coverage quality and completeness
   - **errors** - Check error handling for silent failures
   - **types** - Analyze type design and invariants (if new types added)
   - **code** - General code review for project guidelines
   - **simplify** - Simplify code for clarity and maintainability
   - **all** - Run all applicable reviews (default)

3. **Identify Changed Files**
   - Run \`git diff --name-only\` to see modified files
   - Check if PR already exists: \`gh pr view\`
   - Identify file types and what reviews apply

4. **Determine Applicable Reviews**
   Based on changes:
   - **Always applicable**: code review (general quality)
   - **If test files changed**: test analyzer
   - **If comments/docs added**: comment analyzer
   - **If error handling changed**: error handling auditor
   - **If types added/modified**: type design analyzer
   - **After passing review**: code simplifier

5. **Launch Review Agents**
   Launch specialized agents (one at a time or in parallel).

6. **Aggregate Results**
   After agents complete, summarize:
   - **Critical Issues** (must fix before merge)
   - **Important Issues** (should fix)
   - **Suggestions** (nice to have)
   - **Positive Observations** (what's good)

7. **Provide Action Plan**
   Organize findings into actionable items with file locations.

8. **Apply Improvements**
   After presenting the review plan, ask user which issues to fix. Fix them using the appropriate tools. After fixing, re-run the relevant review agents to validate the fixes.`,
      },
    ],
  })
}
