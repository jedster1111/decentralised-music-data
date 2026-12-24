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

Scale just the edge to zero, apply the reviewed edge render with `kubectl apply --server-side`, then scale it back to one. This briefly interrupts all hosted sites. Keep the existing Service, TLS claim and ACME contact. Keep the [30-second HTTP-01 delay](traefik.env) for load balancer health checks. Check a real HTTPS response after starting the pod.

## Boundaries

The policy assumes the regional load balancer connects from the dedicated VPC `10.210.0.0/20`. Verify the source and worker firewall before relying on this. Traefik can reach Catalogue on 8787, Artist and Player on 8080, CoreDNS and external IPv4 HTTPS for ACME. That last rule permits other public HTTPS hosts too. The node and cluster administrators remain trusted.

The three Catalogue routes share a [token bucket](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/ratelimit/) of 12, refilling once every five seconds, and [four concurrent requests](https://doc.traefik.io/traefik/reference/routing-configuration/http/middlewares/inflightreq/). Both browser routes use the 24 requests per minute download limit including assets and OAuth metadata. One client can temporarily throttle others. TLS, redirects and rejected traffic can still incur transfer charges. Traefik sets a 16 KiB header limit and buffers up to 1 KiB of request body. Catalogue rejects nonempty bodies and limits request targets to 8 KiB. See [timeouts](traefik.env).

## First installation

**Applying the edge render starts billing**, even at zero replicas, for a [regional load balancer](https://docs.digitalocean.com/products/kubernetes/how-to/configure-load-balancers/) and [1 GiB TLS disk](https://docs.digitalocean.com/products/kubernetes/how-to/add-volumes/). Confirm [budget](../../../docs/hosting.md#what-keeps-costing-money), public destinations and DNS control for all three hosts before proceeding. The original rollout added hosts in stages. A fresh three-host installation has yet to be tested end to end.

1. From the [approved workstation](../README.md#reconnect-to-the-running-demo), check the private feed, publisher visibility, worker capacity and namespace isolation. Keep discovery running. Review server dry runs and diffs before applying each render.
2. Render `hosting/kubernetes/artist` and `hosting/kubernetes/player` with `kubectl kustomize`. Verify approved image digests before installing each Service and Deployment in `music-data`. Check both rollouts and Service endpoints on port 8080. [Flux](../../../docs/hosting/releases.md#install-flux-once) updates only Deployments.
3. Apply the reviewed edge render at zero replicas. Verify one regional unit, TCP 80/443, private upstream Services and no public access to worker NodePorts. Point the three dedicated A records at the assigned IPv4. Verify DNS for every [configured host](routes.yaml) before starting Traefik.
4. Provide the certificate registration email in a private file outside Git with no trailing newline. With PowerShell’s `$contactFile` set to its path, run `kubectl -n music-data create secret generic edge-contact --from-file=email=$contactFile`. The [edge pod](edge.yaml) requires this Secret.
5. [Start and verify the edge](#restore-public-access). Then verify all three promoted releases before activating Flux.

## Pause public access

**All three sites go offline.** Scale `deployment/edge` to zero in `music-data`. Wait for the pod to disappear. Confirm no ready edge endpoints and check all three hosts externally. Keep DNS, the Service, TLS claim and Secret. Charges continue.

This stops routing but leaves a public Service and network policies in place. For [private isolation tests](../../../docs/hosting/discovery.md#prove-isolation-with-tap-stopped) that require their absence, stop here until their removal and restoration are agreed. Pausing alone cannot establish that isolation.

## Restore public access

Confirm the expected backends, [active publisher filtering](../../../apps/catalogue/api.md#requests), DNS, contact Secret and TLS claim. After discovery maintenance, verify the pair and the feed privately first. Never expose a probe, an old snapshot or an unverified index.

Run `kubectl -n music-data scale deployment/edge --current-replicas=0 --replicas=1`. Keep one writer. Check trusted HTTPS on all three hosts, both apps’ metadata, the [three API requests](../../../apps/catalogue/api.md#follow-a-release), denied paths, headers and recovery after a 429. TCP readiness alone cannot prove certificate issuance. Inspect error logs privately. Reuse the claim on restart. If lost, check DNS and issuer limits before reissuing via [HTTP-01](https://doc.traefik.io/traefik/reference/install-configuration/tls/certificate-resolvers/acme/). Never export `/tls/acme.json`.

## Withdraw

**Only for authorised retirement of all three public sites.** [Pause public access](#pause-public-access), remove the three dedicated A records pointing to that load balancer and verify the routes have closed. To end the extra charges, run `kubectl delete -k hosting/kubernetes/edge` from the deployed revision. This **deletes the TLS volume and keys**. Remove the dedicated `edge-contact` Secret. Verify the provider released the load balancer and disk, then check [private discovery](../README.md#reconnect-to-the-running-demo) again.
