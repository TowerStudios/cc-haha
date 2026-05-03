import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: commit-commands
 * Streamline your git workflow with simple commands for committing, pushing, and creating pull requests
 */
export function registerCommitCommandsSkills(): void {
  // /commit
  registerBundledSkill({
    name: 'commit',
    description: '创建Git提交(Create a git commit)',
    allowedTools: ['Bash(git add:*)', 'Bash(git status:*)', 'Bash(git commit:*)'],
    userInvocable: false,
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: commit-commands

## Context

- Current git status: !\`git status\`
- Current git diff (staged and unstaged changes): !\`git diff HEAD\`
- Current branch: !\`git branch --show-current\`
- Recent commits: !\`git log --oneline -10\`

## Your task

Based on the above changes, create a single git commit.

You have the capability to call multiple tools in a single response. Stage and create the commit using a single message. Do not use any other tools or do anything else. Do not send any other text or messages besides these tool calls.`,
      },
    ],
  })

  // /commit-push-pr
  registerBundledSkill({
    name: 'commit-push-pr',
    description: '提交并推送创建PR(Commit, push, and open a PR)',
    allowedTools: [
      'Bash(git checkout --branch:*)',
      'Bash(git add:*)',
      'Bash(git status:*)',
      'Bash(git push:*)',
      'Bash(git commit:*)',
      'Bash(gh pr create:*)',
    ],
    userInvocable: false,
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: commit-commands

## Context

- Current git status: !\`git status\`
- Current git diff (staged and unstaged changes): !\`git diff HEAD\`
- Current branch: !\`git branch --show-current\`

## Your task

Based on the above changes:

1. Create a new branch if on main
2. Create a single commit with an appropriate message
3. Push the branch to origin
4. Create a pull request using \`gh pr create\`
5. You have the capability to call multiple tools in a single response. You MUST do all of the above in a single message. Do not use any other tools or do anything else. Do not send any other text or messages besides these tool calls.`,
      },
    ],
  })

  // /clean-gone
  registerBundledSkill({
    name: 'clean-gone',
    description: '清理已删除的远程分支(Clean up git branches marked as [gone])',
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: commit-commands

## Your Task

You need to execute the following bash commands to clean up stale local branches that have been deleted from the remote repository.

## Commands to Execute

1. **First, list branches to identify any with [gone] status**
   Execute this command:
   \`\`\`bash
   git branch -v
   \`\`\`

2. **Next, identify worktrees that need to be removed for [gone] branches**
   Execute this command:
   \`\`\`bash
   git worktree list
   \`\`\`

3. **Finally, remove worktrees and delete [gone] branches**
   Execute this command:
   \`\`\`bash
   git branch -v | grep '\\[gone\\]' | sed 's/^[+* ]//' | awk '{print $1}' | while read branch; do
     echo "Processing branch: $branch"
     worktree=$(git worktree list | grep "\\[$branch\\]" | awk '{print $1}')
     if [ ! -z "$worktree" ] && [ "$worktree" != "$(git rev-parse --show-toplevel)" ]; then
       echo "  Removing worktree: $worktree"
       git worktree remove --force "$worktree"
     fi
     echo "  Deleting branch: $branch"
     git branch -D "$branch"
   done
   \`\`\``,
      },
    ],
  })
}
