# MCP Server Starter

This workspace contains a minimal Model Context Protocol (MCP) server scaffold for healthcare use cases.

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Run in development mode:

```bash
npm run dev
```

3. The server uses `@modelcontextprotocol/sdk` with a `stdio` transport by default. This starter exposes sample tools such as `search_patient` and `book_appointment`.

## Files

- `src/index.ts` - MCP server bootstrap and request handlers
- `package.json` - scripts and dependencies
- `tsconfig.json` - TypeScript compiler configuration

## Notes

This scaffold is intentionally minimal. Replace the sample handlers with real EHR/FHIR integrations and add authentication, logging, and audit controls for production use.
