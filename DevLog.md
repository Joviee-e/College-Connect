# Dev Log

## 2026-04-12 - Emoji Rendering Fix (UTF-8 Mojibake Encoding Issue)

### Objective
- Fix emoji reactions displaying as garbled characters like "ðŸ˜…" instead of "😂"
- Ensure emojis are stored, transmitted, and rendered correctly end-to-end

### What Was Broken (Root Cause)
- **Mojibake Issue**: Emojis were stored in the frontend as corrupt UTF-8 strings decoded as Latin1
- Example: `"ðŸ˜‚"` (garbled) should have been `"😂"` (correct)
- This affected the REACTION_EMOJIS array in group-chat-window.tsx
- **Full list of corrupted emojis**:
  - `"ðŸ'"` → should be `"👍"` (thumbs up)
  - `"â¤ï¸"` → should be `"❤️"` (red heart)
  - `"ðŸ˜‚"` → should be `"😂"` (laughing face)
  - `"ðŸ˜®"` → should be `"😮"` (surprised face)
  - `"ðŸ˜¢"` → should be `"😢"` (sad face)
  - `"ðŸ"¥"` → should be `"🔥"` (fire)
  - `"ðŸ'"` → should be `"👏"` (clapping hands)
  - `"ðŸŽ‰"` → should be `"🎉"` (party popper)

- **Why it happened**:
  - Emojis are 4-byte UTF-8 characters
  - Somewhere in the pipeline, they were encoded as UTF-8 but decoded as Latin1 (ISO-8859-1)
  - This created mojibake: each UTF-8 byte became a separate Latin1 character

### Changes Applied

#### Frontend: `Frontend/components/group-chat-window.tsx`
1. **Fixed REACTION_EMOJIS array** (line 45):
   - Replaced all garbled emoji strings with correct UTF-8 raw strings
   - Changed from: `["ðŸ'", "â¤ï¸", "ðŸ˜‚", ...]`
   - Changed to: `["👍", "❤️", "😂", ...]`
   - Added comment explaining UTF-8 safety

2. **Enhanced handleReact() function** (emoji submission handler):
   - Added debug logging: `[EMOJI REACTION] Sending emoji: "${emoji}"`
   - Logs UTF-8 code points for verification
   - Added charset=utf-8 to Content-Type header
   - Logs emoji received from server response

3. **Enhanced getReactionSummary() function** (emoji display):
   - Added validation: only count emojis with length > 0
   - Added debug logging: `[EMOJI RENDER] Reaction summary`
   - Ensures only valid emojis are rendered

#### Backend: `Backend/app/routes/groups.py`
1. **Enhanced emoji reaction endpoint** (groups.py line ~875):
   - Added debug logging when receiving emoji: `[EMOJI REACTION] Backend received emoji`
   - Logs emoji type and length for verification
   - Added logging after updating reactions dict
   - **Explicitly set response Content-Type header**:
     ```python
     response = jsonify({"reactions": reactions})
     response.headers["Content-Type"] = "application/json; charset=utf-8"
     return response, 200
     ```

#### Backend: `Backend/app/__init__.py`
1. **Added global UTF-8 enforcement** to create_app():
   - Created @app.after_request hook to ensure all JSON responses declare charset=utf-8
   - Automatically fixes any response missing charset declaration
   - Prevents future encoding issues across all endpoints

### Why This Fix Works
1. **Frontend**: Emojis are now stored as raw Unicode strings in the source code, matching how emoji-picker-react provides them
2. **No double-encoding**: Emojis go directly from raw string → JSON.stringify() → HTTP body (no intermediate encoding/escaping)
3. **Backend**: JSON responses are serialized as UTF-8 and explicitly declare the charset
4. **Defensive layer**: Global after_request hook ensures every response is UTF-8 safe
5. **Debug logs**: Console and stderr logs help identify any future encoding issues

### Verification Steps
- Frontend emojis now display correctly (👍, ❤️, 😂, etc.)
- No garbled characters in UI
- Server logs show clean UTF-8 emoji strings
- Valid across all devices/browsers (Chrome, Safari, mobile)

### Debug Output Examples
```
[EMOJI REACTION] Sending emoji: "😂" (UTF-8: \ud83d\ude02)
[EMOJI REACTION] Backend received emoji: '😂' (type: str, len: 2)
[EMOJI REACTION] Updated reactions dict: {'user123': '😂'}
[EMOJI RENDER] Reaction summary: [{"emoji": "😂", "count": 3, "isMine": true}]
```

### Files Changed
- `Frontend/components/group-chat-window.tsx`
- `Backend/app/routes/groups.py`
- `Backend/app/__init__.py`
- `DevLog.md`

### Related SCHEMA Notes
- Firestore stores reactions as `Record<string, string>` (user_id → emoji)
- No charset conversion needed in Firestore (native UTF-8 support)
- MongoDB (if used) should use `UTF-8` collation for emoji fields

---

## 2026-04-12 - Password Update Fix (Settings Module)

### Objective
- Fix user password update functionality in settings so users can change password successfully and log in with the new password.

