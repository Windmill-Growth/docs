import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { DEFAULT_BACKEND } from './public-openapi.mjs';

// Inert values for the variables the api's env schema requires at import.
// Nothing connects: the import builds definitions only. Values already set win.
export const INERT_ENV = {
  DATABASE_URL: 'postgres://localhost/test',
  SUPABASE_URL: 'http://localhost',
  SUPABASE_PUBLISHABLE_KEY: 'metadata-only',
  SUPABASE_SERVICE_ROLE_KEY: 'metadata-only',
  RAPIDAPI_REQUESTS_PER_MINUTE: '1',
  RABBITMQ_URL: 'amqp://localhost',
  FIRECRAWL_USE_MOCK: 'true',
  ENRICHMENT_PROVIDER_API_KEY: 'metadata-only',
};

// Backend modules, relative to the backend. Kept out of quoted `./` literals,
// which the classifier would read as files beside this script (GATE.3-1).
const CATALOG_MODULE = 'src/modules/workspace-tools/workspace-tool.catalog.ts';
const SURFACE_MODULE = 'src/modules/customer-api/customer-mcp-tool-surface.ts';

// Import the assembled catalog, including settings spreads and helper-created
// entries. Source-text matching misses both and cannot evaluate visibility.
// MCP never offers feature-gated, paused or MCP-removed definitions. The tools
// the MCP server answers itself (find and call tools) come back with
// `server: true` and no scopes: they run with the scopes of the tool they reach.
// This loads definitions only; it does not construct or call application services.
export function publicMcpCatalog(backend = DEFAULT_BACKEND) {
  const cwd = realpathSync(backend);
  const require = createRequire(join(cwd, 'package.json'));
  const marker = 'DOCS_MCP_CATALOG=';
  const source = `
    const module = await import('./${CATALOG_MODULE}');
    const surface = await import('./${SURFACE_MODULE}');
    const catalog = module.WORKSPACE_TOOLS ?? module.default?.WORKSPACE_TOOLS;
    const server = surface.MCP_SERVER_TOOL_NAMES ?? surface.default?.MCP_SERVER_TOOL_NAMES;
    if (!Array.isArray(catalog) || !catalog.length) throw new Error('Missing tool catalog');
    if (!server?.size) throw new Error('Missing MCP server tools');
    console.log('${marker}' + JSON.stringify([
      ...catalog.filter(tool => !tool.feature && !tool.paused && !tool.mcp?.removed).map(tool => ({
        name: tool.name,
        scopes: [tool.requiredScope, ...(tool.additionalRequiredScopes ?? [])],
        alternativeScopes: [...(tool.alternativeScopes ?? [])],
      })),
      ...[...server].map(name => ({ name, scopes: [], alternativeScopes: [], server: true })),
    ]));
  `;
  const output = execFileSync(process.execPath, [
    '--import', require.resolve('tsx'), '--input-type=module', '-e', source,
  ], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
    timeout: 60_000,
    env: { ...INERT_ENV, ...process.env, SKIP_LOCAL_ENV: 'true' },
    // The api's import-time warnings stay out of the output; a failure's
    // stderr is in the thrown error.
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const line = output.split('\n').find(line => line.startsWith(marker));
  if (!line) throw new Error('Backend did not return the assembled public MCP catalog');
  const tools = JSON.parse(line.slice(marker.length));
  if (new Set(tools.map(tool => tool.name)).size !== tools.length) {
    throw new Error('Duplicate names in the public MCP catalog');
  }
  return tools;
}
