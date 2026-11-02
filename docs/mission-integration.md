# Mobile Mission integration — 2026-11-02

The native entrypoint now opens a real Mission workspace instead of the demo home telemetry and placeholder capture tab. Users select an active House membership, browse/paginate ACTIVE Workflows, review their enabled steps/configuration, select a registered Robot, create a queued Mission, and explicitly start or cancel it. Mission execution, step outputs/errors, private image/video links and Robot telemetry are read from the existing Backend APIs. The capture tab only admits an ACTIVE Workflow with exactly one CAPTURE_MEDIA step; it cannot silently execute a patrol.

FE-07 is implemented against the current REST contract. Workflow definition creation/editing and scheduling remain available on Web. Mission reads still depend on the House HISTORY policy, media on MEDIA policy, and start/cancel on Backend authorization. UI errors are visible; 401/403/503 are never converted into a successful empty list. Polls abort when the House changes and pause while the application is backgrounded. CANCEL_REQUESTED/RECONCILING retain their actual meanings.

Native auth requests use Bearer plus X-Client-Type mobile and omit Cookie/Origin/browser credentials. Concurrent 401s share one refresh rotation, late 401s reuse an already-rotated access token, abort does not log out the user, and tokens cannot be sent to a signed Storage URL or another origin. A logical create attempt retains its idempotency key after network failure.

Media references come from persisted capture, person-evidence and PATROL_ZONE stop outputs. Signed URLs use the implemented `/api/media/{id}/download-url` raw response. There is no invented GET metadata-by-ID endpoint. Images render in the app; video links open in the device's external viewer. Refreshing evidence renews signed links. A native live MJPEG player and direct teleop/PTZ/voice/E-stop remain pending compatible APIs/player work; the app displays their unavailable state and does not simulate a successful action.

## Verification

Use Node 22.18+ for the native TypeScript Node tests. Install the existing dependency lock with `npm ci`.

```sh
npm run lint
npm test
EXPO_NO_TELEMETRY=1 CI=1 npm run build:check
```

`build:check` exports production Hermes bundles for both iOS and Android to ignored `dist/` directories. Tests cover raw/enveloped responses, scoping, explicit dispatch, idempotency, backend errors, private media, patrol stop evidence, native headers, concurrent/late 401s and abort. Runtime services accept a transport so contract tests need no React Native mocks or live network.

No simulator/device interaction, live user login, Backend/Storage request, broker command, migration or physical Robot acceptance was performed. Native device playback and physical E2E are still separate acceptance work.
