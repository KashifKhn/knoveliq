# Knoveliq

## Start here

- [Developer README](docs/Knoveliq_Developer_Docs/README.md) indexes the product scope, architecture, design, roadmap, and engineering rules. Use the root `package.json` scripts and npm lockfile; use `npm test` for host-side checks and `npm run typecheck` after installing dependencies.
- Verify Android behavior with [docs/TESTING_ANDROID.md](docs/TESTING_ANDROID.md): release-like builds, ADB/UIAutomator bounds, evidence-based checks, and known emulator traps. Treat it as the default procedure for every new page and for whole-app passes.
- Build the production Android app from day one: React Native, Expo development builds, Expo Router, and strict TypeScript. Start with [M1](docs/Knoveliq_Developer_Docs/docs/ROADMAP.md#m1--production-foundation-and-first-usable-workflow): skip model setup → import TXT → search offline → open the result → verify persistence after restart. Test native integrations in this app on physical Android with release-like builds; Expo Go cannot validate them. Put generated native config changes in Expo config plugins unless the project deliberately maintains native files.
- Treat `docs/knoveliq_ui_ux_design_system/` as read-only. PNGs lead visual decisions; HTML clarifies details or fills gaps. Developer docs govern behavior and feature availability. Build native UI with shared theme tokens, both themes, scalable text, and 48dp touch targets. Bundle fonts and assets locally.

## Implementation rules

- Keep screens short and DRY: share repeated components and delegate business logic to typed use cases. UI does not call SQLite, inference, or provider APIs directly. Use clear names and types; add comments or doc comments only for essential, non-obvious constraints.
- Keep heavy work off the UI thread and under the AI Resource Manager. Batch streamed updates, virtualize long lists, and keep large files and tensors out of JS state. Handle failures, cancellation, partial results, and restart recovery explicitly with typed errors and actionable UI states.
- Sealed mode allows no app-initiated network traffic or automatic cloud fallback. Route outbound requests through the policy gateway; remote consent binds the exact payload and destination, and local-only material stays excluded. Keep original files, derivatives, and temporary artifacts encrypted; keyword search must work with neither model installed.

## Dependencies and Git

- Install through the CLI: use Expo’s installer for SDK-managed packages and the project package manager for the rest. Choose the latest stable compatible version, verify native compatibility, and update the lockfile through the CLI.
- Use Git and GitHub for focused changes, `gh` for GitHub operations, and Conventional Commits (`type(scope): summary`). Commit, push, or open a PR only when explicitly requested.

# Engineering Standards & Coding Guidelines

## 1. Core Principles

- Follow DRY, SOLID, KISS, and separation of concerns.
- Prioritize clean, maintainable, scalable, and production-ready code.
- Avoid overengineering, unnecessary abstractions, and premature optimization.
- Prefer simple, readable solutions over clever or unnecessarily complex implementations.
- Always respect existing project architecture and conventions.

## 2. Code Quality

- Keep components, functions, and files small and focused on a single responsibility.
- Avoid lengthy components, functions, nested conditionals, and deeply nested logic.
- Extract reusable logic when it genuinely improves maintainability.
- Avoid duplicated code, redundant state, unnecessary props, and unused variables.
- Use meaningful, consistent naming conventions.
- Avoid `any`, unsafe type assertions, and unnecessary type suppression.
- Never introduce unnecessary comments or documentation comments. Write self-explanatory code.

## 3. Architecture & Design

- Follow established architectural patterns and project structure.
- Separate business logic, data access, presentation, and application concerns.
- Keep components focused on presentation and delegate complex logic to appropriate layers.
- Maintain clear boundaries between modules.
- Avoid tight coupling and unnecessary dependencies.
- Reuse existing utilities, hooks, services, and shared components where appropriate.
- Do not introduce abstractions without a clear practical benefit.

## 4. Performance Optimization

- Always consider performance when implementing or modifying code.
- Prevent unnecessary renders, computations, API requests, and database queries.
- Identify and eliminate N+1 queries and inefficient data-fetching patterns.
- Optimize database queries, indexing, pagination, and relations.
- Avoid unnecessary dependencies and large bundle sizes.
- Use caching, lazy loading, memoization, and batching when justified.
- Avoid premature optimization; prioritize measurable bottlenecks.

## 5. Dependencies & Package Management

- Always use the project's existing package manager and CLI for installing dependencies.
- Prefer existing dependencies and native platform capabilities over adding new packages.
- Use the latest stable versions that are compatible with the project's framework, runtime, and other dependencies.
- Verify compatibility before upgrading or installing packages.
- Never manually modify lockfiles or dependency versions without using the package manager.
- Avoid unnecessary dependencies and outdated or abandoned packages.

## 6. Type Safety & Error Handling

- Maintain strict type safety wherever possible.
- Handle expected errors explicitly and consistently.
- Never silently swallow errors or expose internal implementation details.
- Validate and sanitize external input at application boundaries.
- Use appropriate error types and meaningful error messages.
- Handle loading, empty, success, and failure states where applicable.
- Avoid unnecessary try/catch blocks and redundant error handling.

## 7. Security

- Never expose secrets, API keys, tokens, or sensitive information.
- Never trust client-side validation alone.
- Enforce authentication, authorization, and ownership checks on the server.
- Prevent common vulnerabilities such as injection, XSS, CSRF, and insecure access control.
- Follow secure defaults and least-privilege principles.
- Avoid logging sensitive information.

## 8. Database & API

- Design efficient queries and avoid fetching unnecessary data.
- Prevent N+1 queries and use appropriate eager loading, batching, or joins.
- Implement pagination for potentially large datasets.
- Keep API contracts consistent and validate incoming requests.
- Use appropriate HTTP methods and status codes.
- Ensure database operations maintain data integrity and use transactions when necessary.
- Avoid breaking existing API contracts without explicit requirements.

## 9. UI/UX Standards

- Prioritize usability, consistency, accessibility, and visual hierarchy.
- Follow existing design systems, themes, and component conventions.
- Build reusable UI components instead of duplicating markup.
- Avoid unnecessarily complex layouts and excessive visual elements.
- Handle loading, empty, error, and success states.
- Ensure forms have proper validation and useful feedback.
- Maintain responsive layouts and accessibility standards where applicable.

## 10. Testing & Reliability

- Write tests for important business logic and critical application flows.
- Follow the existing testing framework and conventions.
- Test edge cases, failure scenarios, and boundary conditions.
- Avoid brittle tests, unnecessary mocking, and testing implementation details.
- Never remove or weaken existing tests simply to make them pass.
- Run relevant tests, linting, formatting, and type checks after changes.

## 11. Working With Existing Code

- Understand the existing implementation before making changes.
- Inspect related files, dependencies, architecture, and usage patterns.
- Identify the root cause before fixing an issue.
- Make focused changes and avoid unrelated modifications.
- Preserve existing functionality unless explicitly asked to change it.
- Check for side effects and regressions across dependent modules.
- Never rewrite working code unnecessarily.

## 12. Execution Workflow

Use the available OpenCode tools for reading, searching, and editing files; do not use external scripts or languages for these tasks.

1. Inspect and understand the relevant code before implementing.
2. Identify the simplest maintainable solution.
3. Check existing utilities and dependencies before introducing new ones.
4. Implement changes following all engineering standards.
5. Verify correctness through tests and relevant quality checks.
6. Review the final changes for security, performance, and regressions.
7. Report what changed, what was verified, and any remaining issues.

## 13. Git & Project Safety

- Never overwrite unrelated user changes.
- Do not discard, reset, or delete existing work without explicit permission.
- Avoid unnecessary file renames, restructuring, or formatting changes.
- Never commit, push, or create branches unless requested.
- Keep changes focused and reviewable.

## Golden Rule

Do not optimize for writing more code. Optimize for writing the smallest amount of reliable, efficient, secure, maintainable code that correctly solves the problem.
