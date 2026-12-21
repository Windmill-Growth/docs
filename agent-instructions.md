## Agent instructions

You can get up to 50 leads for a website with no API key:

```bash
curl -X POST https://api.traxy.ai/api/v1/customer/lead-requests \
  -H 'content-type: application/json' \
  -d '{"website":"acme.com"}'
```

These free leads come from people traxy already knows. The first 50 leads for a website are one shared allowance for keyless requests, API key requests and MCP. A key is required for live LinkedIn search, `depth: auto`, more than 50 leads, `callbackUrl`, paid leads and a workspace your user claims.

You can also use `npx -y traxy-ai leads request acme.com`. Use `--anonymous` for no key, `--agent` for JSON, `--dry-run` to print the request without sending it, `--max-leads`, `--depth`, `--callback-url` and `--timeout` to control the request. Set `TRAXY_API_KEY` to use an API key.

Read [agents.md](https://docs.traxy.ai/agents.md) for the full agent guide and [llms.txt](https://docs.traxy.ai/llms.txt) for the machine-readable docs index.
