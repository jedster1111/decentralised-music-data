# Public Catalogue edge

This is a separate installation in the existing `music-data` namespace. Leave the private workloads running. From the repository root, review `kubectl kustomize hosting/kubernetes/edge` offline. **Applying it starts billing** for one [regional HTTP load balancer](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) and [1 GiB of storage](https://docs.digitalocean.com/products/kubernetes/how-to/add-volumes/) even at zero replicas.

## Open the route

1. Confirm [008E approval](../../../docs/working/work-packages/008e-public-catalogue.md), the approved Catalogue digest and visibility rule, the private lookup and advancing feed. Check DNS control and confirm the proposed `catalogue.jedthompson.co.uk` name is free.
2. Use the [operator workstation](../README.md#reconnect-to-the-running-demo) and verify the existing namespace isolation and host denies. Review the server dry run and diff for **only** this directory. Apply that render at zero replicas. Verify one `REGIONAL` unit with TCP 80/443, no public access to worker NodePorts and private Services for everything else. The managed worker firewall allows private address ranges. Keep the VPC dedicated.
3. Add only the `catalogue` A record pointing at the new IPv4. Wait for public DNS. Provide an approved ACME registration contact in the dedicated `edge-contact` Secret. For example, use `kubectl -n music-data create secret generic edge-contact --from-file=email=$contactFile` with a private file outside Git containing only the address without a trailing newline. [Traefik 3.8.3 recreates the account if its email is empty](https://github.com/traefik/traefik/blob/v3.8.3/pkg/provider/acme/provider.go#L417-L419).
4. Run `kubectl -n music-data scale deployment/edge --current-replicas=0 --replicas=1`. Keep one writer. Check trusted TLS, the [three GETs](../../../docs/catalogue-api.md#follow-a-release), denied paths, headers and 429 recovery. Inspect error logs privately. Access logging is off. TCP readiness alone cannot prove issuance. Reuse the claim on restart. If lost, reissue with the same [HTTP-01](https://doc.traefik.io/traefik/reference/install-configuration/tls/certificate-resolvers/acme/) setup after checking DNS and issuer limits. Never export `/tls/acme.json`.

## Boundaries

For a configuration update, scale just the edge to zero before applying the reviewed render. This avoids a conflict with the replica count set by `kubectl scale`. Allow for load balancer health checks on startup. [008E](../../../docs/working/work-packages/008e-public-catalogue.md#public-demo) needed a 30-second HTTP-01 delay after an initial connection reset. Check a real HTTPS response after starting the pod.

The policy assumes the regional load balancer connects from the dedicated VPC `10.210.0.0/20`. Verify the source and worker firewall before relying on this. Traefik can reach Catalogue on 8787, CoreDNS and external IPv4 HTTPS for ACME. That last rule permits other public HTTPS hosts too. The node and cluster administrators remain trusted.

All three routes share a [token bucket](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/ratelimit/) of 12, refilling once every five seconds, and [four concurrent requests](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/inflightreq/). One client can exhaust it for everyone. This limits backend work. TLS, redirects and rejected traffic can still incur transfer charges. Traefik sets a 16 KiB header limit and buffers up to 1 KiB of request body. Catalogue rejects nonempty bodies and limits request targets to 8 KiB. See [timeouts](traefik.env).

## Withdraw

Scale only `deployment/edge` to zero, remove the new A record and verify the route has closed. To end the extra charges, run `kubectl delete -k hosting/kubernetes/edge` from the deployed revision. This **deletes the TLS volume and keys**. Remove the dedicated `edge-contact` Secret. Verify the provider released the load balancer and disk, then check [private discovery](../README.md#reconnect-to-the-running-demo) again.
