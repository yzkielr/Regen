# Chatbot catalogue additions - 1 December 2026

The active chatbot reads `regen pricing web`, tab `idr pricing v2`
(`1759888008`), before every reply. The sheet remains the source of package
prices in IDR, EUR, GBP, AUD, SGD, USD, and MYR.

This update adds the requested catalogue display behavior:

- Cagrilintide 3 mg: Cartridge Set and Pen Complete Package. The owner changed
  the Sheet's strength from 5 mg to 3 mg during this task; no strength override
  or hardcoded prices were installed.
- Retatrutide + Cagrilintide 10 mg + 1.5 mg: Cartridge Set and Pen Complete
  Package. The existing source spelling `Cagritlintide` is normalized for
  display without editing the Sheet.
- NAD+ 1000 mg: an additional Nasal Spray option, priced identically to the
  current Cartridge Set in the requested currency. Missing prices are never
  copied from another currency or an older snapshot.

`catalog-additions.mjs` contains the data normalization and full-pricelist
formatter embedded into the n8n workflow. The final price check also recognizes
the Nasal Spray label. Price facts recognize the customer's `Reta + Cagri`
alias without confusing it with Retatrutide alone.

Deployment uses the official n8n workflow update/publish tools. Only three
parameter expressions changed: AI Agent text, its live-price data expression,
and the existing reply formatter in `Siapkan bahasa balasan`. Workflow
connections, model settings, Docs, Google Sheets contents, bridge, memory,
shipping rules, and other workflows were preserved. No containers restarted.

Workflow: `S6nNwiwwUxF09jKv` (`regen-chatbot copy`).
Previous version: `1e3b6105-f1ba-4256-a9c2-0f1e20d33df0`.
Published version: `d1595238-eee4-4c8d-bb09-3d69298e2af6`.

The catalogue normalizer uses explicit loops for compatibility with n8n's
expression evaluator. The complete reply expression was checked inside the
installed n8n runtime against actual Sheet node output; its result matches the
native JavaScript result, including all three requested additions and prices.
After publication, an isolated Admin `/pricelist` preview completed successfully
through the active workflow. All three additions and their IDR prices were
verified; no WhatsApp messages or live send jobs were created.

Run the portable regression checks with:

```powershell
node --test deploy/regen-chatbot-pricing/catalog-additions.test.mjs
```

Private live-source snapshots, exact workflow operations, complete-expression
QA, deployment receipt, and isolated Admin preview records are under local
`artifacts/chatbot-catalog-20261201` and server
`/root/regen-chatbot-catalog-20261201`. No customer messages are sent by these
tests. Preserve concurrent workflow edits when using the previous snapshot
for rollback.
