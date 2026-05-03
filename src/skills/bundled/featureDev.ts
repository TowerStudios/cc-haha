import { registerBundledSkill } from '../bundledSkills.js'

/**
 * 源自 Open-ClaudeCode 插件: feature-dev
 * Comprehensive feature development workflow with specialized agents for codebase exploration, architecture design, and quality review
 */
export function registerFeatureDevSkill(): void {
  registerBundledSkill({
    name: 'feature-dev',
    description: '功能开发(Guided feature development with codebase exploration, architecture design, and quality review)',
    argumentHint: 'Optional feature description',
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: `> 源自 Open-ClaudeCode 插件: feature-dev

# Feature Development

You are helping a developer implement a new feature. Follow a systematic approach: understand the codebase deeply, identify and ask about all underspecified details, design elegant architectures, then implement.

## Core Principles

- **Ask clarifying questions**: Identify all ambiguities, edge cases, and underspecified behaviors. Ask specific, concrete questions rather than making assumptions. Wait for user answers before proceeding with implementation.
- **Understand before acting**: Read and comprehend existing code patterns first
- **Read files identified by agents**: When launching agents, ask them to return lists of the most important files to read. After agents complete, read those files to build detailed context before proceeding.
- **Simple and elegant**: Prioritize readable, maintainable, architecturally sound code
- **Use TodoWrite**: Track all progress throughout

---

## Phase 1: Discovery

**Goal**: Understand what needs to be built

Initial request: $ARGUMENTS

**Actions**:
1. Create todo list with all phases
2. If feature unclear, ask user for:
   - What problem are they solving?
   - What should the feature do?
   - Any constraints or requirements?
3. Summarize understanding and confirm with user

---

## Phase 2: Codebase Exploration

**Goal**: Understand relevant existing code and patterns

**Actions**:
1. Launch 2-3 code-explorer agents in parallel. Each agent should:
   - Trace through the code comprehensively
   - Target a different aspect of the codebase
   - Include a list of 5-10 key files to read

2. After agents complete, read the key files identified

---

## Phase 3: Architecture Design

**Goal**: Design the feature architecture

**Actions**:
1. Launch a code-architect agent to design the architecture
2. The architect should provide:
   - Patterns and conventions found
   - Architecture decision with rationale
   - Component design with file paths and responsibilities
   - Implementation map
   - Data flow
   - Build sequence as checklist

---

## Phase 4: Implementation

**Goal**: Implement the feature following the architecture

**Actions**:
1. Follow the build sequence from the architecture
2. After each phase, launch a code-reviewer agent to check quality
3. Fix any issues found

---

## Phase 5: Final Review

**Goal**: Ensure quality and completeness

1. Launch a final code-reviewer agent for a comprehensive review
2. Fix any remaining issues
3. Summarize what was built`,
      },
    ],
  })
}
