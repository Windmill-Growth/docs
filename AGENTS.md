# Documentation project instructions

## About this project

- This is traxy's documentation site, published at docs.traxy.ai from `docs/site/` in the traxy monorepo. Web renders it to static files with the traxy UI kit (`apps/web/docs-site/`, spec `features/traxy/docs-site.feature.yaml`); it is not Mintlify
- Pages are MDX files with YAML frontmatter. The only components are `Card` and `CardGroup`; anything else fails the build
- Configuration lives in `docs.json` (navigation, navbar links and redirects; its theme settings are ignored)
- Run `npm run dev:docs` in `apps/web` to preview locally (http://localhost:3003)
- Run `npm run check` in `docs/site/` and `npm run build:docs` in `apps/web` to check pages, links and components

## Terminology

- Always use `traxy` in lowercase
- Use `workspace`, not `organization` or `project`, in user-facing docs unless the UI label requires otherwise
- Use `member` for workspace participants
- Use `admin` for members with elevated workspace permissions
- Use `ICP` for ideal customer profile
- Use `qualified lead` and `qualified engagement` when describing lead matching and engagement review
- Treat `trace-frontend` as an internal codebase name only, never a public product name

## Style preferences

- Use active voice and second person ("you")
- Keep sentences concise - one idea per sentence
- Use sentence case for headings
- Bold for UI elements: Click **Settings**
- Code formatting for file names, commands, paths, and code references
- Lead with the user goal, then explain the steps
- Prefer durable guidance over temporary specifics
- Keep examples public and non-sensitive
- Do not guess at pricing details, limits, or roadmap items

## Content boundaries

- Document only current public, user-facing behavior
- Keep docs fully public
- Do not document internal admin, developer, testing, or unfinished pages
- Do not document roadmap items or future features
- Do not document backend architecture or implementation details
- Do not expose private, internal, or customer-specific information
- Publish only the current public API and MCP contract. Keep private runtime fields, internal admin behavior, test helpers, and roadmap functionality out of the docs.
- Treat `apps/api/docs/api/customer-api-mcp-v1.md`, its OpenAPI artifact, and the customer API and MCP source under `apps/api/src/modules/customer-api/` and `apps/api/src/modules/workspace-tools/` as the contract of record. Keep the guide, reference, OpenAPI copy, and `docs.json` navigation aligned with that contract.
- A pull request that adds, changes or removes a customer API route or MCP tool updates these docs in the same pull request. The `public-docs` check enforces it.
- Never edit `api-reference/customer-api-mcp-v1.openapi.yaml` by hand. Regenerate it from the repository root with `node docs/site/scripts/public-openapi.mjs`.
- When the public API or MCP changes, verify route navigation, scope lists, tool counts, protocol versions, pagination behavior, and error-envelope behavior before publishing: `node docs/site/scripts/check-docs.mjs apps/api` compares them with the api.
- You may read `apps/web` to understand the product and its labels
