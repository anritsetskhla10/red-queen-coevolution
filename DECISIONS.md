# Engineering & Scientific Decisions

This document logs design choices, trade-offs, and parameter tuning rationale made autonomously during development.

## M1: Project Scaffold & Tooling
- **Styling**: Plain CSS with CSS custom properties (`src/index.css` + component stylesheets) instead of Tailwind. This gives predictable dark scientific aesthetics, zero PostCSS version churn, clean overrides for `uplot`, and fast builds.
- **TypeScript strictness**: Enabled `strict`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, and `noImplicitReturns`. ESLint enforces `@typescript-eslint/no-explicit-any: error`.
- **Vite base path**: Set `base: './'` (updated in M8 for GitHub Pages subpath compatibility if deployed under `/red-queen-coevolution/` or relative). Using `'./'` ensures assets resolve cleanly on both root domains and GitHub Pages project subpaths without breaking local preview.
- **i18n**: All user-facing strings live in `src/i18n/en.ts` as a typed constant object (`I18nStrings`), allowing a drop-in Georgian (`ka.ts`) translation later.
