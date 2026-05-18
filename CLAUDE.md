# Portfolio — Claude Code project notes

Vite + React + TypeScript + Tailwind + react-three-fiber. Single-page interactive 3D scene (`src/components/Scene3D.tsx`). The user iterates visually and communicates in Vietnamese.

## Workflow for visual / animation work

When the user asks for **any** change that affects how the site looks or animates (new effect, tweak existing animation, fix alignment, change intro timing, etc.) — even if they don't mention agents:

1. **Run the `site-inspector` agent first.** It screenshots `localhost:5173` (starting the dev server if needed) and reports the current visual state. Pass it any specific moment to capture if relevant (e.g. "at t=2s", "after click").
2. **Pass the inspector's report into the `animation-engineer` agent**, along with the user's plain-language description of what they want. The engineer edits the right file(s).
3. After the engineer reports done, **call `site-inspector` again** to verify the change visually before telling the user it's complete. If it landed wrong, iterate.

Do NOT edit `Scene3D.tsx` or related visual files yourself when an animation/effect request comes in — delegate to `animation-engineer`. The agent system prompt has the project-specific patterns and rejected approaches embedded.

For non-visual work (build config, dependency installs, dev-server troubleshooting, memory updates, etc.), continue editing directly — no agent dance needed.
