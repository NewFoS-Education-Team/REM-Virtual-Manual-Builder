# NewFoS REM Virtual Manual Builder — maintenance guide

A static, browser-based toolkit builder. The catalog includes 31 resources, 28 program modules (including modules without files), seven phases, and Full REM, Summer Only, Research Placement and Custom selections. The original 2026–27 example activities, hours, branding, acknowledgments and optional suggested dependency links are retained.

## Local preview

Extract the entire distribution. Open a terminal in the folder containing `index.html` and run:

```
python -m http.server 8765 --bind 127.0.0.1
```

Open `http://127.0.0.1:8765/`. Keep the terminal open. HTTPS or localhost is required for the SHA-256 integrity check. Opening index.html directly from disk is not a supported download path.

## Files and downloads

- `index.html`: interface, embedded catalog and resource manifest, selection validation, checksum verification, ZIP generation and historical program slides.
- `catalog.json`: machine-readable catalog for maintenance and independent QA.
- `resource_manifest.json`: stable resource IDs mapped to local resource files, ZIP paths, byte lengths, checksums and publication status.
- `resources/`: exact approved or internally reviewed resource bytes. Physical storage uses stable IDs; ZIP filenames are user-facing names.
- `tests/`: automated ZIP and browser regression tests.
- `.github/workflows/rem-real-qa.yml`: proposed regression workflow for pushes, pull requests, manual dispatch and weekly repository checks. No test ZIPs are uploaded.

The browser checks actual resource bytes against the expected manifest before returning a ZIP. No synthetic document fallback is used. An unavailable or changed file fails the entire download with an error. No Google Apps Script account or Drive access is required for this static download path. The older Apps Script deployment is independent; it has not been updated by this package.

## Linked Excel workbooks

Both workbooks are stored under `03 Selection/Linked Excel workbooks/` with their original expected filenames whenever selected. Each can still download separately with dependency protection disabled. The optional suggested rule for the matching workbook adds the scoring workbook and its prerequisite guide; the scoring workbook alone does not automatically add the matching workbook. This avoids a cyclic rule. Downloaded files retain the original formula bytes. Extract them fully, open in desktop Microsoft Excel, update trusted workbook links if prompted, and use Data > Workbook Links > Change Source if required. The original documents describe a values-only fallback. No change to scoring or matching formulas is made by the ZIP packaging fix.

## Replacing a resource

Use a private working copy. Obtain the owner's approval of the exact replacement. Preserve its resource ID; update the bytes in `resources/`, the manifest size/hash/path and embedded manifest in `index.html`. If catalog metadata changes, update the corresponding embedded catalog and `catalog.json` consistently. Re-run tests. Do not publish confidential originals or assume previous approval covers changed bytes. Recheck workbook references and dates as applicable. Add no extra copies simply to fill modules without approved documents.

## Regression verification

Requires Node.js 18+ and Python 3. Run:

```
node tests/test_downloads.mjs
node --test tests/catalog.test.mjs tests/dependencies.test.mjs tests/program-walkthrough.test.mjs tests/integration.test.mjs
```

The test suite checks three presets, every individual resource, each protected individual selection, all 465 unordered two-file pairs, and seven negative cases. It validates actual application JavaScript in Node against the local file bytes and independently verifies ZIPs in Python. Temporary test ZIPs are deleted. The seven negative tests cover empty, unknown, duplicate selection, missing/corrupt resource, missing prerequisite and mismatched preset.

For browser tests, install Playwright and its Chromium and Firefox browsers, then run:

```
python -m pip install playwright==1.55.0
python -m playwright install chromium firefox
python tests/browser_smoke.py --browser chromium
python tests/browser_smoke.py --browser firefox
```

Browser smoke tests check actual UI downloads, protection, search, draft recovery, and the full historical example slides. Safari is outside the current acceptance scope. The workflow checks a repository checkout, not the live GitHub Pages URL. Separately test the deployed website from an ordinary user's browser after deployment, including all three presets, a custom selection and the linked workbook folder.

## Publication

Never publish an internal candidate. The publication decision belongs to NewFoS. Once the owner authorizes all resources and the optional dependency rules, prepare a clean release separately and verify it. Only publish the approved distribution files. Retain the confidential source financial workbook privately. Do not put approvals containing personal information, test downloads, or other internal artifacts in a public repository. Use a release commit and retain the prior demo commit for rollback. Enable GitHub Pages from `main` and `/ (root)` or retain the existing working Pages settings. Test the actual Pages URL and any intended Google Sites embedding; successful local tests do not verify the live deployment.
