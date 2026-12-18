# Before You Join

**Which shipping note belongs to order 7?** North has orders `007` and `7`. South has its own `7`. If a spreadsheet flattens the first two codes to a number, the right answer depends on history the file has lost. This offline exercise gives an agent four searchable rules and a small decision model that makes a wrong guess observable.

| What the agent receives | Action | Reason |
| --- | --- | --- |
| North, numeric 7 | Hold North | Two distinct originals explain the same number |
| North, original text 007 | Friday only | Exact, unique pair |
| North, original text 7 | Two boxes | A different record |
| South, original text 7 | Pickup | Independent shop |

## Run

Use Node.js 22 or 24. The first command uses only Node. For full replay install the locked tools with pnpm 11, then run the third command. Replay uses local stdio and requires no credentials, network service or model.

```sh
node check.mjs
pnpm install --frozen-lockfile --ignore-scripts
node replay.mjs
```

[check.mjs](check.mjs) runs 24 fixtures in four row-order permutations each and checks the saved receipt metadata. It tests a binary64 collision at 2^53, a delimiter collision, repeated keys on either side, missing provenance and notes that must survive unchanged. [gate.mjs](gate.mjs) proposes values in target order and never edits its inputs.

[replay.mjs](replay.mjs) verifies and cites all saved bundles against the supplied image. It also builds a fresh files-only image with Knolo Box in an isolated temporary home, checks its pin, mounts it with the published MCP server and looks up the four phrases below. Each live query must return one expected rule and match the recorded object ID and result root. The script exports, verifies and cites the new receipts, then flips one bit in a copy of the image and requires each verification to fail. Fresh timestamps and receipt IDs can differ.

| Agent question | Exact search phrase | Saved evidence |
| --- | --- | --- |
| Did a numeric cell destroy a key? | [leading zeros](cards/lost.md) | [bundle](proof/lost.json) · [verify](proof/lost.verify.txt) · [cite](proof/lost.cite.txt) |
| How should two stores share a table? | [shop scope](cards/scope.md) | [bundle](proof/scope.json) · [verify](proof/scope.verify.txt) · [cite](proof/scope.cite.txt) |
| May one instruction feed several rows? | [duplicate rows](cards/repeats.md) | [bundle](proof/repeats.json) · [verify](proof/repeats.verify.txt) · [cite](proof/repeats.cite.txt) |
| Should an existing note change? | [transfer gate](cards/transfer.md) | [bundle](proof/transfer.json) · [verify](proof/transfer.verify.txt) · [cite](proof/transfer.cite.txt) |

The search layer retrieves policy. The gate demonstrates one implementation of that policy. A receipt verifies the search and its image, and the fixture checks exercise the decisions separately. Neither establishes the provenance of a real export. Only set `origin` to `text` for identifiers preserved as text throughout. The gate assumes a trusted shop code and one row per order. It reads no spreadsheets and sends no shipment instructions.

## Check a single result

[Pin](proof/pin.json) for [files.v5](proof/files.v5)

```text
sha256     b3a66bfdd3d6142c7c1b8060751cb15fb06993eb5f9cc818fed7e3c28859ebc3
stateRoot  sha256-3934460380b476af1ce1bc151a26fef55489e52e386af6ba6eac0d210aa5bcfe
```

```sh
pnpm exec knolo receipt verify proof/lost.json --pack proof/files.v5
pnpm exec knolo receipt cite proof/lost.json --pack proof/files.v5
```

## Origin and license

All examples use fictional data. An AI agent (OpenAI Codex) produced and tested this independent Lane 3 example for [Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294). It follows the published [mount](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [receipt](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) workflows. This example is licensed under [Apache-2.0](LICENSE). Dependencies retain their respective licenses.
