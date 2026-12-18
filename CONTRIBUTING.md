# Contribute to the documentation

Thank you for contributing to the `traxy` docs. This guide explains how to preview changes and keep the content aligned with the product.

## How to contribute

### Option 1: Edit directly on GitHub

1. Navigate to the page you want to edit
2. Click the "Edit this file" button (the pencil icon)
3. Make your changes and submit a pull request

### Option 2: Local development

1. Clone the traxy monorepo and create a branch for your changes
2. Install the web app's dependencies: `npm ci --workspaces=false` in `apps/web`
3. Run `npm run dev:docs` in `apps/web` and preview at `http://localhost:3003`
4. Make your changes in `docs/site/`
5. Run `npm run check` in `docs/site/` and `npm run build:docs` in `apps/web`;
   the build names any broken link, unknown component or icon
6. Commit your changes and open a pull request

## Writing guidelines

- **Use active voice**: "Run the command" not "The command should be run"
- **Address the reader directly**: Use "you" instead of "the user"
- **Keep sentences concise**: Aim for one idea per sentence
- **Lead with the goal**: Start instructions with what the user wants to accomplish
- **Use consistent terminology**: Don't alternate between synonyms for the same concept
- **Use `traxy` in lowercase**: Avoid internal names or legacy product labels
- **Keep docs public**: Do not publish private, internal, unfinished, or implementation-specific details
