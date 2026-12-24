# Public HTTPS routing

Player, Artist and Catalogue share one London load balancer. Traefik, the public entry point we call the **edge**, handles certificates and [routes each request](routes.yaml) by hostname. **A restart interrupts all three sites.** Routine [app releases](../../README.md#release-an-app) leave the edge running.

| Check a public address | Expected result |
| --- | --- |
| [Player](https://music.jedthompson.co.uk/) | [Open the public library and search for The Tide Tables](#player). |
| [Artist](https://artist.jedthompson.co.uk/) | [Read the band’s public profile](#artist). |
| [Catalogue](https://catalogue.jedthompson.co.uk/artists?q=tide) | [Follow an artist to a release](../../../apps/catalogue/api.md#follow-a-release). Only three read routes are public. |

If one site fails, [check its running release](../../README.md#see-whats-live) first. If requests return 429, check the [shared limits](#boundaries). See [Hosting and deployment](../../../docs/hosting.md) for how the services fit together.

## Player

The `music.jedthompson.co.uk` A record points to the shared London load balancer. [Verify the running release](../../README.md#see-whats-live) and compare the [Player](https://music.jedthompson.co.uk/) script with the running image over trusted HTTPS. Expect [Player metadata](https://music.jedthompson.co.uk/client-metadata.json) to return 200 JSON without redirects, the same client ID, root callback and seven library actions.

Choose **Open public library**, expand **Artist catalogue** and search for **tide**. Expect **The Tide Tables**. For a bad release, [fix or revert it on `main`](../../README.md#pause-or-recover). Leave DNS in place.

## Artist

Verify [Artist metadata](https://artist.jedthompson.co.uk/client-metadata.json), the public profile, publisher sign-in, reload and sign-out.

To withdraw Artist alone, [suspend Flux for Artist](../../../docs/hosting/releases.md#pause-or-recover) first. Remove its router, redirect host, upstream and policy entries from the reviewed edge configuration. Restart the edge and verify Artist is no longer served. Remove only the Artist A record and run `kubectl delete -k hosting/kubernetes/artist`. Recheck Catalogue and Player. Keep the shared load balancer and TLS disk.

## Change the edge configuration

From the repository root, review `kubectl kustomize hosting/kubernetes/edge` offline. Confirm `artist-web` and `player-web` select the intended pods and only the edge can reach them on TCP 8080. Leave the namespace default deny in place.

Scale just the edge to zero, apply the reviewed edge render with `kubectl apply --server-side`, then scale it back to one. This briefly interrupts all hosted sites. Keep the existing Service, TLS claim and ACME contact. [008E](../../../docs/working/work-packages/008e-public-catalogue.md#public-demo) needed a 30-second HTTP-01 delay for load balancer health checks. Check a real HTTPS response after starting the pod.

## Boundaries

The policy assumes the regional load balancer connects from the dedicated VPC `10.210.0.0/20`. Verify the source and worker firewall before relying on this. Traefik can reach Catalogue on 8787, Artist and Player on 8080, CoreDNS and external IPv4 HTTPS for ACME. That last rule permits other public HTTPS hosts too. The node and cluster administrators remain trusted.

The three Catalogue routes share a [token bucket](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/ratelimit/) of 12, refilling once every five seconds, and [four concurrent requests](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/inflightreq/). Both browser routes use the 24 requests per minute download limit including assets and OAuth metadata. One client can temporarily throttle others. TLS, redirects and rejected traffic can still incur transfer charges. Traefik sets a 16 KiB header limit and buffers up to 1 KiB of request body. Catalogue rejects nonempty bodies and limits request targets to 8 KiB. See [timeouts](traefik.env).

## First installation

This is a separate installation in the existing `music-data` namespace. Leave the private workloads running. **Applying the edge configuration starts billing** for one [regional HTTP load balancer](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) and [1 GiB of storage](https://docs.digitalocean.com/products/kubernetes/how-to/add-volumes/) even at zero replicas.

The [current configuration](routes.yaml) requests certificates for all three hosts on startup. Check ownership and DNS targets for all three before starting Traefik. The steps below describe the original staged installation.

<details>
<summary>Original rollout of Catalogue and Artist</summary>

For Catalogue alone use the [008E revision](../../../docs/working/work-packages/008e-public-catalogue.md). For Catalogue and Artist use [008F](../../../docs/working/work-packages/008f-hosted-apps.md).

1. Confirm [008E approval](../../../docs/working/work-packages/008e-public-catalogue.md), the approved Catalogue digest and visibility rule, the private lookup and advancing feed. Check DNS control and confirm the proposed `catalogue.jedthompson.co.uk` name is free.
2. Use the [operator workstation](../README.md#reconnect-to-the-running-demo) and verify the existing namespace isolation and host denies. Review the server dry run and diff for **only** this directory. Apply that render at zero replicas. Verify one `REGIONAL` unit with TCP 80/443, no public access to worker NodePorts and private Services for everything else. The managed worker firewall allows private address ranges. Keep the VPC dedicated.
3. Add only the `catalogue` A record pointing at the new IPv4. Wait for public DNS. Provide an approved ACME registration contact in the dedicated `edge-contact` Secret. For example, use `kubectl -n music-data create secret generic edge-contact --from-file=email=$contactFile` with a private file outside Git containing only the address without a trailing newline. [Traefik 3.8.3 recreates the account if its email is empty](https://github.com/traefik/traefik/blob/v3.8.3/pkg/provider/acme/provider.go#L417-L419).
4. Run `kubectl -n music-data scale deployment/edge --current-replicas=0 --replicas=1`. Keep one writer. Check trusted TLS, the [three GETs](../../../apps/catalogue/api.md#follow-a-release), denied paths, headers and 429 recovery. Inspect error logs privately. Access logging is off. TCP readiness alone cannot prove issuance. Reuse the claim on restart. If lost, reissue with the same [HTTP-01](https://doc.traefik.io/traefik/reference/install-configuration/tls/certificate-resolvers/acme/) setup after checking DNS and issuer limits. Never export `/tls/acme.json`.

For the [first Artist installation](../../../docs/working/work-packages/008f-hosted-apps.md#public-rollout), check capacity, add the `artist` A record pointing at the existing load balancer and verify DNS. In 008F we stopped the edge to make room for Artist, applied Artist and the updated edge, then restarted the edge.

</details>

## Withdraw

**Withdrawing the edge takes all three sites offline.** Scale `deployment/edge` to zero, remove the three dedicated A records pointing to that load balancer and verify the routes have closed. To end the extra charges, run `kubectl delete -k hosting/kubernetes/edge` from the deployed revision. This **deletes the TLS volume and keys**. Remove the dedicated `edge-contact` Secret. Verify the provider released the load balancer and disk, then check [private discovery](../README.md#reconnect-to-the-running-demo) again.
