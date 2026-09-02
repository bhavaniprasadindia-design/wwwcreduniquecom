# Reduce Studio image-generation memory crashes (502s)

## What's confirmed

Production logs still show `Worker exceeded memory limit` → 502 on POST `/_serverFn/...`, most recently 07:46 UTC today. All ten failures hit the **same** server action, and the only action that allocates multi-megabyte image buffers is `generateCreative` in `src/lib/studio/creative.functions.ts`.

The obvious mitigations are already in place: generation concurrency of 1, sequential platform variants, explicit `null`-ing of master/rendered/logo buffers, header-only image validation, per-attempt buffer release. So the remaining crashes are structural: the render pipeline itself decodes and re-encodes full-resolution PNGs inside the Worker isolate, and one campaign can push peak memory past the limit even with a single image in flight.

The other finding ("View all" for stuck publishes) no longer matches the code — the tab switch to Koshalaya and the "Check status now" button on Scheduled / Pending are both present.

## Plan (image pipeline memory)

1. **Instrument peak memory per stage.** Add lightweight `console.info` markers around photo generation, hero render, logo compositing, upload and each variant, including byte sizes, so the exact stage that trips the ceiling is visible in server logs on the next real crash instead of inferred.
2. **Single-decode variant rendering.** Decode the approved photo to RGBA once, reuse that buffer for every platform variant, and encode straight to PNG — today each variant re-decodes the source PNG and the logo overlay decodes the render again. This removes one full-frame decode per variant.
3. **Cap working resolution.** Introduce a max render dimension (e.g. longest edge 1440px) applied to the source photo before compositing, with the existing output format sizes honoured by scaling once. Large-source campaigns are what push RGBA canvases into the tens of megabytes.
4. **Serialize across requests.** Add a short in-flight guard so two concurrent `generateCreative` calls from the same account cannot occupy one isolate simultaneously; the second waits or returns a "generation already running" signal the batch UI already knows how to display.
5. **Graceful degrade instead of 502.** Wrap the render/composite stage so an allocation failure returns a normal error payload (asset marked failed, retryable from the batch panel) rather than killing the isolate and taking unrelated requests with it.

## Technical notes

- Changes are confined to `src/lib/studio/creative.functions.ts`, `src/lib/studio/creative/render.server.ts` and `src/lib/studio/creative/overlay.server.ts`.
- No changes to Director review thresholds, model routing, storage layout, or the batch progress UI contract.
- Steps 1 and 5 are safe on their own; steps 2–4 change render internals and need a real campaign run to verify visual output is unchanged.