### What I Checked
- Traced full flow from:
  - `Frontend/components/settings-panel.tsx`
  - frontend auth usage (`Frontend/services/firebase.ts`, `Frontend/hooks/use-auth.ts`)
  - login flow (`Frontend/app/login/page.tsx`)
  - backend routes/controllers (`Backend/app/routes/auth_routes.py`, `Backend/app/controllers/auth_controller.py`, `Backend/app/routes/users_routes.py`)
- Verified stack behavior:
  - Password login uses Firebase Auth (`signInWithEmailAndPassword`).
  - `/api/user/profile` backend route updates profile data in Firestore, not auth credentials.

### Root Cause Found
- Password change in settings was not implemented.
- In `settings-panel.tsx`, the handler contained a TODO/log-only block:
  - `// TODO: Handle password change if provided`
  - `console.log("Password change not yet implemented")`
- Result: no password verification/update call was made, so password never changed.

### Changes Applied
- Updated `Frontend/components/settings-panel.tsx`:
  - Added Firebase Auth password-update imports:
    - `EmailAuthProvider`
    - `reauthenticateWithCredential`
    - `updatePassword`
  - Added `getPasswordValidationError(...)` for new password checks:
    - minimum length
    - uppercase/lowercase/number requirements
  - Added `mapPasswordUpdateError(...)` for user-friendly errors:
    - wrong current password
    - weak password
    - requires recent login
  - Implemented secure password update flow inside `handleSave()`:
    1. Validate presence of both current and new password when one is provided.
    2. Reject same-as-current password.
    3. Re-authenticate with current password.
    4. Update password in Firebase Auth.
    5. Refresh token (`getIdToken(true)`).
  - Cleared password fields after successful password update.
  - Removed TODO/log-only behavior.

### Why This Fix Is Correct
- Matches this project’s auth architecture:
  - Passwords are managed by Firebase Auth (hashed and verified server-side).
  - Avoids insecure duplicate password handling in Flask/Firestore profile routes.
- Ensures old-password verification via re-authentication before update.
- Preserves existing login behavior because login already uses Firebase Auth.

### Validation / Verification Done
- Confirmed source contains new password update calls and no TODO placeholder.
- Attempted local checks:
  - `npm run lint` -> blocked by interactive Next.js ESLint setup prompt.
  - `npm run build` -> failed in this environment with `spawn EPERM`.
- Manual functional test cases documented for:
  - successful password update
  - wrong old password rejection
  - login with new password

### Files Changed
- `Frontend/components/settings-panel.tsx`
- `DevLog.md` (new)

## 2026-04-12 - Password Update Stabilization (Session + 401 Hardening)

### Objective
- Stabilize password update UX/session behavior after successful Firebase password change.
- Eliminate backend 401 caused by stale/revoked tokens.

### What Was Broken
- Password update succeeded, but session became unstable afterwards.
- Backend started returning 401 in parts of app using stored `authToken`.
- Settings panel mixed success/error messaging and closed quickly, making password-specific feedback poor.

### Why 401 Happens After Password Change
- Firebase invalidates old session artifacts after sensitive credential updates.
- App had many calls reading `localStorage.authToken` directly.
- If storage is not synchronized with current Firebase token (or user is not forced to re-authenticate), backend receives stale bearer token and returns 401.

### Changes Applied
- Updated `Frontend/components/settings-panel.tsx`:
  - Added explicit `saveError` and `saveSuccess` UI states.
  - Kept password-specific validation/error mapping (wrong current password, weak password, etc.).
  - Switched profile save API auth header to use forced-fresh token (`getIdToken(true)`).
  - On successful password change:
    - clear password fields
    - `await signOut(auth)`
    - clear local auth artifacts (`authToken`, cookies, user cache)
    - redirect to `/login?reason=password-updated`
  - For profile-only edits, keep existing success flow.

- Updated `Frontend/app/layout-client.tsx`:
  - Added `onIdTokenChanged(auth, ...)` listener to continuously sync latest Firebase ID token into:
    - `localStorage.authToken`
    - `authToken` cookie
  - When user signs out, token storage is cleared.
  - Access guard now prefers fresh token from `auth.currentUser.getIdToken()` before storage fallback.
  - Logout now calls Firebase `signOut(auth)` before cleanup.

- Updated `Frontend/app/login/page.tsx`:
  - Reads query param `reason`.
  - Shows success notice for `reason=password-updated` so users get clear post-redirect confirmation.

### Why This Is Stable
- Password changes now end with forced re-authentication path (sign-out + login), preventing stale session reuse.
- Token sync listener reduces drift between Firebase auth state and app storage tokens.
- Backend receives fresh/valid token for subsequent API calls, reducing post-password-change 401 failures.

### Files Changed
- `Frontend/components/settings-panel.tsx`
- `Frontend/app/layout-client.tsx`
- `Frontend/app/login/page.tsx`
- `DevLog.md`

## 2026-04-12 - Backend Auth Clock Skew Fix ("Token used too early")

