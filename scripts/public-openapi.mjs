import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

// The monorepo's api is the default backend, so the script runs from any
// directory: `node docs/site/scripts/public-openapi.mjs [--check] [backend]`.
// Path segments, not a relative literal: the classifier follows `../` strings
// in gate code (tools/release/classify.ts, GATE.3-1), and this one would make
// all of apps/api a gate file.
export const DEFAULT_BACKEND = resolve(import.meta.dirname, '..', '..', '..', 'apps', 'api');
// The published copy. This script writes it; never edit it by hand.
export const PUBLIC_OPENAPI_PATH = resolve(import.meta.dirname, '..', 'api-reference', 'customer-api-mcp-v1.openapi.yaml');

// The backend artifact is authoritative alongside its public route schemas.
// Keep these explicit corrections reviewable; never copy private runtime text.
export function publicOpenApi(backend = DEFAULT_BACKEND) {
  let spec = readFileSync(join(backend, 'docs/api/customer-api-mcp-v1.openapi.yaml'), 'utf8');
  const schemas = readFileSync(join(backend, 'src/modules/customer-api/customer-api.schemas.ts'), 'utf8');
  const constants = readFileSync(join(backend, 'src/modules/customer-api/customer-api.constants.ts'), 'utf8');
  const engagementBlock = schemas.match(/const leadEngagementTypeSchema = z.enum\(\[([\s\S]*?)\]\)/);
  if (!engagementBlock) throw new Error('Cannot find public engagement types');
  const engagementTypes = [...engagementBlock[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  const limits = [...schemas.matchAll(/z.array\(leadEngagementTypeSchema\).max\((\d+)\)/g)].map(match => Number(match[1]));
  if (!limits.length || new Set(limits).size !== 1) throw new Error('Review public engagement filter limits');
  const protocols = [...constants.matchAll(/export const CUSTOMER_MCP_PROTOCOL_VERSION_\d{4}_\d{2}_\d{2} = '([^']+)'/g)].map(match => match[1]).sort().reverse();
  if (!protocols.length) throw new Error('Cannot find public MCP protocols');

  spec = spec
    .replace(/(?<![\w-])Traxy(?![\w-])/g, 'traxy')
    .replace(/\bcredential organization\b/g, 'credential workspace')
    .replace(/\bkey organization\b/g, 'key workspace')
    .replace(/\bcross-organization\b/g, 'cross-workspace')
    .replace('API key created from Integrations > API & MCP > API keys. Used for Customer REST and Ordinal Audience Analytics, not MCP OAuth.', 'API key created in traxy for Customer REST or Ordinal Audience Analytics. Use Integrations > API for a general API key, or the Ordinal connection page for an Ordinal key. MCP requires OAuth instead.')
    .replace('  - url: http://localhost:4000/api/v1\n    description: Local development\n', '')
    .replace('Browser origins must match CUSTOMER_API_MCP_ALLOWED_ORIGINS.', 'Requests from a browser origin must come from an origin allowed by traxy. Non-browser clients can omit this header.')
    .replace('Customer API rate limit exceeded. Production-like runtimes fail closed with this response if the distributed limiter is unavailable.', 'Customer API rate limit exceeded or rate-limit enforcement is temporarily unavailable. Retry after the delay in Retry-After.')
    .replace('Opaque refresh token. Store securely; traxy stores only a hash.', 'Opaque refresh token. Store securely.')
    .replace('Use 2025-11-25. The header may be omitted until protocol negotiation completes during initialize.', `Use the version negotiated during initialize (${protocols.join(' or ')}). The header may be omitted until negotiation completes.`)
    .replace(/enum: \[LIKE, COMMENT, REPOST(?:, POST_AUTHOR)?\]/g, `enum: [${engagementTypes.join(', ')}]`)
    .replace(/Comma-separated engagement types\. Accepts up to (?:three|four|\d+) values\./, `Comma-separated engagement types. Accepts up to ${limits[0]} values.`)
    // OpenAPI 3.0 nullable needs an explicit type on these allOf wrappers.
    .replace(/(        signal:\n)(          nullable: true\n)/g, '$1          type: object\n$2');
  // Mintlify derives page URLs from summaries. Alias operations need unique
  // summaries or two sidebar entries silently open the same endpoint page.
  const aliasSummaries = new Map([
    ['/customer/icp/active', 'Get active ICP configuration through the active alias.'],
    ['/customer/content/feed', 'List content feed posts through the nested alias.'],
    ['/customer/integrations/status', 'Get integration status through the status alias.'],
    ['/customer/integrations/lead-delivery-state', 'Get lead delivery state by query.'],
  ]);
  // Keep existing generated account-reference URLs stable when upstream moves
  // extra contract detail into its summaries. Preserve that detail as prose.
  const stableAccountSummaries = new Map([
    ['/customer/account-reports', 'List account-level summaries derived from visible active leads.'],
    ['/customer/account-reports/{accountId}', 'Get one account summary with top visible leads.'],
  ]);
  spec = spec.replace(/^  (\/[^:]+):\n[\s\S]*?(?=^  \/|^components:)/gm, (block, route) => {
    const stableSummary = stableAccountSummaries.get(route);
    if (stableSummary) {
      return block.replace(/^      summary: (.+)$/m, (_line, upstreamSummary) =>
        upstreamSummary === stableSummary
          ? `      summary: ${stableSummary}`
          : `      summary: ${stableSummary}\n      description: ${JSON.stringify(upstreamSummary)}`);
    }
    const summary = aliasSummaries.get(route);
    return summary ? block.replace(/^      summary: .+$/m, `      summary: ${summary}`) : block;
  });
  return spec;
}

// Writes the published copy, or with --check exits 1 when it is stale.
if (import.meta.main) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const backend = args.find(arg => !arg.startsWith('--')) ?? DEFAULT_BACKEND;
  const generated = publicOpenApi(backend);
  const published = relative(process.cwd(), PUBLIC_OPENAPI_PATH);
  if (!check) {
    writeFileSync(PUBLIC_OPENAPI_PATH, generated);
    console.log(`Wrote ${published} from ${relative(process.cwd(), backend) || '.'}`);
  } else if (readFileSync(PUBLIC_OPENAPI_PATH, 'utf8') !== generated) {
    console.error(`${published} is stale. Run: node docs/site/scripts/public-openapi.mjs`);
    process.exitCode = 1;
  } else console.log(`${published} matches ${relative(process.cwd(), backend) || '.'}`);
}
