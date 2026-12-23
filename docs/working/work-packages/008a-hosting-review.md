# 008A · What needs fixing before we go public?

**Proposed · start here.** Follow the [008 workflow](008-hosting.md#how-to-run-a-package). Record the local branch and starting commit here when work starts.

**Demo.** Give Jed a short assessment of what a visitor, a publisher and an operator can each affect. Show which protections we can test locally and which need the real cluster. This package changes documentation only. No provider writes, new public endpoints or live account changes.

## Evidence to collect

1. Trace [the apps](../../architecture.md) from browser to PDS and from relay to [Tap](../../../compose.discovery.yaml), [index](../../../apps/catalogue/index.ts) and [API](../../../apps/catalogue/api.ts). Mark credentials, stored data, who controls each input and what leaves the cluster. Include build artefacts, registry, Terraform state, DNS, logs and the Kubernetes API.
2. Review [session checks](../../../shared/useSession.ts), both sets of write scopes, callback handling, third-party embeds and untrusted display data. Inspect the two production builds and the separate Catalogue runtime. Recheck dependency and image advisories against resolved versions. For [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), trace where the affected validation runs. The [previous override broke OAuth](../decisions.md#dependency-maintenance). A package listing alone can't establish reachability.
3. Review [discovery](007d-discover-publishers.md) independently of HTTP. Include Tap's outbound repository and identity requests, access to private services and cloud metadata, untrusted records, inactive publishers still accessible by release URI, storage growth and recovery. Check the [query work](../../../apps/catalogue/queries.ts) for an empty or broad search, many releases and repeated track references. Consider what happens when the same Node process is also acknowledging events.
4. Confirm the [cost and release assumptions](008-hosting.md), including available region, worker sizes, existing DNS ownership, certificate renewal, image storage, operator access and how to publish a reviewed revision. List missing access by role without copying credentials. Leave current Player hosting intact.
5. Check the [remote Terraform proposal](008-hosting.md#who-applies-changes). Identify how to initialise, lock and recover private state without local Terraform, how to scope and rotate cloud credentials and how to keep plans out of public logs and artefacts. For application deployment, compare operator access, a separate deployment job and in-cluster reconciliation against the [control plane firewall](https://docs.digitalocean.com/products/kubernetes/how-to/add-control-plane-firewall/). [GitHub advises against allowing its entire hosted runner IP ranges](https://docs.github.com/en/actions/reference/runners/github-hosted-runners). Bring the trade-off to Jed before choosing a new deployment path.

## Acceptance and review

- Append a prioritised table with evidence, possible impact, mitigation, next package and a concrete retest for each finding. Distinguish demonstrated behaviour, plausible exposure and unknowns. Classify each as blocking the **private trial**, blocking **public release**, or safe to defer with a reason. Assign fixes to the relevant briefs.
- Show one risk the edge can reduce and one it cannot. Use [OWASP's resource limits](https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/) to inform local regression cases. Use source, fixtures, configuration and ordinary read-only checks. Keep third-party services out of traffic tests.
- **Reviewer challenge.** Independently trace one browser write and one unsolicited publisher update. Check that every blocker has an owner and a pass condition, including any effect on the already public Player. Escalate an immediate concern to Jed as soon as it is confirmed.

**Handoff.** Recommend proceed, amend or stop, with reasons. Show Jed any change to visibility, supported records or cost before adopting it. Pass the test cases to [008B](008b-catalogue-runtime.md).