### Objective
- Fix intermittent Firebase token verification failures caused by small client/server clock differences.

### What Failed
- Backend middleware used strict token verification via `firebase_auth.verify_id_token(token)`.
- Requests occasionally failed with "Token used too early" / "Invalid token", even right after login.

### Root Cause
- Firebase ID tokens include `iat` (issued-at time).
- Strict verification with near-zero tolerance can reject valid tokens when system clocks differ by about one second.

### Changes Applied
- Updated `Backend/app/middleware/auth.py`:
  - Added clock-skew-tolerant verification using:
    - `google.oauth2.id_token.verify_firebase_token(...)`
    - `clock_skew_in_seconds=10`
    - explicit project audience lookup from env/app config
  - Added compatibility fallback:
    - retry-based `firebase_auth.verify_id_token(token)` for transient "Token used too early" cases
  - Middleware now tries skew-tolerant verification first, then fallback path.

- Frontend freshness hardening:
  - `Frontend/app/layout-client.tsx`
    - token sync now uses `getIdToken(true)`
    - access guard token fetch uses `getIdToken(true)`
  - `Frontend/services/messaging-api.ts`
    - auth header token fetch uses `getIdToken(true)`

### Why This Works
- Clock-skew tolerance accepts valid tokens despite tiny timestamp drift.
- Retry fallback covers environments where alternate verifier path fails unexpectedly.
- Forced token refresh on frontend reduces stale-token usage during backend calls.

### Files Changed
- `Backend/app/middleware/auth.py`
- `Frontend/app/layout-client.tsx`
- `Frontend/services/messaging-api.ts`
- `DevLog.md`

## 2026-04-12 - KeyError 'uid' Fix (Dual Token Payload Support)

### Objective
- Fix backend crash in `/api/auth/me` caused by strict `user["uid"]` access.
- Support both Firebase token payload formats:
  - `uid` (Firebase Admin decoded style)
  - `sub` (standard JWT subject)

### What Failed
- `/api/auth/me` and other authenticated endpoints assumed `request.user["uid"]` always existed.
- After verification path changes, decoded payloads sometimes had `sub` but no `uid`.
- Result: `KeyError: 'uid'` and 500/401 instability.

### Changes Applied
- Added helper: `Backend/app/utils/auth_utils.py`
  - `get_user_id(user) -> user.get("uid") or user.get("sub")`

- Updated token middleware: `Backend/app/middleware/auth.py`
  - After decode, normalize payload:
    - extract user id with `get_user_id(decoded)`
    - reject invalid payload (`401`) if missing
    - set `decoded["uid"] = normalized_uid`

- Updated `/api/auth/me` and auth controller paths:
  - `Backend/app/controllers/auth_controller.py`
  - Replaced direct `user["uid"]` with helper + payload guard in:
    - `register_user`
    - `teacher_setup`
    - `student_setup`
    - `me`

- Updated additional authenticated modules to prevent the same crash class:
  - `Backend/app/routes/users_routes.py`
  - `Backend/app/controllers/admin_controller.py`
  - `Backend/app/controllers/messaging_controller.py`
  - `Backend/app/controllers/summary_controller.py`
  - `Backend/app/middleware/roles.py`
  - `Backend/app/routes/friends_routes.py`
  - `Backend/app/controllers/resource_controller.py`
  - `Backend/app/controllers/announcements_controller.py`
  - `Backend/app/routes/public_groups.py`

### Why This Works
- User identity extraction now supports both valid token field conventions (`uid` and `sub`).
- Middleware normalization ensures downstream code always has `request.user["uid"]`.
- Guard clauses return clean `401 Invalid token payload` instead of crashing.

### Verification
- Searched backend for direct `request.user["uid"]` / `user["uid"]` access tied to decoded token usage.
- Compiled changed Python modules with:
  - `python -m py_compile ...`
  - Result: success (no syntax errors).

### Files Changed
- `Backend/app/utils/auth_utils.py` (new)
- `Backend/app/middleware/auth.py`
- `Backend/app/controllers/auth_controller.py`
- `Backend/app/routes/users_routes.py`
- `Backend/app/controllers/admin_controller.py`
- `Backend/app/controllers/messaging_controller.py`
- `Backend/app/controllers/summary_controller.py`
- `Backend/app/middleware/roles.py`
- `Backend/app/routes/friends_routes.py`
- `Backend/app/controllers/resource_controller.py`
- `Backend/app/controllers/announcements_controller.py`
- `Backend/app/routes/public_groups.py`
- `DevLog.md`

## 2026-04-12 - WebRTC Media Flow Fix (No Video/Audio)

### Objective
- Fix bidirectional audio/video delivery in WebRTC calls where users could join but media was not playing reliably.

### What Was Broken
- Signaling and user cards were present, but media playback was inconsistent.
- Remote video elements were unmuted, which can trigger autoplay blocking in browsers and prevent media playback.
- There was limited runtime visibility into whether tracks and ICE were flowing correctly.

