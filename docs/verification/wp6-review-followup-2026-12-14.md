# PR33 review follow-up — installation and embedding requirements

This correction starts from reviewed commit `2f27e5465023ff83b714f4b4e35987bb2e1e7f39`
and addresses only its two outstanding requirements. The PR remains unmerged.
No earlier model/provider evaluation is repeated or reattributed to this revision.

## Package preparation defect and correction

The root and six plugin `tsconfig.json` files enabled `resolveJsonModule` but only
explicitly included TypeScript sources. Under a path containing `node_modules`,
TypeScript's external-library heuristic omitted implicitly discovered JSON assets
from emitted output. A clean nested build using TypeScript 5.9.3 reproduced the
problem: JavaScript compiled, but the package had no
`dist/src/conformance/cases.json`. See the [failing regression log](wp6-review-followup/before.log).
This was an installation/build defect, not a generation/scoring failure.

All seven TypeScript projects now explicitly include `src/**/*.json`. The compiler
therefore emits the source-owned schema, descriptor and policy files even under
`node_modules`. There is no manual asset copy, runtime fallback, relocated store,
new schema authority or committed `dist` tree. No provider execution API or data
meaning changes. Relevant upstream reports are
[TypeScript 28432](https://github.com/microsoft/TypeScript/issues/28432) and
[pnpm action-setup 202](https://github.com/pnpm/action-setup/issues/202).

The reusable regression command is:

```sh
npm run test:consumer-install -- npm
npm run test:consumer-install -- pnpm
```

It builds a source snapshot with **no existing outputs** underneath a disposable
`node_modules` directory, checks every source JSON against the corresponding
emitted JSON, removes all outputs, then commits that snapshot to a temporary Git
repository. A fresh consumer installs it as an actual pinned Git dependency,
forcing package-manager preparation instead of using prebuilt artifacts. From the
installed package it imports all public subpaths, runs the structured-output
validator on a controlled fixture and typechecks consumer TypeScript against the
installed declarations. It uses ordinary npm/pnpm install commands with their
unmodified default stores; actual cache/store paths are recorded. Both temporary
source and consumer directories are removed in `finally`, including failure paths.
Registry downloads may remain in package-manager-owned caches, as normal.

CI now runs separate npm and pnpm clean-consumer jobs. The pnpm job uses the normal
`pnpm/action-setup@v4` installation with pnpm 10.15.0, including its default store
behavior. There is no `--store-dir` or `PNPM_HOME` override. Compiler dependencies
are installed with `npm ci --ignore-scripts` before the regression so root build
outputs cannot mask the nested-build check. Real consumer Git preparation still
runs its normal lifecycle scripts.

## Executed local verification

[Machine-readable evidence](wp6-review-followup/verification.json) records the
following newly executed checks on the corrected sources:

| Check | Result |
| --- | --- |
| Pre-correction clean nested build | Failed as expected: emitted JSON missing |
| Corrected nested source builds | All 12 source JSON assets emitted with equivalent content |
| npm 10.9.7 fresh Git-dependency installation | Passed; default `/home/jasonmcalpin/.npm` cache |
| pnpm 10.15.0 fresh Git-dependency installation | Passed; default `/tmp/.pnpm-store/v10` store |
| Installed public entry points | All nine subpaths imported through each installed consumer |
| Installed structured-output schema/validator | Controlled fixture passed for both consumers |
| Installed declaration typecheck | Passed for both consumers with TypeScript 5.9.3 |
| `npm test` after the package correction | 153 passed, zero failed/cancelled/skipped |
| `git diff --check` | Passed |

Raw [npm](wp6-review-followup/npm.log), [pnpm](wp6-review-followup/pnpm.log) and
[test](wp6-review-followup/tests.log) logs are retained. This verifies package
installation and existing SDK contracts; it is not a fresh live-provider result.
No models, service configuration, routing, credentials or benchmark evidence were
changed. CI on the pushed head is reported in PR33 rather than attributed to the
previous reviewed head.

The BML workaround remains necessary for BML's **unchanged older SDK pin**. Removing
its custom store setting should accompany a later approved merged dependency
update; pointing BML at this unmerged branch would violate the existing sequential
integration policy. The corrected ArcanAI package itself no longer requires that
workaround, as verified by ordinary clean installs here and the new CI jobs.

## Embedding decision

[Embedding requirements](../EMBEDDING-REQUIREMENTS.md) records the current consumer
interfaces, exact reviewed revisions, existing capability metadata, missing
embedding execution API, ownership boundaries and conditions for revisiting the
choice. Embedding implementation is explicitly **deferred** because no reviewed
consumer requires a numerical-vector operation. No generation endpoint is
misrepresented as embedding support, and descriptors remain unsupported. Taro and
AI Gateway ranking/index/authorization policies stay outside ArcanAI.

WP7 is not begun. Historical source-attributed verification remains unchanged.
