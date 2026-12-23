# Who published the record and who made the music?

**Possible future workstream after [007](work-packages/007-catalogue.md).** Jed wants to leave open whether the project should assess claims of authorship and how it might do that. The principle to keep is that a listener should be able to tell who made a claim and who the claim is about.

## What should a search for Aphex Twin find?

The Tide Tables published the test [release](../../examples/catalogue/release/3n5byzkyd4l2i.json) and [recording](../../examples/catalogue/recording/3n5byzkyd4k2i.json) of *Windowlicker*. Both credit Aphex Twin. In [007E](work-packages/007e-player-catalogue.md#live-trial--23-december-2026), searching for “Aphex Twin” returned no results because [Catalogue searches publisher profiles](../lexicons.md#current-app-support). The index had no matching profile.

A listener looking for music might still expect to find the track. Could search show *Windowlicker* under “Credits for Aphex Twin” with “Published by The Tide Tables” alongside it? Would creating an artist page from that credit make it look as though Aphex Twin had joined the network or approved the release?

## Where the distinction matters

- **A missing profile.** A band could credit itself on every release without creating a profile. Finding those records would require a way to discover the repository as well as a way to search credits.
- **A guest appearance.** In the [catalogue draft](artist-catalogue.md#who-performed-on-the-crossing), The Tide Tables credit Kai before Kai has an account. Even the proposed link to Kai's account would still be a statement by the band. Kai may never have seen it.
- **A false claim.** Someone could create a profile called Radiohead and publish the band's catalogue while pretending to represent them. A musician using their genuine profile could also claim someone else's work as their own. In both cases the profile and credit could agree.

The account identifier (DID) tells us which repository published a record. A [credit](../lexicons.md#where-the-credit-comes-from) tells us whom the publisher names. Establishing who actually created the music is a separate question.

## What would help a listener judge a claim?

An artist's website could link to their account. A label could vouch for that account. A collaborator could confirm their part in a particular recording. Each answers a different question. How should a listener interpret missing or conflicting evidence, especially for an independent musician without a label?

Who should act on that evidence, if anyone?

- What should the shared records preserve so another client can trace a claim to its source?
- Could artists or listeners dispute a credit or offer a correction? How might two independent catalogues handle the same report differently?
- Should Player choose which catalogues to trust, let listeners choose, or simply show who made each claim?

**A first comparison.** Show the same search as a directory of publisher profiles and as a list of music matching a credit. Include a guest without a profile and two accounts using the same name. Can a listener find the music and explain who published it, who received credit and whether anyone else confirmed that credit?