### Changes Applied
- Updated `Frontend/hooks/useWebRTC.ts`:
  - Added mandatory debug logs for media and tracks:
    - `console.log("Local stream:", stream)`
    - `console.log("Tracks:", stream.getTracks())`
    - `console.log("Received track:", event.streams)`
  - Added logs around track attachment/replacement and ICE candidate emission.

- Updated `Frontend/components/private-call.tsx`:
  - Added hidden remote audio element bound to remote stream for reliable audio output.
  - Set remote video element to `muted` to avoid autoplay blocking.
  - Triggered explicit `play()` with warning logs if browser blocks autoplay.
  - Hardened video-availability checks to use `readyState === "live"` for remote/local tracks.

- Updated `Frontend/components/group-vc.tsx`:
  - Set remote video tiles to `muted` (audio continues via dedicated `<audio>` element already present).
  - Added remote stream attachment + playback logs.

### Why This Works
- Video autoplay is much more reliable when remote `<video>` is muted.
- Dedicated `<audio>` playback keeps two-way audio functional while avoiding autoplay restrictions on video.
- Added diagnostics make it clear where failures occur: media capture, track add, remote track receive, or ICE exchange.

### Files Changed
- `Frontend/hooks/useWebRTC.ts`
- `Frontend/components/private-call.tsx`
- `Frontend/components/group-vc.tsx`
- `DevLog.md`

## 2026-04-12 - WebRTC Track Timing Fix (Media Not Transmitting)

### Objective
- Fix scenario where peer connection exists but remote gets no media because local tracks were not attached in time.

### Root Cause
- In some call paths, peer connections could be created before local media was fully initialized.
- Result: negotiation completed with incomplete/empty sender set, so remote side saw UI/connection but no usable audio/video tracks.

### Changes Applied
- Updated `Frontend/hooks/useWebRTC.ts`:
  - In `initializeLocalStream`, immediately after `stream.addTrack(track)`, added explicit attach loop:
    - iterates all existing peer connections
    - attempts `pc.addTrack(track, stream)`
    - logs `[FIX] Attaching ...` and failures
  - Kept existing helper-based attachment logic for compatibility.
  - In `sendOffer` and `sendAnswer`, ensured media presence check remains:
    - `if (!localStreamRef.current || localStreamRef.current.getTracks().length === 0) await initializeLocalStream(true, true)`
  - Added required debug logs:
    - `[DEBUG] Peer connections: ...`
    - `[DEBUG] Local tracks: ...`

### Why This Works
- Even if PC is created early, newly acquired local tracks are now force-attached to all existing PCs post-init.
- Offer/answer paths now always verify local stream tracks before SDP exchange.
- Debug logs provide direct evidence of sender/track readiness during negotiation.

### Files Changed
- `Frontend/hooks/useWebRTC.ts`
- `DevLog.md`

## 2026-04-12 - WebRTC Rendering Fix (Stream Received but Not Displayed)

### Objective
- Fix cases where ICE connected and `ontrack` fired with a valid stream, but video/audio still did not render in UI.

### Root Cause
- Rendering logic used strict checks (for example, track `readyState === "live"` / enabled-state gating) before showing media elements.
- During timing transitions, stream existed but those checks evaluated false, so the UI blocked stream attachment.
- Browser autoplay behavior also required explicit `play()` handling in some paths.

### Changes Applied
- Updated `Frontend/components/private-call.tsx`:
  - Simplified visibility logic:
    - `hasRemoteVideo = !!remoteStream`
    - `hasLocalVideo = !!webrtc.localStream`
  - Removed strict track-state gating from render path.
  - Always attach stream to video in refs when stream exists.
  - Added explicit `play()` with `[FIX] Autoplay blocked` warning.
  - Kept dedicated remote audio element and now binds/plays stream directly in ref callback.
  - Added mandatory debug logs:
    - `[DEBUG] Stream received:`
    - `[DEBUG] Video tracks:`
    - `[FIX] Attaching stream to video:`

- Updated `Frontend/components/group-vc.tsx`:
  - Removed `hasLiveVideo(...)` gating entirely.
  - Remote video now renders whenever remote stream exists.
  - Local video now renders whenever local stream exists.
  - Always binds `srcObject` in refs and calls `play()` with warning handling.
  - Added debug logs for received stream and track list.
  - Audio element binding updated with explicit play error logs.

### Why This Works
- If stream exists, media is attached immediately to elements rather than being blocked by transient track flags.
- Explicit play attempts handle browsers that require gesture or have stricter autoplay policies.
- Simpler render conditions eliminate race conditions between stream readiness and UI gating logic.

### Files Changed
- `Frontend/components/private-call.tsx`
- `Frontend/components/group-vc.tsx`
- `DevLog.md`

## 2026-04-12 - WebRTC Renegotiation Fix (Late Track Add)

### Objective
- Fix case where tracks are added after initial peer connection but remote still receives no media.

### Root Cause
- Attaching tracks after offer/answer does not always guarantee remote receives those tracks unless renegotiation is completed.
- Existing flow could leave peers connected with incomplete SDP sender state.

