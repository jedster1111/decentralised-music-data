# 008B · Run Catalogue from a deployable image

**Active · after [008A](008a-hosting-review.md).** Local branch `codex/008b-catalogue-runtime` starts at `8f531eaf0d04c5eef1de793cf8503fa1840bec1d`. Follow the [008 workflow](008-hosting.md#how-to-run-a-package).

**Demo.** A reviewer starts a built image, browses a release and restarts against the same index. The current [local workflow](../../running-catalogue.md) still works. No cloud resources or public listeners.

## Scope

[The command](../../../package.json) currently generates bindings and builds on every start. [The server](../../../apps/catalogue/catalogue.ts), [Tap client](../../../apps/catalogue/tap.ts) and [browser origin](../../../apps/catalogue/api.ts) assume loopback. Keep those safe local defaults. Give the hosted deployment explicit, validated configuration for its own network, storage and Player origin.

## Demo and acceptance

Use the [008A regression cases](008a-hosting-review.md#local-cases-for-008b) for requests, ingestion and dependency checks. Before connecting live discovery, address [Tap image and network isolation findings](008a-hosting-review.md#findings-and-retests) and recheck the selected image. Preserve current visibility in the private trial. Cover both direct and cross-publisher reads in tests for the [pending decision](../decisions.md#hosting-the-prototype).

1. Build from a clean checkout using the lockfile and supported Node version. Run the prebuilt entry point as a non-root user with only required runtime files and writable paths. Inspect the image contents and history for local keys, databases, credentials and development tools. Record version, digest or local image ID, size and the exact build and start commands.
2. Exercise discovery and read-only serving on a private container network. Use a new, disposable Tap/index pair for a short live check with the [007D settings](007d-discover-publishers.md#try-it-locally). Confirm a real recording against the PDS, restart Catalogue and check it again. Stop the local feed. Test bad configuration, unavailable Tap, graceful shutdown, failed storage and reconnect. Preserve commit-before-acknowledgement and redelivery behaviour.
3. Distinguish process health, ability to answer reads and feed progress. A quiet catalogue can have a healthy feed. An unreachable relay can leave readable, stale results. Give the operator separate signals and document what Player sees in each case. Avoid logging raw error bodies or secrets.
4. Implement the assigned 008A safeguards. Specify numeric limits for requests, synchronous query work, expanded responses and ingestion. Test below, at and over each limit offline. Bound the work **before** building large results. Return a documented error or explicit continuation when a full answer cannot be given. Never silently drop track positions, return a partial result as complete or report a failure as no matches. Verify a subsequent normal record and request still succeed.
5. Repeat the [HTTP walkthrough](../../catalogue-api.md) against the image. Keep ordinary clients without an Origin header working. Test the allowed browser origin, another origin and the existing local origin separately. Update the API guide for changed behaviour and run the image test alongside `npm run check`.

**Reviewer challenge.** Reproduce from the image without mounting the checkout. Test repeated references, missing recordings, an invalid replacement and a failed write followed by retry. Check that bounded responses also bound database work. Report any case that would need a shared format change to Jed first.

**Handoff.** Leave startup, shutdown, probe and storage requirements, measured image size, regression results and remaining 008A items for [008C](008c-private-cluster.md).
