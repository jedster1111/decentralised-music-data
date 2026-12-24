# 008C · Build the London cluster for Catalogue and Tap

**[Private demo verified](#private-rollout-and-handoff) · 23 December 2026.** [Reconnect to Catalogue](../../../hosting/kubernetes/README.md#reconnect-to-the-running-demo) from the approved workstation. Initial work on `codex/008c-private-cluster` started at `99f28403c71052244fe61dc6b535f93a4d53bf51`. [PR #2](#verification-after-merge) and [PR #3](#draft-pr-and-remote-checks-for-creation) are merged. Follow the [008 workflow](008-hosting.md#how-to-run-a-package).

**Demo.** Jed can review, apply and recheck the infrastructure plan remotely without running Terraform on his machine. An operator can read a real release through an authenticated port-forward. No public application route, DNS change or stored Kubernetes admin credentials in GitHub.

## Scope and acceptance

**First deployment.** Check [GitHub Actions and DigitalOcean Spaces](008c-spaces.md) during the actual deployment. There is no remote state to migrate. Use the existing private, versioned buckets in the dedicated project.

**Use London (LON1)** and confirm availability there. [Jed chose official Tap releases](../decisions.md#hosting-the-prototype) and accepted the specific Go TLS stall risk for live use. Start with the [008B pinned official digest](../../../compose.catalogue.yaml). Recheck [other advisories](008b-catalogue-runtime.md#tap-image-checks) before cloud discovery. Watch for upstream fixes and rescan replacements. Verify network isolation, DNS, resource limits, storage, log handling, alerts on a stuck relay cursor or blocked feed, and recovery with replay on the cluster.

**Before the first hosting push to the default branch**, coordinate with Jed. Include [the Pages safeguard](../decisions.md#hosting-the-prototype) in that change. Keep automatic checks. Isolate Pages deployment behind a dedicated manual trigger, reviewed revision and protected environment. Verify a normal push and manual check leave the live Player and its OAuth metadata unchanged. Use [008A’s operator checks](008a-hosting-review.md#operator-checks) for release, remote state, credentials and cost. Apply application manifests only from the approved workstation with kubectl and Kustomize.

**Before starting the billing clock**, establish the [GHCR release path](008-hosting.md#how-images-reach-the-cluster) for Catalogue and the [remote Terraform workflow](008-hosting.md#who-applies-changes). A [manual GitHub Actions workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) must exist on the default branch. Coordinate that release with Jed, who decides when to merge. Check visibility, make the approved image public and verify an anonymous pull by digest.

**Before applying**, show the affected resources, [monthly projection](008-hosting.md#what-it-would-cost), authorised spend and cleanup plan. Include the eventual edge and apps. Verify the plan explicitly sets `ha = false` before creation. [Once enabled, control plane HA cannot be disabled](https://docs.digitalocean.com/products/kubernetes/how-to/enable-high-availability/). Track the $25 operating budget separately from team spend alerts.

1. Use [Terraform for DOKS](https://docs.digitalocean.com/reference/terraform/reference/resources/kubernetes_cluster/). Pin provider versions and commit the dependency lock. Select an available region, supported Kubernetes release, VPC-native network, one fixed small Basic worker and included control plane. Record the maintenance window and [upgrade behaviour](https://docs.digitalocean.com/products/kubernetes/how-to/upgrade-cluster/). Restrict [control plane access](https://docs.digitalocean.com/products/kubernetes/how-to/add-control-plane-firewall/) to operators and document regaining access after an IP change.
2. Run [Terraform in automation](https://developer.hashicorp.com/terraform/tutorials/automation/automate-terraform). Check formatting and validate on pull requests without secrets. Use a trusted revision for the real plan and a [protected environment](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) for apply. Keep plans private and use a recoverable remote backend with [state locking](https://developer.hashicorp.com/terraform/language/state/locking). Set `skip_kube_config` on the DOKS resource to keep cluster credentials out of state. Apply only the reviewed plan. Verify a follow-up plan reports no changes.
3. Use separate, reviewed Kubernetes manifests for the workloads. Check rendered resources, server-side dry run and the actual diff. Pin the official Tap image and tested Catalogue image by digest.
4. Give Tap and Catalogue one replica each, individual [persistent volume claims](https://docs.digitalocean.com/products/kubernetes/how-to/add-volumes/) and a shared identifier for the matching pair. Document retention and replacement. Prevent overlapping consumers and writers during updates. Set requests, limits, probes and termination behaviour. Keep storage, credentials and service accounts separate. Drop unnecessary privileges, API tokens and writable mounts. Use internal Services and deny network access by default. Allow only required DNS, feed, PDS, identity, Tap and read traffic. Verify discovery cannot reach cloud metadata or private admin services. Resolve all private hosting blockers from 008A.
5. Start [profile discovery](../../../compose.discovery.yaml) with saved-cursor replay enabled. The local `TAP_NO_REPLAY=true` setting stays local. Follow [the three requests](../../../apps/catalogue/api.md) over port-forward. Replace each pod, verify the same claims and compare one URI and CID with the PDS. Confirm that only Catalogue consumes events. Never attach the observer to this Tap.

**Reviewer challenge.** Show that a pull request cannot publish packages, read state or apply changes. Check a second runner can recover the state and two applies cannot overlap. Reconcile the running image ID with the published manifest and source commit. Verify there is no public LoadBalancer, external workload port, admin endpoint or loose default access. Verify network policies from an unrelated test pod and review credential handling. Check the [reclaim policy](https://docs.digitalocean.com/products/kubernetes/how-to/add-volumes/) and cost of retained resources before any cleanup.

**Handoff.** Give [008D](008d-live-discovery.md) the exact revisions, resource inventory, baseline utilisation and running cost. Keep the cluster running between packages. Record any continuing charges. Don't destroy a shared resource to rehearse cleanup.

## Local review · 23 December 2026

**Initial checks before publication.** The [release and infrastructure runbook](../../../hosting/README.md) and [operator runbook](../../../hosting/kubernetes/README.md) cover preparation, paused resources, a network and storage challenge before starting discovery, replacement, monitoring and recovery. At this stage we left the release fields empty. The [later release review](#published-catalogue-image) records the verified SHA and public digest.

Try the local checks from the repository root with Node 26 and kubectl 1.36.1. Use [the image test](../../../hosting/README.md#try-the-safeguards-offline) to repeat the built-container checks.

```sh
npm --prefix hosting ci --ignore-scripts
node --test hosting/*.test.js
node hosting/kubernetes/check.js
```

- **CI and releases.** [Check](../../../.github/workflows/check.yml) has read-only permissions. The three privileged workflows require separate dispatches for the current reviewed main SHA. Compare the environment protections against [the checklist](https://github.com/jedster1111/decentralised-music-data/blob/405e4e69fb0a0039f9a1a39d5a92db11e0e9af55/hosting/README.md#secure-the-release-paths-first) before installing them. Verified action commits against the upstream release tags. Actionlint 1.7.12 accepted all four workflows. A clean archive of `bd944758d7922353e2c08e39ea46f5a35a1ba6ca` built linux/amd64 local image `sha256:289dbaca1f96fcce2f8ff6b2614558f0f44b9ab46ef3ed2acb84f59aeb67c8aa`. The script checked its layer files, history, source label and isolated Catalogue behaviour. No registry digest claimed.
- **Infrastructure.** [DigitalOcean lists bundled workers in LON1](https://docs.digitalocean.com/products/kubernetes/details/availability/). Verified the [2.115.0 release checksums](https://github.com/digitalocean/terraform-provider-digitalocean/releases/tag/v2.115.0) against the Registry signing key `FD1A66D489CF0676F4D61D73F82037E524B9C0E8`. The [provider source](https://github.com/digitalocean/terraform-provider-digitalocean/blob/v2.115.0/digitalocean/kubernetes/resource_kubernetes_cluster.go) uses `GetOkExists` and `ExpandHAFromConfig` for explicit false and skips downloading credentials when requested. A static HCL2 parser read the lock and module. All Terraform execution stays remote. Verify the actual HA setting in the private plan.
- **Cluster.** Offline Kustomize checks covered 19 resources, paired retained claims, restricted settings, service reachability rules, alert thresholds and rejection of private or mixed DNS answers. Ran the generated proxy code in the cached 008B image without networking. Three prohibited CONNECT requests returned 403. Local Compose keeps the four-host filter. The cluster proxy allows DNS and HTTPS tunnels to public IPv4 hosts to support independent publishers. It relies on a complete, current operator exclusion list. DNS and arbitrary public HTTPS remain possible. IPv6-only hosts, literal addresses and nonstandard ports can fail. Require Cilium enforcement and real negative tests before discovery. The attended watcher exits on blocked feeds or a stalled relay. It needs an operator present.
- **Independent review.** The reviewer checked `99f2840..bd94475`, repeated the image checks on the earlier local build and reproduced all seven hosting tests and offline rendering. We tightened the [original HCP client](https://github.com/jedster1111/decentralised-music-data/blob/594a16e17f946257e05cf0139a6984ff86a5182c/hosting/hcp.js) to require the [saved run state](https://developer.hashicorp.com/terraform/cloud-docs/api-docs/run#run-states), corrected Kustomize’s handling of pair identifiers like `on` and added a real single-writer contention test to the operator procedure. The reviewer repeated the checks. The standard suite passed 287 tests and both builds. ESLint reported no complexity warnings above 10 for hosting and the proxy. The repeated main-branch guards keep each privileged job independently readable. Reassess duplication when adding more releases.

## Feature branch checks

Jed authorised the feature branch push at `015623ff8644e1b187ff54baecfbb27401675a7c`. In [GitHub Actions run 51340629160](https://github.com/jedster1111/decentralised-music-data/actions/runs/51340629160) the application, image and Kustomize job passed. Terraform formatting and initialization passed with a warning that the read-only lock was unchanged. Validation failed. The signed `zh:` hashes covered the provider archives, but validation checked the installed Linux files and lacked the corresponding `h1:` hash.

We verified the linux/amd64 ZIP against the signed release list. Two independent calculations using [Go’s directory hash format](https://pkg.go.dev/golang.org/x/mod/sumdb/dirhash#Hash1) agreed on the unpacked checksum. Added it to the lock, retained all 16 signed ZIP checksums and kept `-lockfile=readonly`. Formatting, installation and validation now report separately. Eight offline hosting tests and actionlint passed.

Jed approved pushing the reviewed CI fix to the same feature branch. [Both jobs passed](https://github.com/jedster1111/decentralised-music-data/actions/runs/51341574980) at `594a16e17f946257e05cf0139a6984ff86a5182c`. GitHub ran Terraform formatting, backend-free initialization with the read-only lock and validation. The other job checked the applications, workflows, Kubernetes manifests and Catalogue image. No plan or apply ran.

## GitHub protection review · 23 December 2026

The initial read-only inspection below preceded [the changes Jed approved](#github-protections-in-place).

| Control | What GitHub showed before configuration | Original checks |
| --- | --- | --- |
| Default branch | `main` has no [classic protection](https://github.com/jedster1111/decentralised-music-data/settings/branches) or [ruleset](https://github.com/jedster1111/decentralised-music-data/settings/rules). | Require the `check` and `validate` jobs and block force pushes and deletion. Agree a review process that works for a sole maintainer. |
| [Deployments](https://github.com/jedster1111/decentralised-music-data/settings/environments) | Only `github-pages` exists. It permits `main` and no tags. Required reviewers are off and administrator bypass is on. | Protect Pages and set up `catalogue-release`, `hcp-plan` and `hcp-apply` with the same branch restriction, explicit approvals and bypass disabled. Test rejection. [Preventing self-review](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#required-reviewers) needs another eligible reviewer for runs Jed starts. |
| [Actions](https://github.com/jedster1111/decentralised-music-data/settings/actions) | Default token reads contents and packages. Actions cannot create or approve pull requests under the current setting. First-time fork contributors need workflow approval. No self-hosted runners or repository or environment secrets were listed. | All actions are allowed and GitHub does not enforce full SHA pins. The feature branch pins actions. Check compatibility before enforcing pins on the default branch. |
| [Pages](https://github.com/jedster1111/decentralised-music-data/settings/pages) | HTTPS enforced for `music.jedthompson.co.uk`. [Last successful deployment](https://github.com/jedster1111/decentralised-music-data/actions/runs/51246649084) came from a push to `main` at `29211cb65f4e6526fea845f8546a0936bbc83ce9`. | Capture the HTTP baseline before installing the manual deployment workflow. Check the deployment and assets again afterwards. |

[Dependabot alert #1](https://github.com/jedster1111/decentralised-music-data/security/dependabot/1) matches [008A’s Zod finding](008a-hosting-review.md#findings-and-retests), `GHSA-mrhx-c7xc-m3w5` on 3.25.76. Dependabot alerts, security updates and secret push protection were enabled.

## GitHub protections in place

On 23 December 2026 Jed approved the following controls. We saved them in GitHub and checked the settings again after reloading.

- [Protect main](https://github.com/jedster1111/decentralised-music-data/settings/rules/30324452) is active on the default branch, currently `main`. It blocks deletion and force pushes and requires the GitHub Actions checks `check` and `validate`. The bypass list is empty. It does not require a second maintainer to approve a pull request.
- [All four environments](https://github.com/jedster1111/decentralised-music-data/settings/environments) allow only the branch `main` and zero tags. Each requires `jedster1111` as reviewer, permits self-review and disables administrator bypass. This covers `github-pages`, `catalogue-release`, `hcp-plan` and `hcp-apply`. The latter two names match the proposed workflow. No service was connected and no credentials were added.
- No workflow was dispatched. A rejected deployment and successful approval remain to be demonstrated. The existing Pages workflow can still request deployment on a push to `main` until the manual workflow lands. Keep the fallback intact.

The HCP portal was signed in. [HCP Terraform](https://app.terraform.io/app/organizations) requested email verification before account linking. The Free workspace permissions remain unverified. Jed raised [HashiCorp’s December CI incident](https://discuss.hashicorp.com/t/hcsec-2026-64-security-update-regarding-hashicorp-ci-systems-updated-december-17-2026/78844). HashiCorp reported exposed internal credentials, verified the Terraform releases and reported no evidence of customer data access through a platform compromise. Hold HCP setup while considering alternatives.

## Spaces rehearsal

**Earlier design, superseded for deployment.** Work from `02373f6b3c299236e9bb231e0c597fabb4ad014c` on `codex/008c-private-cluster` replaced the unconfigured HCP client with a [marker that could only store a run ID](https://github.com/jedster1111/decentralised-music-data/tree/e9062e67ae40088b7d45eee65d3514455fe9d507/hosting/marker). The cluster module stayed separate for validation. We kept the protected GitHub environment names and used no DigitalOcean token. See [the current storage design](008c-spaces.md) for the first real deployment.

**Independent local checks.** On Windows we verified the [age 1.4.0 release digest](https://github.com/FiloSottile/age/releases/expanded_assets/v1.4.0) and used disposable keys with both supported key types. The reviewer could read the report and could not decrypt the binary. Apply recovered the exact bytes. An altered receipt failed. With simulated GitHub, Terraform and storage we exercised creation, update, replay rejection and a clean recheck. Separately, AWS CLI 2.33.17 made unsigned requests to a loopback test server. It handled empty history, a released lock, an active lock and a private upload retrieved by version. This tested the client and simulated responses only.

**Review fixes.** An empty bucket cannot reveal whether planning and apply used the same encryption key. The encrypted review binds a fingerprint of that key. Different keys stopped both creation and update in the simulation. A successful apply also required a new state version, a new lock version and a new release marker. Both buckets required versioning.

**Results at `5a250bb220c5bbf2359fc0c8a0c5a48d74a34bd3`.** The independent reviewer repeated the checks after the fixes. All 15 hosting tests passed, along with actionlint 1.7.12, Bash syntax, ESLint, Prettier and static HCL parsing. We checked the pinned Terraform ZIP digest against the signed release list. No Terraform ran locally. Offline Kubernetes rendering, all 287 application tests and both builds passed.

**Remote validation.** Jed approved the feature branch push at `d904f8dc0e52a53f5448c4b8aee08e4146c8fd74`. [Both required jobs passed](https://github.com/jedster1111/decentralised-music-data/actions/runs/51350324725). The [Terraform job](https://github.com/jedster1111/decentralised-music-data/actions/runs/51350324725/job/158644018437) checked formatting, initialised without a backend and validated the cluster and isolated marker modules. The push ran no plan, apply, image publication or Pages deployment.

**Limits of the evidence.** There was no shared state, provider access, paid storage or live deployment. These tests did not demonstrate first use on Spaces, contention between two runners, key rotation or recovery after a failed upload.

## Draft PR and Player baseline

[PR #2](https://github.com/jedster1111/decentralised-music-data/pull/2) opened as a draft against `main` from `codex/008c-private-cluster` at `d904f8dc0e52a53f5448c4b8aee08e4146c8fd74`. It includes the earlier 008A and 008B work. GitHub showed four successful checks across [the push](https://github.com/jedster1111/decentralised-music-data/actions/runs/51350324725) and [the pull request](https://github.com/jedster1111/decentralised-music-data/actions/runs/51351191125).

**Before merge, 23 December 2026 at 14:03 UTC.** GitHub showed [the active Pages deployment](https://github.com/jedster1111/decentralised-music-data/actions/runs/51246649084/job/158296055883) from `29211cb65f4e6526fea845f8546a0936bbc83ce9`. We fetched the five public files below from [Player](https://music.jedthompson.co.uk/) without cookies or sign-in. Each returned HTTP 200 at the original HTTPS URL without a redirect. We hashed the uncompressed response bytes.

| Path | Bytes | SHA-256 |
| --- | ---: | --- |
| `/` | 406 | `f95e6c98cc9b991de6000398fc046a7e37718ba7b34c7961f1801c3052e3ae7c` |
| `/client-metadata.json` | 875 | `40e16ec6cd13f72c3eda901d1a60daf3a916412a290f8600f8faeb6aded70532` |
| `/assets/index-B7Z6gY65.js` | 383074 | `0917f2b5150a7cf231297ec5574a72ebe8b54865d23b55cb97f5a86758718828` |
| `/assets/index-D5YFfcHq.css` | 9711 | `cb47f37091803e0728c4b85559ff9fe5f1082e3ba4a652210959e9a07b0fa4d8` |
| `/assets/dist-CazVC_cg.js` | 140571 | `bd7f3e3f1aa3e20fed61a337be73e2c6a07b992cc528adf95ebe4a15805db236` |

The downloaded scripts, including the lazy-loaded OAuth code, CSS and [client metadata](https://music.jedthompson.co.uk/client-metadata.json) matched the local build exactly. The HTML matched after removing Windows carriage returns from the local build. The client ID remains the metadata URL. The sole callback remains the Player root. The scope string and DPoP setting matched. This comparison did not exercise a login or write.

## Verification after merge

Jed squash-merged [PR #2](https://github.com/jedster1111/decentralised-music-data/pull/2) at [`e9062e67ae40088b7d45eee65d3514455fe9d507`](https://github.com/jedster1111/decentralised-music-data/commit/e9062e67ae40088b7d45eee65d3514455fe9d507). Its Git tree matches the reviewed `d904f8d` exactly. Local branch `codex/008c-trial-verification` starts at this merge and carries the pre-merge evidence from `2a15b6f`.

Both `check` and `validate` passed on the [push to main](https://github.com/jedster1111/decentralised-music-data/actions/runs/51352111229) and a fresh [manual Check](https://github.com/jedster1111/decentralised-music-data/actions/runs/51352425234) on the same SHA. We repeated the [comparison of five files](#draft-pr-and-player-baseline) at 14:10 and 14:11 UTC on 23 December. Both times the status, final URL, byte count and SHA-256 matched for every file. The OAuth client ID, callback, scope and DPoP setting were unchanged. The [same Pages deployment](https://github.com/jedster1111/decentralised-music-data/actions/runs/51246649084/job/158296055883) stayed active at `29211cb`. Neither run requested a deployment.

**Deliberate rejection.** With Jed’s approval we checked that `hcp-plan` still required his review, restricted deployment to `main` and held no secrets. We dispatched [Rehearse private Spaces state](https://github.com/jedster1111/decentralised-music-data/actions/runs/51353087581) at `e9062e6` with first use off. It waited for review. We rejected planning. GitHub recorded the expected failure, skipped apply and recheck, and reported [no assigned runner or steps](https://api.github.com/repos/jedster1111/decentralised-music-data/actions/runs/51353087581/jobs). No infrastructure command ran. The check demonstrates denial in this environment only. A successful approval and live backend behaviour remain untested.

## Catalogue release review

**Candidate `e9062e6`.** The 008C team tested a clean archive of the merged commit. The Linux amd64 Catalogue image passed the isolated runtime checks and layer inspection. The local platform manifest was `sha256:200ee1e86a934742d280dc559e23b146998a003f229218f2069ac9a4fc31beec` and the config was `sha256:a295bf3a9504233331019b77a7d4136b2fb86e94e59c9428ad52802f012639de`. The release job builds and tests its own image. Verify its digest separately.

**Findings.** Trivy 0.77.0 with the 23 December 07:13 UTC database reported no secrets or known vulnerabilities in the exported scratch image. Its inventory of Node and bundled code is limited. The larger build base had findings in BusyBox and npm tooling, which the runtime omits. The build still depends on trusted tooling. The lockfile audit again reported 22 high entries from [one Zod issue](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). The reviewer found Zod 3.25.76 in the bundle and no affected path from Catalogue requests or music records. The [browser OAuth risk](008a-hosting-review.md#findings-and-retests) remains separate. Tap is a different image.

**GitHub controls.** The signed-in owner view showed no existing packages and the repository listed zero packages. The `catalogue-release` environment required Jed’s approval, permitted only `main` with no tags or bypass and had no secrets. The workflow gets package write permission in that job only. Check the tag is still unused before dispatch. A fresh dispatch can overwrite a tag.

## Published Catalogue image

Jed authorised one publication of `e9062e67ae40088b7d45eee65d3514455fe9d507` at `ghcr.io/jedster1111/decentralised-music-data/catalogue`, with private verification before making the package public. [Publish Catalogue #1](https://github.com/jedster1111/decentralised-music-data/actions/runs/51354056963) waited for approval and ran once on that commit. The [job](https://github.com/jedster1111/decentralised-music-data/actions/runs/51354056963/job/158656859624) checked the image and revision before push, rechecked the tip of `main`, pushed the full commit tag and successfully compared the downloaded image ID with the tested ID.

**Visibility differed from the plan.** The package and its settings already showed **Public** at the first inspection after push. The private verification interval was lost. We made no visibility change. [The registry guide](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry) describes a private default. [The Actions guide](https://docs.github.com/en/packages/managing-github-packages-using-github-actions-workflows/publishing-and-installing-a-package-with-github-actions#default-permissions-and-access-settings-for-packages-modified-through-workflows) describes inheritance from the publishing repository, consistent with what we saw. Require approval for public access at the first push in future.

| Verified identity | SHA-256 |
| --- | --- |
| Linux amd64 manifest from push, workflow pull, summary, [registry version](https://github.com/users/jedster1111/packages/container/decentralised-music-data%2Fcatalogue/1830254691) and anonymous pull | `c1ce39d56ce66ffe93aba6552ca2a8b18539da231b7a1a9cde1357aa9d8b978d` |
| Manifest config and runner’s tested image ID | `e3a2e254e6f827923173eef94517e8ddf7fdb2ce7c0d7d202a3eb5e82fdd2a45` |

GitHub listed one tagged version and no untagged versions. A pull by manifest digest with an empty Docker config succeeded. The downloaded image has five layers, the expected repository and revision labels and user `10001:10001`. The isolated [runtime checks](../../../scripts/checkCatalogueImage.js) passed without external networking. Publishing an image did not expose a running Catalogue API.

**Independent verification.** The team verified the manifest, config and all five layers. All 13 filesystem entries matched the clean local build, including file contents, permissions and symlinks. The reviewer independently reproduced the 586,093-byte JS bundle with SHA-256 `50a016e18691eb63c4d3524aa727f6bc969e6434957f6d274c8e664d69d8d667`. [The local pin](../../../hosting/kubernetes/release.json) at `a669be9` uses the registry manifest. The offline render applied that digest and the source revision to Catalogue and the proxy, preserved Tap’s digest and kept all three workloads at zero replicas. All 15 hosting tests passed.

## Creation workflow and account check

On `codex/008c-trial-verification` the 008C team replaced the marker in `b180292` with a first-use workflow. It checked for an empty backend and created an encrypted report. [GitHub review](#github-plan-review) replaced that report.

The [read-only check on 23 December](008c-spaces.md#read-only-check-on-23-december) found the $12 worker, `1.36.6-do.4`, an existing London default VPC and no team spend alerts. Jed prefers to keep the private cluster for 008D. This establishes a planning target of $17.90/month plus tax and usage. No resources were created or reserved. The stock, actual plan, credentials and billing settings need confirmation at deployment.

## Tap review for private discovery

**Official image retained.** The newest upstream Tap tag found on 23 December was still [v0.1.10](https://github.com/bluesky-social/indigo/tree/4f47add43060c27e8a37d9d76482ecddf001fcd8/cmd/tap). The image labels matched that revision and the anonymous digest pull succeeded. An offline Trivy 0.77.0 rescan using the cached database repeated the [008B](008b-catalogue-runtime.md#tap-image-checks) counts, 116 Alpine and 116 Go matches. Neither image had secret findings. The Catalogue scratch image returned no vulnerability matches. This scan cannot clear bundled JavaScript.

- **TLS trust.** [GO-2026-6809](https://pkg.go.dev/vuln/GO-2026-6809) concerns certificate trust. The official Tap bundle contained one of the [three affected root keys](https://aws.amazon.com/security/security-bulletins/2026-150-aws/). In `f46118d`, the [renderer](../../../hosting/kubernetes/render.js) uses Node’s built-in roots and rejects all three keys. It mounts the result read-only and sets [both Go overrides](https://github.com/golang/go/blob/go1.25.8/src/crypto/x509/root_unix.go). With Node 26.15.1 the isolated amd64 container read 118 roots with zero matches, versus 146 with one match in the image. The mount flags confirmed read-only access. Verify [the mounted bundle and live connections](../../../hosting/kubernetes/README.md#verify-taps-tls-roots) on DOKS. An old publisher certificate chain may fail.
- **Availability.** [GO-2026-6090](https://pkg.go.dev/vuln/GO-2026-6090) describes a client affecting a TLS server. Tap’s internal channel serves plain HTTP and WebSocket. Keep it private. Tap still connects out over TLS. Jed accepted [GO-2026-4870](https://pkg.go.dev/vuln/GO-2026-4870). Other dependency and availability risks remain. Limit resources, keep credentials off the pods and watch the relay cursor, queues and recovery while Tap is running.
- **Record decoding.** The [firehose](https://github.com/bluesky-social/indigo/blob/4f47add43060c27e8a37d9d76482ecddf001fcd8/cmd/tap/firehose.go) and [resync](https://github.com/bluesky-social/indigo/blob/4f47add43060c27e8a37d9d76482ecddf001fcd8/cmd/tap/resyncer.go) use [atdata.UnmarshalCBOR](https://github.com/bluesky-social/indigo/blob/4f47add43060c27e8a37d9d76482ecddf001fcd8/atproto/atdata/data.go). That function and the [CAR reader](https://github.com/ipld/go-car/blob/92d28eb23ba4/car.go) use [go-ipld-cbor with refmt](https://github.com/ipfs/go-ipld-cbor/blob/v0.1.0/encoding/unmarshaller.go). We found no use of the [affected go-ipld-prime decoders](https://github.com/ipld/go-ipld-prime/security/advisories/GHSA-w239-58x2-q8p5) on those paths. The dependency remains in the image.
- **Alpine.** The Tap executable linked only musl. The dynamic symbol list included `qsort` and omitted `regcomp` and `iconv`. The [musl advisory](https://github.com/advisories/GHSA-qrwv-475h-2439) places the 64-bit input size beyond this pod’s 512 MiB limit. This inspection covers Tap itself. Other programs remain in the image. Keep the official digest under review before public use.

**Local verification.** The 008C lead coordinated implementation and independent review of both changes. All 23 hosting tests, offline Kubernetes rendering, actionlint, Bash syntax, static HCL parsing, ESLint and Prettier passed. The render produced 20 resources with all three deployments stopped. Three Catalogue channel tests timed out under the local sandbox. With loopback access, `npm run check` passed all 287 tests and both builds. Terraform has not run on these changes.

## Draft PR and remote checks for creation

Both jobs passed on the [main push](https://github.com/jedster1111/decentralised-music-data/actions/runs/51362382719) after Jed merged [PR #3](https://github.com/jedster1111/decentralised-music-data/pull/3). London setup began on `codex/008c-london-trial` from `38901cf`.

## London cluster

### London setup verification

On 23 December both private LON1 buckets showed versioning enabled, restricted listings and CDN off. The [quoted costs and team alerts](008c-spaces.md#read-only-check-on-23-december) cover the cluster and storage. The approved configuration is one small worker with HA off. No public application endpoint or larger worker is approved.

[Run 2](https://github.com/jedster1111/decentralised-music-data/actions/runs/51384291005) stopped during receipt storage. [PR #4](https://github.com/jedster1111/decentralised-music-data/pull/4) removed the extra write. [Run 3](https://github.com/jedster1111/decentralised-music-data/actions/runs/51388096768) passed planning, then we cancelled it before apply to replace the workstation review process. Neither run created the cluster. Do not reuse those plans.

### GitHub plan review

Branch `codex/008c-github-review` starts at `ca90467312a9c6170a31613407d718d2eb97bdc1`. Jed chose to review the [validated changes](../../../hosting/README.md#plan-approve-and-recheck) in the GitHub run summary. Each protected environment retains nine deployment settings after retiring the three age secrets. The [plan file](008c-spaces.md#access-and-approval) stays private. Keep the existing state encryption key and its recovery copy.

Both London buckets have moved to **Decentralised Music Data**. We revoked the obsolete workstation review key. [PR #5](https://github.com/jedster1111/decentralised-music-data/pull/5) names the cluster, VPC and Kubernetes namespace `music-data`. Move the cluster through the DigitalOcean panel after creation so the workflow needs no project management permissions. VPCs remain team-wide.

### Terraform CLI

Branch `codex/008c-terraform-cli` starts at `172542259dffe4845a80c55e1f8f81e8e86506bf` after [PR #5](https://github.com/jedster1111/decentralised-music-data/pull/5). [Run 4](https://github.com/jedster1111/decentralised-music-data/actions/runs/51393090144) planned two additions. After approval, Terraform started applying and returned an error. DigitalOcean showed the dedicated London VPC and a state file. No Kubernetes cluster or current lock was visible. The wrapper discarded Terraform’s error, so the cause is unknown.

Use the [same Terraform configuration and backend](../../../hosting/terraform/main.tf). The [workflow](../../../.github/workflows/infrastructure.yml) now calls the CLI directly. Review the next plan against the current inventory. The expected change is a single new cluster on the existing network. Rebuilding dedicated resources is fine if simpler. The default VPC is outside this deployment.

### Resume from the saved network

Can Terraform reuse run 4’s VPC and propose only the missing cluster? Local branch `codex/008c-london-resume` starts at `b67147e28188cd29dbae3260d0447df6d909de18` after [PR #6](https://github.com/jedster1111/decentralised-music-data/pull/6). The merged tree matched `beb4322`. Both [main checks](https://github.com/jedster1111/decentralised-music-data/actions/runs/51395997289) passed.

**23 December 2026.** The dedicated London network matched the configured range and had no members. DigitalOcean listed no clusters, volumes or load balancers. It still offered the $12 worker in London and listed `1.36.6-do.4`. Both buckets showed versioning enabled, restricted listings and CDN off. The state file was visible without a current lock. Both GitHub environments required Jed’s review on main with bypass disabled.

**Review.** The implementer and independent reviewer found no reason to add another wrapper or rehearsal. The backend and resource addresses were unchanged. All five hosting tests and offline Kubernetes rendering passed. Three channel tests timed out in the sandbox. With loopback access, `npm run check` passed 287 tests and both builds.

**[Run 5](https://github.com/jedster1111/decentralised-music-data/actions/runs/51397465626) recovered the VPC from state.** The [plan job](https://github.com/jedster1111/decentralised-music-data/actions/runs/51397465626/job/158807744928) initialised the encrypted backend and saved a private plan. The VPC showed `no-op`. The only addition was the London cluster with one `s-1vcpu-2gb`, HA and autoscaling off, and the firewall enabled for one address. No updates or destroys. The reviewer agreed the result matched inventory. DigitalOcean still listed no clusters after planning.

**[Apply failed with HTTP 401](https://github.com/jedster1111/decentralised-music-data/actions/runs/51397465626/job/158808346155).** Before Jed approved, the workstation’s public IPv4 matched the local setup record and its patch matched the available `1.36.6-do.4`. GitHub showed no subsequent setting changes. The job verified the saved plan, then failed on `digitalocean_kubernetes_cluster.music_data`. The follow-up plan did not run. Run 4’s cause remains unknown.

**After the failure.** The dedicated VPC was empty. No cluster, new worker, volume or load balancer appeared. The state file remained, with no current lock visible. The existing Spaces subscription costs $5/month. A worker would add $12/month, with 9 GiB of disks later bringing the private estimate to $17.90/month before tax and usage.

**Review.** The implementer and reviewer traced the failure to the likely initial cluster request. The [provider waits ten seconds before polling](https://github.com/digitalocean/terraform-provider-digitalocean/blob/v2.115.0/digitalocean/kubernetes/resource_kubernetes_cluster.go#L1133-L1147) and the step failed in about two seconds. The intended apply token showed all nine expected scopes and 30 days remaining, but DigitalOcean reported no previous use. GitHub conceals the value, so we could not establish which token it used. [DigitalOcean documents 403 for missing scopes](https://docs.digitalocean.com/reference/api/create-personal-access-token/). We found no reason to widen permissions.

### Retry with a regenerated token

**[Run 6](https://github.com/jedster1111/decentralised-music-data/actions/runs/51402666964) repeated the 401.** With Jed’s approval we regenerated the nine-scope DigitalOcean token, compared the replacement with the value entered in `hcp-apply` and confirmed GitHub updated `DIGITALOCEAN_TOKEN`. Planning credentials stayed unchanged. The fresh plan on `b67147e` proposed only the cluster. Jed approved both jobs. [Apply](https://github.com/jedster1111/decentralised-music-data/actions/runs/51402666964/job/158826429784) verified the checksum and failed on the cluster at 18:12:23 UTC on 23 December 2026. Terraform skipped the follow-up plan.

**Inventory.** No cluster, new worker, volume or load balancer appeared. The dedicated network was empty. The state file was present with no current lock listed. The existing $5/month Spaces subscription continues.

**Diagnosis.** The [run 4 apply job](https://github.com/jedster1111/decentralised-music-data/actions/runs/51393090144/job/158793190390) passed [team and cluster reads](https://github.com/jedster1111/decentralised-music-data/blob/172542259dffe4845a80c55e1f8f81e8e86506bf/hosting/cluster.js) with the previous credential. Run 6 used the read-only plan token for refresh. The regenerated apply token has yet to demonstrate a successful API read. The panel still showed no previous use. That indicator alone cannot establish the cause.

### Local review of apply access

Can the apply token read the expected team and list Kubernetes clusters? Jed chose two reads in the existing [apply job](../../../.github/workflows/infrastructure.yml) after the repeated 401. Both run after checksum verification and before the locked apply. The step uses the existing token and team ID. It prints the operation and HTTP status and withholds the response body. [The operator guide](../../../hosting/README.md#stop-and-reconcile) explains which failure to investigate. The Terraform configuration and permissions are unchanged.

**Checked locally.** The reviewer found no blocker. Five hosting tests, actionlint 1.7.12, the offline Kubernetes render and `npm run check` with loopback access passed, including 287 tests and both builds. We ran the extracted Bash step with dummy responses and real jq. Matching account and cluster reads passed. Account 401, wrong team, cluster 401, malformed cluster data and a redirect each stopped execution without printing the dummy private values. A wrong team returned HTTP 200, so we added a message for unexpected response data and repeated all six cases.

### Run 7 · Both reads passed

Local branch `codex/008c-cluster-response` starts at `8fae56ab7b90b4301dc64115d5a3cba3f42a4fed` after [PR #7](https://github.com/jedster1111/decentralised-music-data/pull/7). The [branch](https://github.com/jedster1111/decentralised-music-data/actions/runs/51413968550), [PR](https://github.com/jedster1111/decentralised-music-data/actions/runs/51414020151) and [main](https://github.com/jedster1111/decentralised-music-data/actions/runs/51414337105) checks passed. The merge matched the reviewed tree.

[Run 7](https://github.com/jedster1111/decentralised-music-data/actions/runs/51414698114) proposed only the London cluster. Jed approved both jobs. [Apply](https://github.com/jedster1111/decentralised-music-data/actions/runs/51414698114/job/158868181952) verified the plan checksum, confirmed the active account and expected team, and read the cluster list. Both reads returned HTTP 200. The cluster resource returned HTTP 401 less than two seconds later. The follow-up plan was skipped.

**Independent review.** This isolates the failure to the creation path. The filtered error omits the exact request and request ID. No cluster, new worker, volume or load balancer appeared. The VPC was empty and the state file remained with no current lock listed. Spaces continues at $5/month. We left permissions unchanged.

### Run 8 · London cluster

**23 December 2026.** Jed approved a fresh 30-day DigitalOcean token with the same nine scopes plus [`tag:create`](https://docs.digitalocean.com/reference/api/scopes/tag/create/). We verified the value in the GitHub editor before saving it to `hcp-apply` → `DIGITALOCEAN_TOKEN`. The plan token and Terraform configuration stayed unchanged.

**[Run 8](https://github.com/jedster1111/decentralised-music-data/actions/runs/51418377554)** used the same `8fae56a` as run 7. Jed approved both jobs. The plan reused the dedicated VPC and proposed only the cluster. The operator IPv4 still matched the setup record. [Apply](https://github.com/jedster1111/decentralised-music-data/actions/runs/51418377554/job/158882719750) verified the checksum and passed both API reads. At 19:30:12 UTC DigitalOcean began provisioning `music-data` in LON1.

**Why the new scope matters.** The [Terraform configuration](../../../hosting/terraform/main.tf) specifies no tags, yet the live node pool has `terraform:default-node-pool`. The implementer and independent reviewer agreed that the extra permission likely explains why the request succeeded. The token also changed, so this test cannot establish the precise cause of the earlier 401s. Keep [the extra scope on apply only](../../../hosting/README.md#access). No support request was sent.

**Verified.** Both reads returned HTTP 200. Terraform added one resource and the follow-up plan reported zero additions, changes or destroys. The state bucket listed the lock during apply and only the state file afterwards. All five local hosting tests passed.

**Running inventory.** DigitalOcean showed `music-data` on `1.36.6-do.4` with one running `s-1vcpu-2gb` in the dedicated VPC. The control plane firewall allows one /32. The reviewed plan had HA and autoscaling off. The maintenance window starts Sunday at 03:00 UTC. No volumes or load balancers appeared. The $12/month cluster and $5/month Spaces subscription bring the estimate to **$17/month** before tax and usage.

**After apply.** With Jed’s approval we moved only the cluster to **Decentralised Music Data**. The panel showed one cluster and both buckets there. We revoked the superseded nine-scope apply token and confirmed the new ten-scope token remained. It expires on 22 January 2027. Check credential expiry before the next Terraform run.

## Private rollout and handoff

Branch `codex/008c-private-rollout` starts at `2f6e727de5b187cedeb21f3d71f784bee7831116`. On 23 December 2026 Jed approved the private deployment. The operator used the manifests and proxy at that revision, [Catalogue’s pinned release](../../../hosting/kubernetes/release.json) and [the pinned official Tap](../../../hosting/kubernetes/workloads/tap.yaml). The implementer repeated both anonymous pulls, checked the amd64 revisions, confirmed the latest Tap tag and matched the earlier same-day scan inputs. No fresh vulnerability database was available. All five hosting tests, the offline render and `npm run check` passed, including 287 tests and both builds.

**Demo.** Through an authenticated loopback port-forward, [the three reads](../../../apps/catalogue/api.md#follow-a-release) found **The Tide Tables → North Pier (Single) → Loud Bark**. The recording key `3n5c54naqvk2l` matched the publisher’s PDS by full URI, CID `bafyreiefsmbablfmwaytnkmunfit7thesjaop3vbuf4zwpsthfa2vrvgv4` and complete value. We repeated the comparison after replacing Tap and again after replacing Catalogue. Health, readiness and feed each returned 200 on all three passes.

**Storage and recovery.** We reviewed server-side dry runs and diffs, installed isolation first and created both claims with the applications scaled to zero. Pair `music-data-01` has 4 GiB for Catalogue and 5 GiB for Tap, both `Retain`. For each empty disk the scheduler refused the second mount specifically for a `ReadWriteOncePod` conflict. After the first pod stopped, its successor read and removed the marker written as UID 10001.

We stopped each writer separately and verified zero old pods before starting its replacement. Both original claim, PV and provider volume identities matched afterwards. With Tap stopped and no WAL present, SQLite’s normal read-only mode failed on the read-only mount. Immutable mode read saved cursor `36788695144`. We removed the reader before restarting Tap. The live cursor reached `36788725120` after reconnect. The [watcher](../../../hosting/kubernetes/watch.js) alerted when Tap was down and recorded three advancing samples between 20:02:11 and 20:02:43 UTC. Catalogue retried during Tap startup. Allow for reconnect backoff before judging the feed.

**Private access.** The cluster API denied anonymous namespace listing with 403. The default service account lacked pod creation and secret read access. Operators with DigitalOcean team administration remain trusted. All three workloads ran on the expected digests with read-only roots and no service account token. Only ClusterIP Services exist. No ingress, load balancer, public DNS or Player changes. We closed the tunnel and removed the temporary workstation kubeconfig. Keep the restricted operator inventory outside Git.

**Network and logs.** Temporary pods verified Catalogue → Tap → proxy and proxy → DNS and HTTPS. Cilium recorded policy drops for forbidden paths, including from a separate namespace. Direct metadata, worker, API, private listener and unauthorised service connections timed out. The proxy refused local, metadata and API targets with 403. A temporary Node TLS client exited 139. The isolated handshake with explicit bundled roots succeeded with TLS 1.3 to Player. The mounted Tap root hash matched the reviewed bundle. Real discovery delivered eight acknowledgements. Kubelet reported five 10 MiB files per container. Probe log directories disappeared after deletion. Tap and proxy logs were empty and a rejected Catalogue request left no query marker.

**Snapshot around 20:03 UTC.** The node reported 920m CPU and 1,499,992 KiB allocatable memory. Nine system pods used about 37m and 556 MiB. All three application pods were ready with zero restarts. Tap used 86m and 18 MiB, proxy 24m and 49 MiB, Catalogue under 1m and 21 MiB. The two volumes reported 565,248 and 53,248 bytes used respectively for Tap and Catalogue. One retained profile, both queues empty and relay cursor `36788790837`. The replacement Tap pod received 468,825,290 bytes and sent 947,168 bytes in about 173 seconds. Proxy traffic includes the same relay stream. Use public interface counters for the transfer forecast.

**Independent review.** No blocker for the private demo. Mixed and changed DNS answers used injected inputs with the mounted resolver. A controlled live redirect remains untested. The watcher needs an attended terminal. Run it when checking discovery. The short sample cannot establish steady costs or missed-edit recovery.

**Keep running privately.** The $12 worker, $5 Spaces subscription and $0.90 retained disks total **$17.90/month** before usage and tax. The bandwidth report predated this deployment. Pausing the pods leaves those charges in place. [008D](008d-live-discovery.md) can measure sustained traffic and test a missed edit once agreed. No public rollout or rebuild has been authorised.
