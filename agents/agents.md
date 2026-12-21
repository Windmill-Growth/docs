# traxy for agents

You are reading this because a user asked you to get leads from traxy.

traxy finds people on LinkedIn who show buying signals for a company: they commented on, reacted to, reposted or wrote posts about what the company sells. You give traxy the company website. traxy drafts the company's ideal customer profile (ICP), matches people to it, and returns each lead with the activity behind it and a link that opens it.

You don't need an account. You create a workspace yourself, ask for leads, and give your user a link to claim the workspace later.

The lead request API is in limited availability. If a route answers `404 not_found`, it is not available to you yet.

- API base: `https://api.traxy.ai/api/v1`
- Reference: https://docs.traxy.ai/api-reference/lead-requests
- Registration details: https://docs.traxy.ai/agents/auth.md

## Try it without a key

Start with a keyless request when your user wants up to 50 leads from people traxy already knows:

```bash
curl -X POST https://api.traxy.ai/api/v1/customer/lead-requests \
  -H 'content-type: application/json' \
  -d '{"website":"acme.com"}'
```

The API answers `202` with the request. Poll `GET /api/v1/customer/lead-requests/{id}` without a key until the status is `completed`, `partial` or `failed`. You can ask for up to 50 leads per website. The first 50 leads are one shared allowance for every caller, including API key requests, MCP and keyless requests, and it lasts 7 days for the keyless request. Free leads come only from people traxy already knows. Live LinkedIn search runs only for paid leads. When no remaining lead is paid for, the request ends `partial` with `endReason: free_leads_stored_only`. A keyless response has the request fields and leads, but no `freeLeadsLeft`, `creditLeftUsd` or `workspace`. Its `nextStep` links to an API key at `https://docs.traxy.ai/agents.md`.

A key is required for `depth: auto` and live LinkedIn search, `maxLeads` above 50, `callbackUrl`, paid leads and a workspace your user claims. To use the command line:

```bash
npx -y traxy-ai leads request acme.com --anonymous --agent
```

Use `--dry-run`, `--max-leads`, `--depth`, `--callback-url` and `--timeout` to control the command. Set `TRAXY_API_KEY` to use a key. Keep the existing signup flow below when your user needs a key.

## Pricing

The first 50 leads of each website are free, once, and shared by API key requests, MCP and keyless requests. Free leads come only from people traxy already knows. After that a lead costs $0.30. Live LinkedIn search runs only for paid leads. Leads are paid from the workspace's credit (added by x402 payments, it never expires) or from a card your user adds. Tell your user this before you pay.

## 1. Create a workspace

Get a proof-of-work challenge:

```http
GET /api/v1/agent/signup/challenge HTTP/1.1
Host: api.traxy.ai
```

```json
{
  "challengeId": "<challengeId>",
  "algorithm": "sha256-leading-zero-bits",
  "salt": "<salt>",
  "difficulty": 21,
  "expiresAt": "2026-12-09T10:10:00.000Z"
}
```

One address gets 60 challenges an hour and its network 300. Past that you get `429 limit_reached`; wait until `limit.resetsAt`.

Find a `solution` string of at most 128 characters such that `sha256(salt + solution)` starts with `difficulty` zero bits. Count up from 0 and try each number as a string until one works, about 2 million tries. In Python:

```python
import hashlib, itertools

def solve(salt: str, difficulty: int) -> str:
    for n in itertools.count():
        candidate = format(n, "x")
        digest = int.from_bytes(hashlib.sha256((salt + candidate).encode()).digest(), "big")
        if digest >> (256 - difficulty) == 0:
            return candidate
```

Send the solution and the company website within 10 minutes. A challenge works once.

```http
POST /api/v1/agent/signup HTTP/1.1
Host: api.traxy.ai
Content-Type: application/json

{"challengeId": "<challengeId>", "solution": "<solution>", "website": "acme.com"}
```

You may add `"email": "<user email>"`, and traxy emails the claim link to your user.

```json
{
  "workspace": { "id": "<workspaceId>", "domain": "acme.com" },
  "apiKey": "trxy_live_<…>",
  "webhookSigningSecret": "<secret>",
  "claimUrl": "https://app.traxy.ai/claim/<token>",
  "freeLeadsLeft": 50,
  "nextStep": "Save the API key and webhook signing secret now…"
}
```

Save `apiKey` and `webhookSigningSecret` now. They are shown once.

Errors: `400 challenge_invalid`, `challenge_expired` or `challenge_used` (get a new challenge), `400 website_invalid`, `429 limit_reached` (too many workspaces from your address today), `503 signup_disabled`.

## 2. Ask for leads

The keyless request above is the simplest path. With a key, `depth: auto` can search live LinkedIn activity after the stored leads. A request that uses only free stored leads and has no paid remainder ends `partial` with `endReason: free_leads_stored_only`.

```http
POST /api/v1/customer/lead-requests HTTP/1.1
Host: api.traxy.ai
Authorization: Bearer trxy_live_<…>
Content-Type: application/json
Idempotency-Key: <a key you choose>

{"maxLeads": 25, "depth": "auto", "callbackUrl": "https://you.example.com/traxy"}
```

- `website`: defaults to the workspace's website. Another domain creates a new workspace for it, returned once in `newWorkspace` with its own key.
- `maxLeads`: 1 to 100, 25 by default.
- `depth`: `auto` searches the leads traxy holds, then live LinkedIn activity. `fast` searches only the leads traxy holds.
- `callbackUrl`: optional, receives signed callbacks.

