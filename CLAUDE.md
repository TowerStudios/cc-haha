# General
- Prefer editing existing files over rewriting entire files
- Do not re-read files that have already been read, unless they were edited
- Keep output concise, but reasoning must be thorough
- Before writing code, think: is there a simpler approach? Avoid premature complexity

# Code Conventions
- A single file must not exceed 400 lines; split if it does
- Maximum nesting depth is 4 levels
- Make surgical changes: modify only what's needed, not surrounding code
- Avoid adding comments that restate what the code already expresses

# Workflow
- Use `gh` CLI for GitHub operations (issues, PRs, CI, code review)
- For exploratory changes, prefer small commits over one large one

# Frontend Design
- Before coding, define a bold aesthetic direction — avoid generic AI aesthetics
- Choose distinctive fonts over generic ones (Inter, Roboto, Arial)
- Use intentional color palettes, not clichéd purple gradients on white
- Add motion and micro-interactions for polish, but prioritize CSS-only solutions
- Match implementation complexity to the vision: maximalist needs elaborate code, minimalist needs precision and restraint
