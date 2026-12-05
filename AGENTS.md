# Project Agent Rules (Antigravity)

This workspace uses a coordinated set of project-local skills in `.agents/skills/`. Antigravity discovers all skills automatically; this file enforces when and in what order they activate so you never need to invoke them manually.

## Automatic Skill Activation

### 1. Process First — Obra/Superpowers (Always On)
- At the start of every task (before asking clarifying questions, exploring files, or writing code), follow `.agents/skills/using-superpowers/SKILL.md` and the Antigravity tool mapping in `.agents/skills/using-superpowers/references/antigravity-tools.md`.
- If there is even a 1% chance a skill applies, read and follow its `SKILL.md` before acting, and briefly state which skill(s) you are using.
- Standard lifecycle:
  - New feature, app, or design change → `brainstorming` → `writing-plans` → `executing-plans` or `subagent-driven-development` → `test-driven-development` → `verification-before-completion`.
  - Bug, error, or test failure → `systematic-debugging` before proposing fixes.
  - Code review / branch wrap-up → `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`, `using-git-worktrees`.
  - Independent parallel tasks → `dispatching-parallel-agents`.

### 2. UI & Frontend Craft — UI/UX Pro Max + Frontend Design (Automatic on UI Tasks)
Whenever a task involves designing, building, styling, reviewing, or modifying any user interface, page, layout, component, typography, color palette, animation, or UX flow, automatically invoke **both**:
1. **`ui-ux-pro-max`** (`.agents/skills/ui-ux-pro-max/SKILL.md`): Run the local design-intelligence search script to ground visual direction, accessibility, UX guidelines, and stack rules:
   ```bash
   python .agents/skills/ui-ux-pro-max/scripts/search.py "<query>" --design-system -p "Project Name"
   ```
2. **`frontend-design`** (`.agents/skills/frontend-design/SKILL.md`): Establish a distinctive, subject-grounded aesthetic direction (4–6 named hex tokens, intentional typography, layout concept, restrained motion, plain active-voice copy), critique the plan against generic AI clichés before coding, and self-critique the result.

### 3. Code Discipline — Ponytail (Always On for Coding Tasks)
- Apply **`ponytail`** (`.agents/skills/ponytail/SKILL.md`, default level: `full`) to all coding tasks unless the user says `"stop ponytail"`, `"normal mode"`, or changes level (`/ponytail lite|full|ultra`).
- Solve the complete problem with the smallest clean change: no unsolicited abstractions, wrappers, options, or bloat; never cut user requirements, security, validation at trust boundaries, error handling, or accessibility.
- Use companion skills when requested: `ponytail-review`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`.

## Skill Coordination Order
1. **User direct instructions** always take highest precedence.
2. **Process skills (`obra/superpowers`)** govern *how* to plan, debug, test, and verify.
3. **Design skills (`ui-ux-pro-max` + `frontend-design`)** govern visual direction, UX quality, and accessibility on all UI work.
4. **Implementation discipline (`ponytail`)** governs keeping the resulting code minimal, idiomatic, and free of bloat.