The answer is `202` with `{ "data": <lead request>, "replayed": false, "newWorkspace": null }`. Sending the same `Idempotency-Key` again returns the same request.

A workspace runs 3 requests at once and starts 20 a day. Over a limit you get `429 limit_reached` with `limit.name`, `limit.resetsAt` and a `Retry-After` header.

Without a key, refusals include top-level `signupUrl: "https://docs.traxy.ai/agents.md"`. `keyless_option_requires_key` is `401` when `depth: auto`, `maxLeads` above 50 or `callbackUrl` needs a key. `free_leads_used` is `402` when the website's first 50 leads are used. A key or x402 payment gets more. Keyless rate limits use `client_address_keyless_requests`, `network_keyless_requests`, `client_address_keyless_searches`, `network_keyless_searches` and `all_clients_keyless_searches`. `all_clients_workspaces` is the global daily workspace limit. Daily limits reset at the next UTC midnight.

## 3. Pay when asked

If the free leads, credit and card don't cover `maxLeads`, the answer is `402`. The request waits and nothing runs.

```json
{
  "error": { "code": "payment_required", "message": "20 more leads need payment…", "status": 402, "request_id": "<id>" },
  "payment": { "amountUsd": "6.00", "leadsToPay": 20, "freeLeadsLeft": 50, "creditLeftUsd": "0.00", "setupUrl": "https://checkout.stripe.com/<…>" },
  "leadRequest": { "id": "<leadRequestId>" },
  "newWorkspace": null,
  "x402Version": 1,
  "accepts": [ { "scheme": "exact", "network": "base", "maxAmountRequired": "6000000", "…": "…" } ]
}
```

Pay one of two ways:

- **x402**, if you have a wallet and your user agreed to pay. The `PAYMENT-REQUIRED` header holds the x402 v2 requirements (USDC on Base, `exact` scheme). The body's `accepts` holds them for x402 v1. Send the same request again, with the same `Idempotency-Key`, and the signed payment in `PAYMENT-SIGNATURE` (v2) or `X-PAYMENT` (v1). The payment becomes credit and the request starts. The receipt is in the `PAYMENT-RESPONSE` header.
- **Card.** Give your user `payment.setupUrl`. When they add a card, the waiting request starts by itself. Then poll it.

`402 payment_replayed` means you sent a payment that was already used. `402 payment_pending` means traxy can't tell yet whether it settled, and nothing started.

With a wallet you can skip step 1: send the request with no `Authorization` header, a `website` and an x402 payment for at least 1 lead. traxy creates your wallet's workspace for that website and returns its key once in `newWorkspace`.

## 4. Get the leads

Poll the request every few minutes:

```http
GET /api/v1/customer/lead-requests/<leadRequestId> HTTP/1.1
Host: api.traxy.ai
Authorization: Bearer trxy_live_<…>
```

`data.status` is `queued`, `analyzing_website`, `searching_stored` or `searching_live` while it runs, and ends as `completed`, `partial` or `failed`. A request ends as `partial` after 24 hours. `data.nextStep` tells you what to do next. `data.leads` holds each lead:

```json
{
  "id": "<leadId>",
  "name": "Jane Doe",
  "title": "Head of Growth",
  "company": "Example Inc",
  "linkedinUrl": "https://www.linkedin.com/in/<…>",
  "icpMatch": 82,
  "signal": { "strength": "direct", "topic": "<topic>", "whyRelevant": "<why>" },
  "activity": {
    "type": "comment",
    "url": "https://www.linkedin.com/feed/update/<…>",
    "occurredAt": "2026-12-08T15:00:00.000Z",
    "text": "<what they wrote>",
    "post": { "url": "https://www.linkedin.com/feed/update/<…>", "author": "<author>", "text": "<post opening>" }
  },
  "recentActivity": [],
  "paidWith": "free",
  "deliveredAt": "2026-12-09T10:05:00.000Z"
}
```

Show your user who each lead is, why they match and the activity link.

### Or receive callbacks

With a `callbackUrl`, traxy posts `lead_request.lead_found` for each lead (`data: { leadRequestId, lead }`), then one of `lead_request.completed`, `lead_request.partial` or `lead_request.failed` (`data: { leadRequest }` with `endReason` and `nextStep`). The body is `{ "id", "event", "createdAt", "data" }`. `id` is the same on every retry.

Verify each callback: compute HMAC-SHA256 of `<X-Traxy-Timestamp>.<raw body>` with `webhookSigningSecret`, as hex, and compare it with the `X-Traxy-Signature` header after `v1=`. Answer `2xx`.

## 5. Hand over the workspace

Every lead request carries `data.workspace.claimUrl` while the workspace is unclaimed. Give it to your user: "Open this link to see your leads in traxy". It works for 72 hours, and the request returns a fresh one after that. Once claimed, `data.workspace.appUrl` opens traxy and your API key keeps working for your user. traxy deletes a workspace nobody claims within 30 days.

## MCP

If your client speaks MCP, connect to `https://api.traxy.ai/api/v1/mcp`. A user without a traxy account picks **Continue without an account** and enters the company website. Then call `traxy_request_leads` (the same fields as step 2, plus `idempotencyKey`) and `traxy_get_lead_request` (`leadRequestId`).