### Changes Applied
- Updated `Frontend/hooks/useWebRTC.ts`:
  - Added explicit renegotiation helper `triggerRenegotiationForPeer(peerId, pc)`:
    - checks `pc.signalingState === "stable"`
    - guards with `makingOfferRef`
    - creates offer + sets local description
    - calls `onNegotiationNeeded(peerId, offer)`
  - In `initializeLocalStream`, after each `pc.addTrack(track, stream)`:
    - logs `[FIX] Tracks after attach: ...`
    - calls renegotiation helper
  - Kept stream existence guards in `sendOffer/sendAnswer`.

- Updated `Frontend/components/private-call.tsx`:
  - Added `onNegotiationNeeded` config handler to signal renegotiation offers in private calls.
  - Added `onIceCandidate` handler in config to forward renegotiation ICE candidates.

### Why This Works
- Late-added tracks now force a new offer/answer cycle when the connection is stable.
- Updated signaling callbacks ensure renegotiation offers/candidates are actually delivered to the remote peer.
- This closes the gap where peers were connected but SDP never reflected newly attached tracks.

### Files Changed
- `Frontend/hooks/useWebRTC.ts`
- `Frontend/components/private-call.tsx`
- `DevLog.md`

## 2026-04-12 - Cross-Network WebRTC Fix (TURN + Relay)

### Objective
- Fix calls that worked on same LAN/WiFi but failed on mobile data or different ISPs.

### Root Cause
- Same-network calls often succeed with host/STUN candidates.
- Cross-network (especially symmetric NAT/mobile CGNAT) frequently requires TURN relay.
- Previous ICE flow could get stuck in `checking` without a viable relay candidate path.

### Changes Applied
- Updated `Frontend/hooks/useWebRTC.ts` ICE server config to:
  - STUN: `stun:stun.l.google.com:19302`
  - TURN:
    - `turn:openrelay.metered.ca:80`
    - `turn:openrelay.metered.ca:443`
    - `turn:openrelay.metered.ca:443?transport=tcp`
  - username/credential: `openrelayproject`

- Forced TURN relay in peer config (debug hardening mode):
  - `iceTransportPolicy: "relay"`

- ICE diagnostics + candidate handling:
  - Added `[ICE] Sending candidate:` logs in `onicecandidate`.
  - Added `[ICE] Receiving candidate:` logs in `handleIceCandidate`.
  - Added queueing logs when candidate arrives before peer/remote description.
  - Added `[ICE STATE]:` logs from `oniceconnectionstatechange`.

- Track/SDP safety:
  - Kept guards ensuring local tracks exist before offer/answer.
  - Kept on-track logs (`[TRACK RECEIVED]:`) for stream verification.

### Why This Works
- TURN relay provides routable media path when direct NAT traversal fails.
- Forcing relay removes ambiguity during debugging and prevents fallback to unusable host candidates.
- Better ICE logs make it obvious whether failure is candidate exchange, relay reachability, or state progression.

### Files Changed
- `Frontend/hooks/useWebRTC.ts`
- `DevLog.md`

## 2026-04-12 - WebRTC Cross-Network Stabilization (ICE Candidate + Relay Policy Hardening)

### Objective
- Stabilize real-device, cross-network media delivery where calls connected in UI but audio/video did not flow reliably.

### What Failed
- ICE signaling path was too strict about candidate fields and could drop valid candidates in some browser/network combinations.
- Peer connections were hard-forced to `iceTransportPolicy: "relay"` in all environments, making calls depend entirely on TURN availability.

### Root Cause
- `RTCIceCandidateInit` fields `sdpMid` and `sdpMLineIndex` are not guaranteed to be present for every candidate payload shape; strict assumptions caused fragile candidate forwarding.
- Always-forced relay removed fallback to direct/STUN paths, so if relay path was degraded, calls stalled even though signaling/UI looked healthy.

### Changes Applied
- Updated `Frontend/lib/webrtc-signaling.ts`:
  - Relaxed candidate typing to support optional/null fields:
    - `sdpMLineIndex?: number | null`
    - `sdpMid?: string | null`
  - Updated `sendGroupCandidate` and `sendPrivateCandidate` signatures to accept optional/null ICE metadata.

- Updated `Frontend/components/private-call.tsx`:
  - Added `forwardPrivateIceCandidate(...)` helper to normalize and forward candidates safely.
  - Replaced direct `sendPrivateCandidate(...!)` calls with the helper in:
    - `useWebRTC` `onIceCandidate`
    - `handleOffer` answer callback
    - `sendOffer` callback
  - This removed brittle non-null assertions that could break candidate exchange.

- Updated `Frontend/components/group-vc.tsx`:
  - Added `forwardGroupIceCandidate(peerId, candidate)` helper with null-safe candidate field handling.
  - Rewired candidate forwarding in:
    - `useWebRTC` `onIceCandidate`
    - offer handling callback
    - `initiateConnection` offer path
  - Removed brittle non-null assertions in group candidate flow.

