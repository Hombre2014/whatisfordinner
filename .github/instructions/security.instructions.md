---
applyTo: '**'
---

# Security Instructions

## Threat model (private app for friends and family, internet-facing)

- Authenticated users must not see or change each other's recipes, kitchen, pantry or profile. The only exception is **read-only** access to recipes explicitly shared with them (accepted friendship + share record). Shared access never allows writes; edits go to the recipient's own copy.
- Imported recipe pages, API responses and user-entered text are **untrusted**.
- The URL importer makes server-side requests to user-supplied URLs (SSRF risk).

## Rules

### Authentication and authorization

- Auth is provided by Clerk (when installed). Never roll your own password or session handling.
- Check auth in `proxy.ts` for page gating **and again** inside every user-facing Server Action / Route Handler — never rely on the proxy alone. Webhook handlers are the exception: they have no user session and are authenticated by **signature verification** instead.
- Authorization = ownership check on every read/write. Scope DB queries with the current user id; never accept a user id from the client.
- Friend sharing: only accepted friends may receive shares; recipients get read access to the snapshot, edits operate on their own copy.
- **Documented exception: recipe photos.** A photo is delivered by a plain Cloudinary `image/upload` address whose public id is a random UUID made on the server (122 random bits, never listed or guessable). The address is the access key: anyone who holds the link can see that one picture, even without access to the recipe. This was chosen on purpose (free plan, CDN delivery, no per-image server work, simple sharing with friends). The recipe, its text and its place in the library stay behind the ownership check, and the app only puts a photo address on a page the viewer may open. Do not store photos that must stay private. If that ever changes, switch the folder to authenticated delivery with signed, expiring addresses.

### Input and output

- Validate everything with Zod at the boundary (forms, actions, route handlers, third-party responses, JSON-LD).
- Parameterized queries only (via the ORM); no string-built SQL.
- Never use `dangerouslySetInnerHTML` with imported or user content. If rich text is unavoidable, sanitize with DOMPurify first.
- Validate uploaded images (type, size) and upload through signed Cloudinary uploads.

### Secrets and configuration

- No secrets in code, logs or the client bundle. Only `NEXT_PUBLIC_*` variables are browser-visible; never prefix a secret with it.
- Real env files (`.env*`) are git-ignored, except `.env.example`, which is committed and documents each variable with a placeholder only.

### Outbound requests

- Allow `http`/`https` only; resolve and block private, loopback and link-local IPs; limit redirects, response size and time; send a clear User-Agent.
- **Every request to an address a user supplied goes through `safeFetch` (`lib/net/safe-fetch.ts`); never call `fetch` on such an address.** It allows only ports 80 and 443 and no `user:password@`; it resolves the host itself and refuses it when **any** answer is not public (`lib/net/ip-guard.ts`: private, loopback, link-local and cloud-metadata ranges, carrier-grade NAT, multicast, reserved and documentation ranges, and IPv4 addresses hidden in IPv6 forms such as `::ffff:`, NAT64, 6to4 and Teredo; an IPv6 address that holds an IPv4 address (`::ffff:` and the well-known NAT64 prefix `64:ff9b::/96`) is judged by that IPv4 address and passes when it is public, and every other IPv6 address must be inside `2000::/3`, minus its documentation and protocol ranges, so the local-use NAT64 prefix `64:ff9b:1::/48` and unallocated space are refused; an address it cannot read is refused); the connection is then made to one of those checked addresses, so a host that answers differently the second time (DNS rebinding) cannot get through; redirects are followed by hand (at most 5) and every hop is checked again from the start; the body has a size limit counted **after** decompression (a compressed bomb is cut off), the whole call has a 10 second deadline, and only the content types the caller names are accepted. IP numbers written oddly (`2130706433`, `0x7f.1`) are judged after the URL parser turned them into dotted form.
- What `safeFetch` fetches is still untrusted: pages are read as text and validated with Zod (never rendered as HTML); a downloaded picture must be a JPEG, PNG or WebP by its first bytes (never SVG) before it is uploaded.
- The user is never told which internal addresses exist: a blocked address, an unknown host and a refused connection all give the same "could not be opened" answer.
- Respect third-party rate limits and terms (Spoonacular caching limits, Edamam attribution).

### Webhooks

- Verify signatures (e.g. Clerk webhooks) before processing; make handlers idempotent.

### Hygiene

- Do not log tokens, passwords, emails or other personal data.
- Run `pnpm audit` before releases; keep dependencies current.
- After generating code, re-read it for the issues above.
