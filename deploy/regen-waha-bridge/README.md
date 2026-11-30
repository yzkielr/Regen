# Admin chat deletion and n8n memory

`chat_memory_reset.py` is mounted at `/app/chat_memory_reset.py` in the
`regen_waha_bridge` service. `bridge-memory-reset.patch` records the small
integration with `/opt/regen-waha-bridge/bridge.py`.

The Admin backend stores a per-contact `chatDeletedAt` cutoff when a confirmed
chat deletion succeeds. Backend source commit
`0f14638ce4eee919be67940a64b4ce37e2801e6e` (Regen Inbox Site
`appgprj_6ac4a4abd3fc81918e9b5cc1f7e54d40`) exposes those cutoffs in the existing
authenticated WAHA poll and includes `memorySessionKey` / `memoryResetAt` in
the existing chat context. Its existing deletion protections, business records,
knowledge and WhatsApp message-revocation behavior are unchanged.

An undeleted customer's key remains their existing WhatsApp address. After
deletion, the key contains the persisted deletion cutoff. The bridge rejects
stale contexts and retires earlier keys for only that customer. A background
worker clears them through an authenticated n8n webhook, retries failures, and
performs delayed sweeps for in-flight executions. New messages cannot read an
old key even while a reset is retrying. Pending resets survive connector restarts.

Production n8n workflow: `S6nNwiwwUxF09jKv` (`regen-chatbot copy`). Version
`6ce24dae-2d59-4be7-a927-a58a0f588cf9` adds a webhook, a delete-all Chat Memory
Manager, and a second Simple Memory node. Both Simple Memory nodes share the
workflow's session-key storage. The main memory node accepts the bridge's key,
with the previous WhatsApp key as a compatibility fallback. All AI prompts,
model settings, pricing, customer-flow connections and other workflows remain
unchanged. n8n execution audit logs are not deleted.

Runtime settings belong only in the existing private bridge configuration:
`n8n_memory_reset_url`, `n8n_memory_reset_header`, and
`n8n_memory_reset_token`. Never commit their values. The webhook requires the
existing Regen Buffer API header credential and validates the session key.

Validation: 24 backend/API/deletion/batching tests; three reset-worker tests;
isolated checks against the installed n8n memory classes; actual bridge dispatch
tests with network calls replaced; authenticated live reset smoke test using a
synthetic key. No test WhatsApp messages were sent. Only the bridge container
was recreated; n8n and WAHA sessions were not restarted.

The backend publication was submitted on 2026-11-30 as version ID
`appgprj_6ac4a4abd3fc81918e9b5cc1f7e54d40~appgver_8709038e3e2c8191950c5724213c4186`,
deployment ID
`appgprj_6ac4a4abd3fc81918e9b5cc1f7e54d40~appgdep_1e7e2becd1a08191b5cd83b5d7421e30`.
The initial publish response was pending. Subsequent authenticated production
checks confirmed `memoryResets` in the live poll response, the new session key
in the affected customer's context, and a successful connector clear of that
retired session. No actual customer chat was deleted for testing.

Local worker tests:

```powershell
python -m unittest discover -s deploy/regen-waha-bridge -p test_chat_memory_reset.py -v
```

Local private snapshots and rollback material are under
`artifacts/chat-memory-reset-20261130`; server rollback copies are under
`/root/regen-memory-reset-20261130`. Do not overwrite later production changes
when using them. Backend source is managed separately through Sites.

## Customer context in Admin answer tests (2026-11-30)

AI / Bot Config now offers a customer search and conversation selector. The
default remains a new conversation. Selecting a customer captures that
workspace's chat context and copies their current n8n memory into a separate
`preview-<UUID>` session. The authenticated memory-copy webhook rejects real
customer keys as a destination. Deleting a chat invalidates queued tests using
its previous memory key.

The preview uses the active `regen-chatbot copy` workflow and the live delivery
formatter on disposable state. Results never enter the WhatsApp outbox or write
to the customer's conversation. A test can still have different wording from
a live reply because model generation and current source data can vary.

`bridge-preview-context.patch` records the bridge integration;
`n8n-preview-context.operations.json` records the nine memory-copy nodes added
to workflow `S6nNwiwwUxF09jKv`. The active workflow version after this change is
`1e3b6105-f1ba-4256-a9c2-0f1e20d33df0`. Existing nodes, prompts, model settings,
Docs, Sheets, and customer-flow connections were preserved. The existing
memory-reset header credential protects the new copy webhook as well.

Frontend image: `regen-website:20261130-customer-preview-v2`.
Backend source: `a5c571b4196380113a09f6a7c40a1c4cdb7330c2` in the same Regen
Inbox Site. The Hostinger patch changes only `app/admin/ui/bot-tester.tsx`.

Validation: 21 backend tests covering workspace/actor isolation, deletion
cutoffs, idempotency, immutable snapshots, and live-delivery parity; isolated
tests with the installed n8n memory classes; bridge checks with network mocks;
frontend build and HTTP/authentication smoke tests. A production preview with
Kiel's context completed with the requested COA link, with zero live send or
reply jobs. No test messages were sent to WhatsApp. Browser automation was
unavailable, so visual browser QA was not performed.

Private snapshots and deployment records for this change are under local
`artifacts/customer-preview-20261130` and server
`/root/regen-customer-preview-20261130`. Frontend activation records are under
`/opt/regen-website/deployments/20261130-customer-preview-v2`.
