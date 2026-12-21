# auth.md

traxy lets an agent register for its user with no sign-up form. This file follows the auth.md layout (https://workos.com/auth-md). The registration is in limited availability.

- Resource server (API base): `https://api.traxy.ai/api/v1`
- Authorization server (MCP OAuth): `https://api.traxy.ai`
- Claim pages: `https://app.traxy.ai`

traxy does not serve the `agent_auth` metadata block or `POST /agent/identity`. Use the methods below.

## 1. Discover

For MCP, a `401` from `https://api.traxy.ai/api/v1/mcp` carries `WWW-Authenticate: Bearer resource_metadata="https://api.traxy.ai/.well-known/oauth-protected-resource/api/v1/mcp"`. Fetch it for `resource`, `authorization_servers` and `scopes_supported`, then fetch `https://api.traxy.ai/.well-known/oauth-authorization-server` for the OAuth endpoints. The protected resource metadata is authoritative if it disagrees with this file.

The REST API uses API keys and has no metadata document. Its contract is https://docs.traxy.ai/api-reference/customer-api-mcp-v1.openapi.yaml.

## 2. Pick a method

- Your user already has a traxy account: connect over MCP with OAuth and let them sign in, or ask them for an API key from **Integrations**.
- No account, and you call HTTP APIs: try a keyless lead request first (step 3a).
- No account, and you need live LinkedIn search, paid leads, callbacks or a claimable workspace: register anonymously with proof of work (step 3b).
- No account, and you have a wallet: pay with x402 and the payment registers you (step 3c).
- No account, and your client speaks MCP: start OAuth, and the user picks **Continue without an account** (step 3d).

Proof of work, x402 and MCP without an account create an unclaimed API workspace for one company website. A keyless lead request creates no claimable workspace. Workspace credentials have the scopes `leads:generate` and `leads:read`.

## 3. Register

### 3a. Keyless lead request

Send a request with only a website and no `Authorization` header:

```bash
curl -X POST https://api.traxy.ai/api/v1/customer/lead-requests \
  -H 'content-type: application/json' \
  -d '{"website":"acme.com"}'
```

The `202` answer contains the request. Poll `GET /api/v1/customer/lead-requests/{id}` without a key until it is `completed`, `partial` or `failed`. It returns up to 50 leads from people traxy already knows. The first 50 leads per website are one shared allowance across keyless requests, API key requests and MCP. A keyless response has no `freeLeadsLeft`, `creditLeftUsd` or `workspace`. Its `nextStep` links to this guide.

A key is required for live LinkedIn search, `depth: auto`, more than 50 leads, `callbackUrl`, paid leads and a workspace your user claims. Use `npx -y traxy-ai leads request acme.com --anonymous --agent` for the same flow.

### 3b. Anonymous, with proof of work

```http
GET /api/v1/agent/signup/challenge HTTP/1.1
Host: api.traxy.ai
```

```json
{ "challengeId": "<challengeId>", "algorithm": "sha256-leading-zero-bits", "salt": "<salt>", "difficulty": 21, "expiresAt": "<10 minutes from now>" }
```

Find `solution` (at most 128 characters) so that `sha256(salt + solution)` starts with `difficulty` zero bits, then:

```http
POST /api/v1/agent/signup HTTP/1.1
Host: api.traxy.ai
Content-Type: application/json

{ "challengeId": "<challengeId>", "solution": "<solution>", "website": "acme.com", "email": "<optional user email>" }
```

```json
{
  "workspace": { "id": "<workspaceId>", "domain": "acme.com" },
  "apiKey": "trxy_live_<…>",
  "webhookSigningSecret": "<secret>",
  "claimUrl": "https://app.traxy.ai/claim/<token>",
  "freeLeadsLeft": 50,
  "nextStep": "<what to do next>"
}
```

`apiKey` and `webhookSigningSecret` are shown once. With `email`, traxy emails the claim link to that address.

### 3c. Anonymous, with an x402 payment

Send `POST /api/v1/customer/lead-requests` with no `Authorization` header, a `website`, and an x402 payment (USDC on Base, `exact` scheme) for at least 1 lead in `PAYMENT-SIGNATURE` or `X-PAYMENT`. The first payment from a wallet for a website creates the workspace. The `202` answer returns its `apiKey`, `webhookSigningSecret` and `claimUrl` once in `newWorkspace`. Later payments from the same wallet for the same website use that workspace.

### 3d. MCP OAuth without an account

Start the MCP OAuth flow as usual (dynamic client registration, then `GET /api/v1/mcp/oauth/authorize`). A user who isn't signed in sees **Continue without an account**, enters the company website, and sees the claim link before the page returns to your client. Exchange the code at the token endpoint as usual.

## 4. Claim

The user claims the workspace in the browser. No code travels through you.

1. Give the user `claimUrl`. Lead request responses carry it too, in `data.workspace.claimUrl`.
2. The user opens it, signs in or signs up at traxy, and accepts the workspace.
3. Nothing changes for you: your API key, or your MCP connection after its next refresh, now acts as the user. Lead request responses then carry `data.workspace.appUrl` instead of `claimUrl`.

A claim link works for 72 hours. Responses return a fresh one after that. traxy deletes a workspace nobody claims within 30 days.

## 5. Use the credential

```http
Authorization: Bearer trxy_live_<…>
```

Send the API key on every REST request. Refresh an MCP access token with its OAuth refresh token as usual.

## Errors

| Code | Status | Returned by | What to do |
| --- | --- | --- | --- |
| `challenge_invalid` | 400 | `POST /agent/signup` | Check the solution and try a new challenge. |
| `challenge_expired` | 400 | `POST /agent/signup` | Get a new challenge. |
| `challenge_used` | 400 | `POST /agent/signup` | Get a new challenge. |
| `website_invalid` | 400 | signup, lead requests | Send the company website, such as `acme.com`. |
| `validation_failed` | 400 | every route | Fix the request body. |
| `invalid_api_key` | 401 | REST routes | Send a valid key, or an x402 payment for a keyless request. |
| `keyless_option_requires_key` | 401 | keyless lead requests | Add an API key for `depth: auto`, more than 50 leads or `callbackUrl`. |
| `free_leads_used` | 402 | keyless lead requests | The website's first 50 leads are used. Add an API key or pay with x402 for more. |
| `limit_reached` | 429 | keyless lead requests | Wait until the named limit resets. Daily limits reset at the next UTC midnight. |
| `payment_required` | 402 | `POST /customer/lead-requests` | Pay with x402 or give the user `payment.setupUrl`. |
| `limit_reached` | 429 | signup, lead requests, MCP without an account | Wait until `limit.resetsAt` (also `Retry-After`). |
| `signup_disabled` | 503 | signup, MCP without an account, a request that creates a workspace | Registration is switched off. Ask the user to sign up at traxy. |

Keyless refusals also carry top-level `signupUrl: "https://docs.traxy.ai/agents.md"` beside `error`. All errors use `{ "error": { "code", "message", "status", "request_id" } }`.

## Revocation

After the claim, an admin of the workspace can revoke the API key in **Integrations**. A revoked key answers `401 invalid_api_key`. An MCP connection is revoked at `POST /api/v1/mcp/oauth/revoke`. Register again only if your user wants a new workspace.