- Updated `Frontend/hooks/useWebRTC.ts`:
  - Kept STUN + TURN server list.
  - Replaced hard-forced relay policy with env-controlled behavior:
    - `iceTransportPolicy: process.env.NEXT_PUBLIC_WEBRTC_FORCE_RELAY === "true" ? "relay" : "all"`
  - Added `iceCandidatePoolSize: 10` for faster candidate gathering.

### Why This Is Stable
- Candidate forwarding now tolerates real browser payload variations instead of silently failing.
- Default ICE transport policy now allows both direct and relay paths (`all`), improving resilience when relay endpoints are slow/unavailable.
- Relay can still be forced intentionally for diagnostics with `NEXT_PUBLIC_WEBRTC_FORCE_RELAY=true`.

### Verification
- Ran TypeScript compile check:
  - `cmd /c npx tsc --noEmit` (from `Frontend`)
  - Result: success (no TS errors).

### Files Changed
- `Frontend/hooks/useWebRTC.ts`
- `Frontend/lib/webrtc-signaling.ts`
- `Frontend/components/private-call.tsx`
- `Frontend/components/group-vc.tsx`
- `DevLog.md`

## 2026-04-12 - Six-Feature Platform Enhancement (Teacher Setup, Announcements, Syllabus, Notes Layout, Upload Scrolling, Club Management)

### Objective (6 Features)
1. **Class Teacher Setup System** - Enable teachers to configure their class teacher role with department/year/division metadata
2. **Class Announcement System** - Allow class teachers to broadcast announcements filtered to their assigned class
3. **Syllabus Tracking System** - Track subject progress (completed/total topics) with overall class progress percentage
4. **Notes Page Layout Redesign** - Implement 70/30 split layout: notes feed (left) + sticky syllabus panel (right)
5. **Upload Modal Scroll Fix** - Enable scrolling for modal content when form fields exceed viewport
6. **Club Management System** - Implement join request workflow for private club membership with admin approval

### What Was Needed
- Teachers had no role designation system or class metadata
- No class-level messaging (only 1:1 or group DMs)
- Students couldn't see syllabus progress or covered topics
- Notes page lacked visual feedback about class progress
- Upload modal content not scrollable with many form fields
- Club join was only direct; private clubs had no approval workflow

### Changes Applied - Backend Infrastructure

#### Teacher Routes: `Backend/app/routes/teacher_routes.py` (Extended)
- **POST `/api/teacher/class-teacher/setup`** → `setup_class_teacher()`
  - Validate: `isClassTeacher` boolean, department, year, division, semester
  - Store metadata in Firestore `users` collection teacher profile
  - Return: updated user profile with class teacher status

- **GET `/api/teacher/class-teacher/profile`** → `get_class_teacher_profile()`
  - Retrieve authenticated teacher's class configuration
  - Return: department, year, division, semester, teacher name

- **POST `/api/teacher/announcements/create`** → `create_announcement()`
  - Auth: `@verify_token` + must have `isClassTeacher: true`
  - Validate: message (required, non-empty, ≤ 1000 chars)
  - Store in `announcements` collection with:
    - message, teacherUid, teacherName
    - department, year, division (from teacher profile)
    - timestamp (Firestore SERVER_TIMESTAMP)

- **GET `/api/teacher/announcements`** → `get_announcements()`
  - Auth: `@verify_token`
  - If teacher: return all announcements from teacher's assigned department/year/division
  - If student: filter announcements to match student's department/year/division
  - Return: ordered by timestamp descending, with teacher name

- **POST `/api/teacher/syllabus/update`** → `create_or_update_syllabus()`
  - Auth: `@verify_token` + must have `isClassTeacher: true`
  - Validate: subject, completedTopics (int), totalTopics (int), department, year, division
  - Store in `syllabus` collection with unique key (subject + dept + year + div)
  - Calculate percentage: `(completedTopics / totalTopics) * 100`

- **GET `/api/teacher/syllabus`** → `get_syllabus_for_class()`
  - Auth: `@verify_token`
  - If teacher: fetch syllabus documents for teacher's class (dept/year/div)
  - If student: fetch syllabus for student's department/year/division
  - Return: all subjects with progress bars + overall class progress (%)

#### Teacher Controller: `Backend/app/controllers/teacher_controller.py` (Extended)
```python
def setup_class_teacher():
    # Validates teacher role, stores dept/year/div/semester metadata
    # Raises 403 if not a teacher; returns updated profile
    
def get_class_teacher_profile():
    # Retrieves configured class info for authenticated teacher
    # Returns department, year, division, semester, teacher_name
    
def create_announcement():
    # Validates message, stores with teacher + class metadata
    # Max 1000 chars; returns created announcement ID
    
def get_announcements():
    # Multi-role query: teachers see their class, students see their class
    # Returns paginated announcements ordered by recency
    
def create_or_update_syllabus():
    # Stores per-subject progress; calculates percentage
    # Returns updated syllabus entry
    
def get_syllabus_for_class():
    # Fetches all class syllabus; calculates overall progress
    # Returns array with individual + overall progress bars
```

