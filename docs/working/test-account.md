# Test account setup and migration

**Historical setup, already complete.** These commands describe the original four saves. The [migration](../../scripts/migration.js) stops if extra saves exist. Do not rerun it to set up the apps or remove later saves to make it pass. Use the [current setup](../../README.md#run-player-and-artist).

## Migrate the original public saves

Run `npm run migrate` to check the test account and preview the batch without signing in. It compares all five collections with the [four original saves](../../scripts/original-saves.json) and the validated current examples. Keep `.music-seed-keys.json` in place.

Only the test account operator should run `npm run migrate -- --publish`. Review the batch before entering a temporary app password at the hidden prompt. Blank Enter cancels. The batch updates Radiohead in place, creates one release and two tracks with their original keys and deletes the three old records. Their AT URIs change. Anyone may retain the public data. Revoke the app password afterwards.

The batch requires the repository commit observed before inspection. If the repository changes or the outcome is unclear, rerun the preview. A completed migration reports four verified saves. Repeating the publish command then repairs the local key mapping without signing in or writing again. Unexpected or partial records stop the migration.

## Seed the dedicated test account

**The public migration is complete.** The local seed keys now point to the four migrated saves. Use the seed script only for the original setup or to verify an exact match.

Run `npm run seed` for an offline preview of the four example records and the target account. The proposed keys can change until the first publish attempt.

Only the operator of `music-data-test.bsky.social` should run `npm run seed -- --publish`. This creates **public records** that others can retain after deletion. Review the printed records and target before entering a temporary app password at the hidden terminal prompt. Press Enter with no password to cancel. Revoke the app password after testing.

The script checks the expected DID and PDS, creates the four saves in one batch and reads them back to print their AT URIs and CIDs. Keep the ignored `.music-seed-keys.json` file for retries. It contains record keys only. If a request times out, repeat the same command with that file intact. Matching saves are reported without writing again. Unexpected saves stop the script.
