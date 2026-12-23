# 008E · Put the read API behind HTTPS

**Proposed · after [008D](008d-live-discovery.md).** Follow the [008 workflow](008-hosting.md#how-to-run-a-package). Record the local branch and starting commit here when work starts.

**Demo.** On another network a developer can use just the [API guide](../../catalogue-api.md) to find The Tide Tables and open *North Pier*. No login, frontend or port-forward required. Keep Player on Pages for now.

## Scope

Start with one [regional HTTP load balancer](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) selected explicitly with `REGIONAL`, forwarding TCP to a single [Traefik proxy](https://doc.traefik.io/traefik/reference/install-configuration/providers/others/file/) with explicit host and path routes. Configure it from files without granting it cluster-wide API access. This gives us [certificate renewal](https://doc.traefik.io/traefik/reference/install-configuration/tls/certificate-resolvers/acme/) and [rate limits](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/ratelimit/) in one component. Protect its ACME storage separately and use a single writer. Add the two site routes later on this same address.

Terminate TLS at Traefik. Use [HTTP-01](https://letsencrypt.org/docs/challenge-types/) on port 80 for names already pointing at the edge. Keep certificate keys on the restricted proxy volume, outside images and Terraform. Record how to restore or reissue after volume loss. Forward plain HTTP only to the named internal Services. Verify that other workloads cannot reach those ports except for explicitly required checks. Reassess encryption inside the cluster if the trust boundary changes.

## Acceptance

Review [008D’s profile counts](008d-live-discovery.md#measure-the-running-pair) and [request limits](../../catalogue-api.md#limits-per-request). Demonstrate that excess work gives a visible error in Player. Reassess the search design before public discovery if every search could exceed the 512-profile budget.

**Public release blocked pending [Jed’s visibility decision](../decisions.md#hosting-the-prototype).** Before opening a route, agree and implement the rule for direct release reads and nested recordings. Test active, inactive, unknown and reactivated publishers independently of profile presence. Include a release from an active publisher that points to another publisher’s recording. Verify the agreed response, track positions, absence of hidden credits and sources, and the API and client documentation.

1. Recheck 008A findings against the deployed images and policies. Resolve blockers for this endpoint before routing public traffic. Check the proposed `catalogue.jedthompson.co.uk` record and record a DNS rollback. Leave unrelated DNS and nameservers alone. Expose only HTTPS plus HTTP for certificate validation and redirects. Show trusted TLS, persistence across a proxy restart and a renewal rehearsal with a staging issuer. Confirm exactly one billable load balancer.
2. Publish the three [GET routes](../../catalogue-api.md#requests) on that host. Deny unknown hosts and paths. Keep Tap, raw Catalogue, control interfaces, metrics, probes and storage off public routes. Check actual Service types, worker firewall rules, network policies and response headers. Grant browser reads to the exact Player origin without cookies. Independent HTTP clients must still work.
3. Set and document request size, timeouts, concurrent work and per-client request limits. Test the [load balancer's PROXY protocol](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) and [Traefik's trusted source settings](https://doc.traefik.io/traefik/reference/install-configuration/entrypoints/) together. Verify the real client address before relying on it. Ignore visitor-supplied forwarding headers. Test a deliberately low limit in isolation. Show normal reads pass, excess gets 429 before reaching SQLite, a second client works and the first recovers. Keep public smoke checks small.
4. Compare public search, release and recording results with the private index. Test no matches, malformed requests, absent releases, unsupported methods and unavailable index. Verify no cache serves stale errors. Limit log retention and redact query strings and credentials. Set alerts for external failure, certificate expiry, feed stalls, restarts, disk and transfer usage within budget. Demonstrate an alert and recovery with a controlled interruption.

**Reviewer challenge.** Repeat the HTTP lookup without frontend code. Check that rate limiting doesn't group everyone behind the proxy, that no other route reaches the backend directly and that a healthy read can be distinguished from a stopped feed.

**Handoff.** Record the real URL, TLS and rate-limit results, bill, unresolved findings and how to withdraw the route while keeping ingestion private. Pass the verified origin to [008F](008f-hosted-apps.md).