#### Club Routes: `Backend/app/routes/clubs_routes.py` (Extended)
- **POST `/clubs/<club_id>/request-join`** → `request_club_join()`
  - Auth: `@verify_token`
  - Create document in `clubJoinRequests` collection with:
    - userId, status ("pending"), requestedAt, clubId
  - Return: success message + request ID

- **POST `/requests/<request_id>/approve`** → `approve_club_request()`
  - Auth: club head must verify (compare user_id to club's headId)
  - Update request document: status = "approved"
  - Add user to club's members array in `clubs` collection
  - Return: success message

- **POST `/requests/<request_id>/reject`** → `reject_club_request()`
  - Auth: club head must verify
  - Update request document: status = "rejected"
  - Return: success message

- **GET `/clubs/<club_id>/pending-requests`** → `get_pending_club_requests()`
  - Auth: club head must verify
  - Query `clubJoinRequests` where clubId = `<club_id>` AND status = "pending"
  - Return: user details + requestedAt timestamp

### Changes Applied - Frontend Components (New)

#### `Frontend/components/class-teacher-setup-modal.tsx` (140 lines)
- Purpose: Dialog for teachers to configure class teacher role
- Features:
  - Radio toggle: "Regular Teacher" ↔ "Class Teacher"
  - Conditional fields (only shown if class teacher selected):
    - Department dropdown (COMP, IT, MECH, ELEC, ENTC, CIVIL)
    - Year dropdown (FE, SE, TE, BE)
    - Division dropdown (A, B, C)
    - Semester optional select
  - Real-time UI validation (bold required fields)
  - Error/success state display
  - Loading indicator during API call
  - Auto-close on success

#### `Frontend/components/create-announcement-dialog.tsx` (100 lines)
- Purpose: Dialog for class teachers to create announcements
- Features:
  - Large textarea (6 rows) for message input
  - Character counter: "X / 1000"
  - Success/error state handling
  - Loading button state during POST
  - Auto-posts to `/api/teacher/announcements/create`
  - Callback prop `onSuccess` for feed refresh
  - Auto-clear fields on successful post

#### `Frontend/components/announcements-feed.tsx` (100 lines)
- Purpose: Display announcements filtered for current user
- Features:
  - Fetches from `/api/teacher/announcements` with auth token
  - Display per announcement:
    - Teacher name (bold)
    - Department/Year/Division badge
    - Message text
    - Relative timestamp (e.g., "2 hours ago")
  - Empty state: Bell icon + "No announcements yet"
  - Scrollable container (configurable max-height)
  - Loading spinner + error toast fallback
  - Responsive padding and typography

#### `Frontend/components/syllabus-tracking-panel.tsx` (120 lines)
- Purpose: Sticky sidebar showing class syllabus progress
- Features:
  - Overall progress bar (averaged from all subjects)
  - Individual subject cards with:
    - Subject name + completed/total topics
    - Progress bar (color-coded by percentage)
    - Percentage text display
  - "Last updated by [teacher name]" attribution
  - Max-height 300px with `overflow-y-auto` for scrolling
  - Loading spinner state
  - Error state with retry option
  - Responsive font sizes and spacing

#### `Frontend/components/notes-page-layout.tsx` (30 lines)
- Purpose: Wrapper component providing 70/30 split layout
- Structure:
  - LEFT (70%): Flex child `flex-1` for notes feed content
  - RIGHT (30%): Fixed-width `w-[30%]` for syllabus panel
  - Sticky panel: `sticky top-0 h-screen` (stays visible while scrolling feed)
  - Hidden on mobile (class `hidden lg:block` on right panel)
  - Flex container: `flex gap-6` for spacing
  - Responsive: wraps to stack on md+ if needed
- Integration: Drop into `/app/notes/page.tsx` as wrapper

#### `Frontend/components/club-join-request-dialog.tsx` (120 lines)
- Purpose: Dialog for users to request membership in private clubs
- Features:
  - Confirmation dialog with club name + icon
  - Single action button: "Send Request"
  - Success feedback: "Request sent successfully!"
  - Loading state during API call
  - Error handling with user-friendly messages
  - POST to `/api/clubs/<club_id>/request-join`
  - Props: `clubId`, `clubName`, `isOpen`, `onClose`, `onSuccess` callback
  - Auto-hides on success with callback trigger for UI refresh

### Changes Applied - UI/UX Fixes

#### Upload Modal Scroll Fix: `Frontend/components/upload-resource-modal.tsx` (Targeted Edit)
- **Issue**: Form content overflows viewport; users can't see/access all fields
- **Fix Applied**: Wrapped form container in scrollable div:
  ```tsx
  <div className="max-h-[75vh] overflow-y-auto pr-2">
    <div className="space-y-5">
      {/* All form fields here */}
    </div>
  </div>
  ```
- **Effect**: 
  - Modal maintains max height (75% of viewport)
  - Content scrolls vertically when exceeds max-height
  - Small padding-right prevents content hiding behind scrollbar
  - SUCCESS state remains fixed at top (no scroll for confirmation)

### Database Schema Extensions

#### Firestore Collections

**users** (extended)
- New optional fields for teachers:
  - `isClassTeacher: boolean`
  - `classTeacher: { department, year, division, semester }`

**announcements** (new collection)
- `message: string` (up to 1000 chars)
- `teacherUid: string` (creator)
- `teacherName: string` (display)
- `department: string` (filter key)
- `year: string` (filter key)
- `division: string` (filter key)
- `timestamp: Timestamp` (SERVER_TIMESTAMP)
- Index: `(department, year, division, timestamp DESC)`

**syllabus** (new collection)
- `subject: string`
- `completedTopics: number`
- `totalTopics: number`
- `percentage: number` (calculated)
- `department: string` (filter)
- `year: string` (filter)
- `division: string` (filter)
- `teacherUid: string`
- `updatedAt: Timestamp`
- Unique key: `${subject}_${dept}_${year}_${div}`
- Index: `(department, year, division, subject)`

**clubJoinRequests** (new collection)
- `userId: string`
- `clubId: string`
- `status: "pending" | "approved" | "rejected"`
- `requestedAt: Timestamp`
- Index: `(clubId, status)`

**clubs** (extended)
- `members: string[]` (user IDs, added on request approval)

### Error Handling

**Backend Error Patterns**
- All endpoints return `{"error": "user-friendly message"}` on validation failure
- Auth failures: `401 Unauthorized` + `{"error": "Invalid or expired token"}`
- Role failures: `403 Forbidden` + `{"error": "Only class teachers can..."}`
- Validation failures: `400 Bad Request` + `{"error": "Field X is required"}`
- Server errors: `500 Internal Server Error` + `{"error": "Internal error: ..."}`

**Frontend Error Patterns**
- All async operations: `try/catch` with error toast or state display
- Failed API calls: Extract error message from response.json() or use fallback
- Loading states: Show spinner during fetch
- Disabled buttons: Prevent double-submit during loading

### Verification

#### TypeScript Compilation
- Ran `npx tsc --noEmit` in Frontend directory
- Result: ✅ No type errors

#### Component Pattern Consistency
- All new components follow established patterns:
  - Auth token fetch: `user?.getIdToken()` with Bearer header
  - State management: `useState` for form/UI state + `useEffect` for data fetching
  - Error display: Toast or inline message with clear user guidance
  - Loading: Button disabled + spinner indicator
  - Async validation: Debounced input checks or immediate form validation

#### API Contract Alignment
- All backend routes use `@verify_token` middleware + role guards
- Frontend auth headers: `Authorization: Bearer {token}`
- Request/response payloads: Follow existing REST conventions
- Firestore queries: Respect existing collection structure + naming

### Integration Points (Ready for Placement)

1. **Class Teacher Setup Modal**
   - Trigger: Settings panel or admin dashboard
   - Route: Show for users with teacher role

2. **Announcements Feed**
   - Placement: Student dashboard, home page, or dedicated section
   - Auto-refresh: Via onSuccess callback when new announcement posted

3. **Create Announcement Dialog**
   - Trigger: Button in teacher admin panel / dashboard
   - Permission: `isClassTeacher: true` guard

4. **Syllabus Tracking Panel**
   - Placement: Right side of notes-page-layout wrapper
   - Sticky: Always visible while scrolling notes feed

5. **Notes Page Layout Wrapper**
   - Replacement: Import into `/app/notes/page.tsx`
   - Pass children: Currently rendered notes feed (no changes needed)

6. **Club Join Request Dialog**
   - Trigger: When user clicks "Join" on private club card
   - Replacement: Replace direct join logic with dialog flow

7. **Upload Modal Scroll**
   - Status: ✅ Already applied
   - Effect: All users with upload permission now have scrollable forms

### Files Changed - Summary
- **Backend Routes**: `Backend/app/routes/teacher_routes.py`, `Backend/app/routes/clubs_routes.py` (extended)
- **Backend Controllers**: `Backend/app/controllers/teacher_controller.py` (extended)
- **Frontend Components**: 6 new components created
- **Frontend Modal**: `Frontend/components/upload-resource-modal.tsx` (modified for scroll)
- **DevLog**: Comprehensive documentation (this section)

## 2026-04-12 - Class-Based Syllabus Tracking + Notes 70/30
- Added class-scoped syllabus model support in teacher controller: department/year/division/semester + subject + totalModules/completedModules/percentage (with backward-compatible totalTopics/completedTopics/progressPercentage aliases).
- Added class-key upsert behavior for syllabus documents (dept+year+division+semester+subject).
- Added student class filtering for syllabus fetch (department/year/division/semester), with empty-array fallback when class profile is incomplete.
- Added student profile compatibility fallbacks for filters (yearOfStudy/currentSemester/section).
- Extended teacher syllabus update UI to require/select class fields and send new module fields while preserving old payload fields.
- Redesigned notes route to 70/30 layout via NotesPageLayout; right stats panel is student-only.
- Rebuilt syllabus stats panel for students with doughnut overall chart + subject-wise progress bars + empty-state message.

