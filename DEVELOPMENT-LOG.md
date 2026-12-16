# Creative OS — development log

This file is updated after each development step with changes, verification, limitations, and visible AE state.

## 2026-09-17 — G0 local-control spike

- Created the `creative-os` Git repository and `ae-spike`.
- Detected and tested AE 2026 **26.3x87**, English, on Windows using local ExtendScript dispatch.
- Proved active comp, text creation, Position read, Position write, and native undo.
- Three live cycles passed after correcting the two-dimensional Position assumption. AE returns `[960,540,0]` for the tested 2D layer.
- Ten evidence-validator tests passed. Logs and results are retained under `ae-spike/evidence/`; details in `ae-spike/RESULTS.md`.
- G0 left an empty, unsaved `Comp 1` open because its original test included undo.

## 2026-09-17 — review preference and local bridge

### User preferences

- Leave AE changes visible for inspection; no automatic undo or destructive cleanup. Recorded in `AGENTS.md`.
- The historical G0 runner now refuses to run without explicit `--verify-undo` opt-in.
- Maintain this documentation after each step and synchronize development to the user's GitHub repository once its URL is supplied.

### Implemented

- Strict protocol 0.1 and four allowlisted operations: inspect active comp, create text, get Position, set Position.
- Authenticated loopback HTTP service, matching local client, fixed ExtendScript adapter, stable layer IDs, active-context checks, response journals, replay protection, durable unresolved-outcome lock, and no automatic undo.
- Retained review demo that refuses duplicate runs.
- Separate `packages/protocol`, `services/local-bridge`, `adapters/after-effects`, `examples`, and `tests` areas. No empty scaffolding for future products.

### Verification

- 19 automated tests pass: original 10 validator tests plus protocol and HTTP boundary tests.
- An initial HTTP test used fetch with an overridden Host header; Node did not preserve that test header. Replaced the test client with native HTTP so it genuinely tests Host rejection. All checks now pass.
- Live bridge demo passed all four operations, including a final readback: `Creative OS`, composition ID 1, layer ID 17, moved from `[960,540,0]` to `[1080,600,0]`. No undo was issued.
- Six additional live checks passed: cached create replay did not duplicate the layer, conflicting request ID was rejected, stale context was rejected, missing layer was rejected, one created layer remained, and read-only checks preserved its current Position.
- During review, AE's Position changed to approximately `[941.96891784668,493.678756713867,0]`. The initial follow-up assertion expected the original demo Position and detected this change. No reset was performed. The check now compares state immediately before and after read-only verification, allowing the user to review and edit the retained result.
- The original text layer remains editable in `Comp 1`. AE project remains unsaved. The local bridge is running on 127.0.0.1:47831; no automatic startup was installed.
- Automated tests do not dispatch mutations. The live demo is guarded against rerun. Runtime evidence stays in `.local/`; the sanitized live summary is `docs/local-bridge-verification.json`.

### Limits and next step

- Local protocol foundation verified on this machine. This does not claim the roadmap's later AI-animation Gate 1 is passed.
- Only static Position and short text are supported. Crash recovery, multiple AE instances, and complex project coverage remain unproven.
- Next development step should be chosen after user review; keyframe support and broader state inspection are not implemented here.

### GitHub

- User supplied `https://github.com/ProductDesigner-Ath/Creative-OS.git`; configured as `origin` and fetched its existing `main` history.
- Existing remote content is a one-line README in initial commit `ff3e03a`. Intended implementation branch is `codex/local-ae-bridge`, preserving that history.
- The first Git preparation permission was declined; that command was not executed. The user subsequently instructed “Start uploading,” renewing authorization. Upload is proceeding on `codex/local-ae-bridge`, preserving the initial commit and excluding `.local/` and generated spike runs.
- GitHub CLI is not available in the current command path. Git is used directly. A per-command, exact-workspace trust setting handles the sandbox/desktop Windows account ownership difference; no global trust wildcard was added.
- `.local/` includes secrets and runtime data and is ignored. Source, tests, setup docs, and this log are intended for GitHub.

## 2026-09-17 — upload attempt

- Created `codex/local-ae-bridge` on top of the existing remote initial commit.
- Committed 33 source, test, evidence, and documentation files as `eef0c13` (`Build local After Effects bridge with retained edits and G0 evidence`). Staged whitespace checks passed. `.local/` and generated spike runs were excluded.
- Push did not succeed: Git reported `User cancelled dialog`, then could not read a GitHub username. GitHub authentication must be completed by the user before retrying. No remote upload is confirmed.
- AE was not modified during upload.

## 2026-09-17 — user manual connection check

- User ran `npm.cmd run inspect` from the repository and received a successful protocol 0.1 response.
- Active composition: `Comp 1`, ID 1, 1920 × 1080.
- After Effects host: `26.3x87`.
- Layer count: 1, confirming the retained `Creative OS` layer is visible to the bridge.
- This was read-only; no AE changes or undo occurred.

## 2026-09-17 — Position keyframe step

- Added allowlisted `layer.addPositionKeyframes` and `layer.getKeyframes` operations.
- Live retained demo verified layer 19 Position keyframes: 0s `[960,690,0]`, 1s `[960,540,0]`.
- Automated suite: 19 tests passed. The first live readback exposed AE's required second `valueAtTime` parameter; corrected to `valueAtTime(time,false)`.
- The failed attempt retained its created layer under the user's no-undo preference. No deletion or undo was performed.
- Next target: opacity keyframe writes and a guarded retained demo.

## 2026-09-17 — Opacity keyframe step

- Added allowlisted `layer.addOpacityKeyframes` with validation for two increasing times and opacity values from 0 to 100.
- Live operation succeeded on existing animation-review layer 19: opacity 0 at 0s and 100 at 1s. Result remains visible; no undo or deletion occurred.
- First attempt failed before mutation because ExtendScript lacks `Array.some`; replaced it with an ES3-compatible loop and reran successfully.
- Documentation updated in `services/local-bridge/README.md`. Next step is a combined retained position + opacity verification report.

## 2026-09-17 — simple animation preparation

- Added `assets/input`, `assets/reference`, and `assets/output` folders with placeholders.
- Personal input/reference/output files are ignored by Git by default; only placeholders are committed.
- Today’s final output will use the existing native AE text layer and keyframes, so no asset upload is required. User can add resources under `assets/input` when needed.

## 2026-09-17 — supplied animation assets

- User supplied `After-effect-assets/AF-1 Creative OS test animation assets/FOUNDATION_L00`.
- Inventory: prepared AE project `03_AE/MF_L00_First_Time_In_After_Effects_a01.aep`, AE icon PNG, paper texture JPG, Ocean_Drone MP4, eight hand-still PNGs, Illustrator design source, and rendered reference MP4.
- The supplied YouTube URL was recorded as a visual reference, but its watch page could not be fetched in this environment, so no unverified shot-by-shot claims were made.
- Current unsaved `Comp 1` was not replaced. User was asked to open the supplied AEP before asset-based animation work begins; no asset import or AE project switch occurred in this step.

## 2026-09-17 — asset-project simple animation

- User opened `MF_L00_First_Time_In_After_Effects_a01 (converted).aep` from the supplied package.
- Active composition detected: `Welcome To After Effects`, composition ID 242, 1920 × 1080, 3 existing layers, AE 26.3x87.
- Added a visible native text layer `Creative OS`, layer ID 257.
- Added and read back Position keyframes: 0s `[960,690,0]`, 1s `[960,540,0]`.
- Added and read back Opacity keyframes: 0s `0`, 1s `100`.
- No undo, deletion, reset, save, or project close was performed. The supplied project remains open and marked modified in AE for review.
- A non-blocking AE Comp Profiler notice was visible during inspection; it did not prevent bridge execution. The UI screenshot refresh used a stale desktop focus, so visual frame capture is not treated as evidence; command readbacks are the evidence for this step.

## 2026-09-17 — frame-accurate reconstruction request

- User clarified the goal: recreate the supplied After Effects animation itself, frame to frame, through the local editing system; do not add an unrelated demo.
- Ground-truth assets identified: editable `MF_L00_First_Time_In_After_Effects_a01.aep`, nested shot compositions (`SH01 Welcome`, `SH02_To`, `SH03 After Effects`, `Bar Colour`, `Texture Loop 1`), and rendered `04_RENDERS/Welcome To After Effects.mp4`.
- The current bridge can read and write a small allowlist of text, Position, Opacity, and keyframe operations. It does not yet expose layer topology, transforms beyond Position, timing metadata, footage import, masks, shape paths, effects, expressions, text styling, render comparison, or an MCP server.
- Required next architecture: read-only AE inventory and frame sampling; deterministic reconstruction commands; asset-relative imports; layer/property identity; keyframe and interpolation support; render/frame comparison; an MCP adapter only after local commands are reliable.
- User decision pending: reconstruct the full `Welcome To After Effects` composition or one shot, and whether to duplicate the source composition as the reconstruction target. Recommendation is full composition in a duplicate, preserving the original reference.

## 2026-09-17 — local MCP bridge focus

- User asked to record the MCP work as a documentation test and pause broader frame-accurate reconstruction.
- Added a local stdio MCP server boundary with seven allowlisted tools mapped to the existing local AE bridge. It does not listen on a network port and does not expose arbitrary scripts.
- Added automated MCP tests: initialization/server identity, exact tool allowlist, and rejection of an `eval` tool. These are now included in `npm.cmd test`.
- Scope is deliberately paused at the local MCP bridge: strengthen bridge reliability and command coverage before adding prompt-driven reconstruction, render comparison, or broader editing abstractions.

## 2026-09-17 — read-only layer inventory

- Added `composition.getLayers` to the local bridge and `ae_get_layers` to the local MCP boundary.
- Inventory returns stable layer ID, current index, name, host match name, in/out timing, selected/locked/enabled flags, and 3D status.
- This step is read-only and does not modify or undo the opened asset project.

## 2026-09-17 — composition state and transform inspection

- Added `composition.getState` and `layer.getTransform` to the local bridge and MCP boundary.
- Live read-only inspection succeeded: `Welcome To After Effects`, 1920 × 1080, 24 fps, 5 seconds, current time 3.4583s, work area 0–5s.
- Transform readback succeeded for layer 257: Anchor Point `[0,0,0]`, Position `[960,540,0]`, Scale `[100,100,100]`, Rotation `0`, Opacity `100`, 2D.
- No AE changes, undo, deletion, reset, save, or project close occurred.
- This capability remains focused on the local MCP bridge; frame-accurate reconstruction is paused.

## 2026-09-17 — source and text metadata inspection

- Added `layer.getSourceInfo` and `layer.getTextDocument` to the local bridge and MCP boundary.
- Live read-only inspection identified layers 254–256 as nested compositions (`SH01 Welcome`, `SH02_To`, `SH03 After Effects`) with source IDs 15, 34, and 114.
- Text readback for layer 257 succeeded: `Creative OS`, Times New Roman, 36px, fill enabled, stroke disabled, Position unchanged.
- The first text readback exposed an AE edge case for no-stroke text; the adapter now returns `strokeColor: null` and `strokeWidth: 0` when stroke is disabled.
- No AE changes, undo, deletion, reset, save, or project close occurred. All 21 tests pass after updating the MCP allowlist expectation.

## 2026-09-17 — complete animation inventory

- Added `layer.getAnimationState` and `ae_get_animation_state` for read-only transform and keyframe inspection.
- Live readback of the open `Welcome To After Effects` comp succeeded across all four layers. Layer 257 (`Creative OS`) has Position keys at 0s `[960,690,0]` and 1s `[960,540,0]`, plus Opacity keys 0s `0` and 1s `100`; the three nested shot layers have no top-level transform keys.
- No AE mutation, undo, deletion, reset, save, or project close occurred. The visible Creative OS layer remains available for user verification.
- The first batch of read-only inventory capabilities is now complete enough to guide the next local bridge batch. Full automated checks pass locally.

### Successful retry

- User requested a retry and completed GitHub authentication.
- Push succeeded: implementation commit `eef0c13` is uploaded to `origin/codex/local-ae-bridge`, with upstream tracking configured.
- Repository branch: https://github.com/ProductDesigner-Ath/Creative-OS/tree/codex/local-ae-bridge
- Existing `main` history is preserved; this work has not been merged into `main`.
- This documentation update records the failed attempt and successful retry. Local credentials, tokens, and runtime files remain excluded.

## 2026-09-17 — transform keyframe construction

- Added allowlisted Scale and Rotation two-keyframe creation through the local bridge and MCP boundary.
- Validation enforces increasing times, correct dimensions, and no expression-driven properties.
- Changes are retained and visible in After Effects; no undo or cleanup is performed.


## 2026-09-17 — anchor point keyframe construction

- Added allowlisted Anchor Point two-keyframe creation through the local bridge and MCP boundary.
- Matching dimensions and increasing times are enforced; changes remain visible in AE.

## 2026-09-17 — batch recipe contract

- Documented the deterministic call order for future prompt-driven animation recipes: discover, inspect, edit, then verify.
- The contract keeps edits structured and allowlisted while preserving visible AE changes for review.
- Higher-risk capabilities such as layer timing, masks, shapes, footage import, rendering, and rollback remain separate future batches.


## 2026-09-17 — layer timing construction

- Added allowlisted layer inPoint/outPoint editing with composition-bound validation.
- Changes remain visible in AE and are returned with before/after timing for verification.


## 2026-09-17 — live transform animation verification

- Restarted the local bridge to load the construction adapter.
- Applied and retained Scale keys on layer 257: 0s [85,85,100], 1s [100,100,100].
- Applied and retained Rotation keys: 0s -8, 1s  .
- Both operations returned successful readback; no undo or cleanup performed.


## 2026-09-17 — fresh composition animation pass

- Created and retained text layer Creative OS (layer 13) in the fresh 1920x1080, 5s, 24fps composition.
- Applied and verified Position, Opacity, Scale, and Rotation keys from 0s to 1s.
- No undo or cleanup performed.


## 2026-09-17 — Bezier interpolation control

- Added a structured operation to apply Bezier interpolation to existing Position, Opacity, Scale, Rotation, or Anchor Point keys.
- The operation requires existing keyframes and retains changes in AE for review.


## 2026-09-17 — solid layer construction

- Added an allowlisted solid-layer creation operation with explicit size and normalized RGB validation.
- The created layer is retained in AE for review.


## 2026-09-17 — rectangle shape construction

- Added an allowlisted filled rectangle shape primitive with explicit dimensions, position, and RGB color.
- Geometry is created through fixed AE APIs; arbitrary shape scripts remain unavailable.


## 2026-09-17 — ellipse shape construction

- Added an allowlisted filled ellipse primitive with explicit dimensions, position, and RGB color.


## 2026-09-17 — ellipse shape construction

- Added an allowlisted filled ellipse primitive with explicit dimensions, position, and RGB color.


## 2026-09-18 — GitHub checkpoint recovery

The two unpublished asset add/remove commits had no net code changes relative to 050cd26. Preserved their history in a local backup branch and replaced them with a code/documentation-only checkpoint. Added an explicit ignore rule for After-effect-assets. No AE or local asset files changed. This checkpoint does not claim new feature validation.

## 2026-09-18 — M2 text styling and alignment

- Added the fixed `layer.setTextStyle` operation and `ae_set_text_style` MCP tool. It allows only font size (1–1000px), normalized RGB fill color, and left, center, or right paragraph alignment.
- It only applies to unlocked AE text layers and confirms the resulting style through AE before reporting success. No arbitrary font names, scripts, property paths, or paragraph options are accepted.
- Removed duplicate ellipse/rectangle MCP registrations left by the preceding shape batch; the MCP test now verifies the exact tool names rather than only a tool count.
- Automated protocol and MCP checks cover valid styling, invalid bounds, invalid alignment, and the exact public allowlist. Live AE verification has not been run in this batch, so no project state changed.
- Next: frame-accurate timing recipes and a live inspection/verification pass once the local bridge is known to load this adapter version.

## 2026-09-18 — M2 frame-accurate review control

- Added `composition.setCurrentFrame` and `ae_set_current_frame`, which position the active composition playhead at an exact nonnegative frame and return both the old and resulting times.
- The command is bounded to the composition duration and leaves all layers, keyframes, and project files unchanged. It is intended for deterministic visual review rather than rendering or playback automation.
- Protocol checks cover valid whole frames and reject negative or fractional values. Live AE verification is pending, so this batch made no change in After Effects.

## 2026-09-18 — M2 frame-specific visual inventory

- Added `composition.getVisibleLayersAtFrame` and `ae_get_visible_layers_at_frame`. It reports the enabled, non-guide layers whose in/out timing includes an exact frame.
- This is read-only and is designed for visual-check recipes: identify expected layers at a frame, move the playhead with the preceding batch, then let the user inspect the canvas. It does not render, save, or alter After Effects.
- Automated request validation covers valid and invalid frames. Live AE verification is pending, so the open project was not changed.

### Live-test status

- Started the local bridge and issued a read-only active-composition request before the full capability pass. AE did not return within the bridge's 30-second safety window, so the outcome is recorded as unresolved and no mutation was attempted.
- Next live step: restart the bridge/AE connection cleanly, obtain a fresh context, then create one dedicated retained test composition and exercise the allowlist there.

## 2026-09-18 — M2 composition marker inspection

- Added read-only composition-marker inspection for timing-recipe verification. It returns marker time, comment, and duration without changing AE.
- This code batch is awaiting the separate AE command-line handoff repair; no live AE mutation or verification is claimed.

## 2026-09-18 — Automatic host connection and full capability pass

- Replaced the unreliable command-line launch path with a local polling host. After Effects runs `adapters/after-effects/bridge-host.jsx` once per AE launch; it reads only a single pending, generated command from the local bridge and returns its response. The bridge remains loopback-only, bearer-token protected, and allowlisted.
- The host was adapted for AE ExtendScript, which does not provide the browser-style `JSON` global used by the first version. It now accepts only the bridge's fixed local command-path format.
- A retained composition named `Creative OS Capability Test` (ID 59) was created and verified live in AE 26.3x87. It contains a styled `Creative OS` text layer plus background, rectangle, and ellipse layers. Text styling, Position, Opacity, Scale, Rotation, Anchor Point, timing, Bezier interpolation, frame selection, and visible-layer inspection all returned successful AE readback.
- Nothing was undone, deleted, saved, or closed. Earlier retained test compositions also remain available for review.

## 2026-09-18 — M2 layer-parenting control

- Added the fixed `layer.setParent` operation and `ae_set_parent` MCP tool. It accepts only an existing, distinct parent layer ID in the current active composition and rejects locked target layers.
- Layer inventory now returns each layer's `parentLayerId`, making the resulting hierarchy readable through the bridge.
- Live AE verification passed through the automatic host: text layer 71 (`Creative OS`) in `Creative OS Capability Test` (composition 59) was parented to rectangle layer 74. The visible project change is retained for review.

## 2026-09-18 — M2 composition marker authoring

- Added the fixed `composition.addMarker` operation and `ae_add_composition_marker` MCP tool. It adds one labelled marker at an exact whole-number frame, with a 1–100 character safe label.
- Frame bounds are checked against the open composition, and marker creation is retained for visual timeline review. The bridge cannot remove markers, save the project, or execute arbitrary script content.
- Live AE verification passed through the automatic host: `Creative OS Capability Test` (composition 59) now has the retained `Text arrives` marker at frame 24 / 1 second. Readback reports one marker with the same label and time.

## 2026-09-18 — M2 controlled layer stacking

- Added the fixed `layer.moveBefore` operation and `ae_move_layer_before` MCP tool. It accepts only two distinct existing layer IDs in the active composition and rejects a locked layer being moved.
- This gives scene recipes a safe foreground/background ordering control without exposing arbitrary property paths or deletion operations.
- Live AE verification passed through the automatic host: rectangle layer 74 was moved before ellipse layer 75 in `Creative OS Capability Test` (composition 59). AE reported the retained resulting indices as Rectangle 1 and Ellipse 2.

## 2026-09-18 — M2 controlled local asset import

- Added the fixed `project.importAsset` operation and `ae_import_local_asset` MCP tool. It imports only PNG, JPG, JPEG, MP4, or AI files beneath the approved local `01_ASSETS` folder; absolute paths, traversal, scripts, project files, and other extensions are rejected.
- This batch only imports into the AE Project panel. It does not yet add imported footage to a composition, relink files, save projects, render, or expose filesystem access beyond the approved asset root.
- Live AE verification passed through the automatic host: `AE_icon.png` was imported as retained footage item 76. All 29 automated checks pass.

## 2026-09-18 — M2 composition activation and footage placement

- Added controlled composition activation by project item ID to resolve AE panel-focus mismatches. It opens only an existing composition and returns a fresh short-lived context.
- Added `layer.addProjectItem` and `ae_add_project_item_layer`. It places an existing imported footage or composition item with explicit two-dimensional position and scale; no file path is accepted at this stage.
- Live AE verification passed: the bridge activated `Creative OS Capability Test` (composition 59) directly, then added imported footage item 76 (`AE_icon.png`) as retained layer 77 at [960,540], scale [50,50,100].
- During verification, the adapter was corrected for AE ExtendScript's lack of an `AVItem` constructor. It now accepts only `FootageItem` or `CompItem` explicitly.

## 2026-09-18 — M2 controlled track mattes

- Added the fixed `layer.setTrackMatte` operation and `ae_set_track_matte` MCP tool. It connects two existing layers using only Alpha, inverted Alpha, Luma, or inverted Luma matte types.
- The implementation uses AE's current `setTrackMatte()` API, which does not depend on layer order in AE 23+.
- Live AE verification passed: imported icon layer 77 now uses rectangle layer 74 as an Alpha track matte in `Creative OS Capability Test` (composition 59). The change remains visible and retained. All 31 automated checks pass.

## 2026-09-18 — M2 mask reveals and text reveal

- Added `layer.addRectMask`, `layer.animateRectMask`, and `layer.setMaskFeather`, with matching MCP tools. Rectangular masks use explicit layer-space bounds; animation is limited to exactly two increasing bounds keyframes; feathering accepts a bounded horizontal/vertical pixel pair.
- Live AE verification passed on icon layer 77: a retained rectangular mask was added, animated from a near-zero width at 0 seconds to 512 pixels at 1 second, then given a 12px feather in both directions.
- Added `text.addOpacityReveal` and `ae_add_text_opacity_reveal`. It creates a fixed AE text animator with an opacity range selector that reveals characters from 0 to 1 second. It does not accept expressions, arbitrary selector settings, or script paths.
- Live AE verification passed on text layer 71 (`Creative OS`): retained `Animator 1` was created with a 0–1 second per-character opacity reveal.

## 2026-09-18 — M2 controlled blend modes

- Added `layer.setBlendMode` and `ae_set_blend_mode`. The allowlist supports only Normal, Multiply, Screen, and Add; unsupported compositing modes and locked layers are rejected.
- Live AE verification passed: icon layer 77 uses retained Screen blending in `Creative OS Capability Test` (composition 59). All 33 automated checks pass.

## 2026-09-18 — M2 temporal easing and footage sequencing

- Added `layer.setTemporalEase` and `ae_set_temporal_ease`. It applies a bounded uniform ease influence to existing Position, Opacity, Scale, or Rotation keyframes; it cannot create expressions or change arbitrary graph settings.
- Live AE verification passed: Creative OS text layer 71 Position keys received retained 66% temporal ease influence. The automated suite passes 35/35.
- Verified footage sequencing using the established import, placement, and layer-timing controls: supplied `Ocean_Drone.mp4` was imported as footage item 78, placed as layer 79, and retained with an explicit 1–4 second window in `Creative OS Capability Test` (composition 59).

## 2026-09-18 — M2 core animation completion

### Per-character text stagger and position

- Added `text.addPositionReveal` and `ae_add_text_position_reveal`. It creates one AE text animator with a range selector and a fixed two-dimensional character offset. The selector moves from 100% to 0% between two explicit times, so characters receive the position offset in sequence rather than as one layer-wide move.
- Live AE verification passed on retained text layer 71 (`Creative OS`): `Animator 4` offsets characters by `[0,80]` from 0 to 1 second. Existing opacity and tracking text animators remain available for combined staggered reveals.

### Animated mask feather

- Added `layer.animateMaskFeather` and `ae_animate_mask_feather`. It accepts exactly two increasing keyframes, each with a nonnegative bounded horizontal/vertical feather pair. It cannot alter mask paths or execute arbitrary properties.
- Live AE verification passed on retained icon layer 77: mask 1 now has two feather keyframes, from `[0,0]` at 0 seconds to `[24,24]` at 1 second.

### Controlled effects

- Added `layer.addGaussianBlur` and `ae_add_gaussian_blur`, the first deliberately small effect allowlist. Only Gaussian Blur may be added, and its blur amount is bounded to 0–500. No effect names, property paths, expressions, or arbitrary effect parameters are accepted.
- Live AE verification passed on retained Ocean Drone footage layer 79. AE created `Gaussian Blur` and read back a blur amount of `8`.

### Remaining reference-asset coverage

- Imported the supplied `Paper Scan.jpg` plus `Hand_01.png` through `Hand_08.png` from the approved asset root. All imports and placements remain in `Creative OS Capability Test` (composition 59).
- Paper Scan is placed as layer 89 for the full 0–5 second composition duration. Hand still layers 90–97 are centered at 25% scale and sequenced in consecutive 0.5-second windows from 0 to 4 seconds. This establishes controlled import, placement, and timing coverage for the remaining supplied assets; it does not claim final reference-video art direction.

### Scene recipe runner

- Added a local scene-recipe runner in `services/scene-recipe/` and the example recipe `recipes/capability-scene.json`. It accepts only eight named step types: import asset, place asset, set timing, add text, two-key Position animation, two-key Opacity animation, set review frame, and verify expected layer names.
- Recipes are dry-run by default. `--apply` is explicit and every applied step is sent through the existing local bridge and protocol validation. The runner has no network operation, arbitrary-script step, deletion, undo, save, render, or project-close capability.
- Live AE verification passed with `node examples/run-scene-recipe.mjs recipes/capability-scene.json --apply`: AE retained item 101, layer 102, and text layer 103; Position and Opacity keys were created; frame 24 was selected; and both `Creative OS` and `AE_icon.png` were found by verification.

### Validation and limitations

- Automated validation passes 39 tests, including the public MCP tool inventory, blur/feather request bounds, recipe validation, rejected unrecognized recipe steps, and the non-mutating recipe default.
- The live retained composition is intentionally a capability testbed. It contains duplicate icon/title layers from the first failed recipe attempt and successful retry because project changes are never automatically deleted or undone. The next phase is the dedicated reference-video build and visual review, where a planned composition should be used rather than this accumulating testbed.

## 2026-09-18 — M3 reference-video test (in progress)

- Created a separate retained composition, `Creative OS Reference Test 01` (ID 104), at 1920×1080, 24fps, and 5 seconds. The completed M2 capability test composition remains untouched.
- Initial scene construction uses only supplied local assets and allowlisted controls: dark background (layer 117), Paper Scan texture with Multiply blending (118), Ocean Drone footage with 0.75–4.25 second timing and Gaussian Blur 4 (119), and a styled `CREATIVE OS` title (120).
- The title has retained 0–1.1 second Position keys `[700,460,0]` → `[960,460,0]`, Opacity keys `0` → `100`, plus character tracking and Position reveals. First and closing hand stills are layers 121 and 122 with explicit windows and opacity entrances.
- Markers establish three review beats: title entrance at frame 0, first hand transition at frame 38, and closing hand at frame 82. Bridge frame inventories passed at frames 0, 24, 48, 82, and 108; the playhead is retained at frame 48 for review.
- Limitation: the provided YouTube reference could not be fetched by the local browsing environment, and the native AE canvas is not currently exposed to the visual-automation surface. This first M3 build is therefore a controlled bridge-validation scene, not a claim of a frame-for-frame reference recreation. No project changes were undone, deleted, saved, or closed.

## 2026-09-18 — M3 converted-project reference mapping and timeline recreation

- Moved the local workspace to `D:\Creative-OS` after verifying a complete copy. The AE host now derives its local runtime root from its own script location, so the bridge continues to work after a workspace move.
- Read-only project inspection recovered the reference structure: final comp `Welcome To After Effects` (242) stages `SH01 Welcome` (15) at 0 seconds, `SH02_To` (34) at 1 second, and `SH03 After Effects` (114) at 2 seconds. The title uses `SwearDisplay-BlackCilati`, 450px, white; its Position changes from `[922.36,559.29,0]` to `[922.36,648.29,0]` from 0–1 seconds.
- Added read-only composition and layer-construction inventory to identify source masks, mattes, blend modes, text animators, and effects. The source uses Noise, Posterize Time, Curves, and Hue/Saturation in its final scene, which are recorded as the next controlled-effect requirements.
- Created retained `Creative OS Recreation` (257) in the D: converted project. It stages the three original source scenes at the reference timing and exact 100% centered placement. Readback confirms one scene at frame 0, two at frame 24, and all three at frame 48 and frame 96.
- Added a narrow `layer.setEnabled` operation because AE added the nested source scenes disabled. It accepts only `enabled:true` for an existing unlocked layer; it cannot disable, remove, save, or alter arbitrary properties. Live verification enabled recreation layers 270 and 271 successfully.
- This passes the top-level timeline recreation check. It uses the original source scene precompositions as controlled inputs, so it proves the local bridge can reproduce the final staging exactly but does not yet claim independent reconstruction of every inner scene or effect.

## 2026-11-14 — Email & Leads layout and design direction

- Read the existing After Effects/MCP implementation without changing AE, compositions or local runtime credentials.
- Inspected the user’s existing Satavue Lead Desk in the browser: Today, lead table, market/source/status filters, evidence review, owner and next-action patterns. No real lead export was added to Git.
- Added an independent local layout preview with synthetic sample leads, separate sales/email stages, draft editing, table/board views, local persistence, categorised tags and process plans, CSV import preview/deduplication and full JSON backup/restore.
- Browser verified lead editing, save/reload persistence, tag creation, bulk tag assignment and import preview. Seven model/server tests and 40 existing repository tests passed at this stage.
- Added DESIGN.md as the design baseline after reviewing DesignerHQ’s public product previews and the user’s visual references. Covers component selection, tokens, typography, density, tag semantics, SaaS interaction conventions, accessibility targets and honest preview/integration states.
- User requested shadcn/ui; moving the interface onto React with committed shadcn primitives. This replaces bespoke dialog/control behaviour while preserving the existing AE services.
- Limitations: no Google connection, mail sending, background warm-up, reply automation or live Claude sync. Local storage is per browser/device. Existing Windows AE state was not accessed or changed. Layout work is local on codex/outreach-layout, not pushed.
- Next: finish the shared-component migration, review visual and keyboard behaviour, document the desktop run command, then obtain layout feedback before a GitHub push.

### 2026-11-14 — Shared components and custom workspace revision

- Replaced the first custom-control preview with React and actual shadcn/ui New York v4 registry primitives: Button, Badge, Card, Input, Textarea, Label, Dialog, Sheet, Table, Tabs, Native Select, Checkbox and Progress. Kept MIT attribution and upstream commit provenance. The shadcn registry CLI endpoint was inaccessible, so official registry sources were retrieved from the upstream GitHub repository; TypeScript was transpiled to JSX and imports mapped locally.
- Reworked the composition after user feedback: full-window 52px workspace rail and 216px grouped navigation; concise object titles; review/follow-up/replied tabs; lead-focused table without KPI cards; quiet neutral tags and compact metadata. Removed the decorative outer frame, generic headings and repeated colour blocks.
- DESIGN.md now captures the full-window requirement, shadcn component reuse, independent lead/email states, neutral tags, explicit data provenance, accessible interaction targets and screen acceptance criteria. AGENTS.md points future UI work to this file.
- Added 25-row table pagination; clear/reset filters; imported source-field retention; safe duplicate handling; full JSON export/restore with explicit replace acknowledgement. No real leads were migrated in this session.
- Added a loopback-only production preview server at 127.0.0.1:47832 with an asset allowlist, no API/send endpoints, unexpected Host rejection, no external connections in its production CSP and no access to AE tokens. React development preview uses a separate port 47833.
- Browser verification of the revised app: actual shadcn Sheet focus/record editing; unsaved-change close protection; Checkbox/FormData save; save/reload persistence; review tabs filter records and expose a labelled results panel; tag Dialog focus; dark/light layout review at the available 1280px viewport. A viewport override request did not change the observed 1280px surface, so narrow-screen visual verification is not claimed; the override was reset.
- Measured eight key text/surface pairs: dark body 15.57:1, dark metadata 7.23:1, dark positive 7.78:1, dark attention 8.07:1; light body 14.69:1, light metadata 5.41:1, light positive 6.29:1, light attention 6.34:1. This is a limited colour check, not a complete accessibility audit.
- Validation: production build passed; all 47 automated tests passed; git diff whitespace check passed. Tests run with temporary server fixtures and do not require a frontend build or AE installation.
- AE state: not accessed, changed, undone, saved or closed. Private runtime data and credentials remain excluded from Git.
- Remaining boundaries: browser-local persistence, manual stage labels and CSV exchange only. No Gmail connection, live mailbox checking, sender automation, artificial warm-up, live Claude sync or background worker. Desktop Windows execution and full assistive-technology/responsive audit remain to verify there.
- Local preview branch: codex/outreach-layout. No GitHub push performed. Next: user layout review, then publish the reviewed branch and verify on the Windows desktop.


### 2026-11-14 — Hosted prototype login and persistence preparation

- User created a Google Web OAuth client, Supabase project and Vercel account; supplied public Supabase connection details. Prepared hosting integration locally; no Google secrets, real leads or user passwords were requested, stored or published.
- Added Supabase email/password login, session restoration/refresh through official SDK, sign-out, empty cloud workspaces, cloud persistence and explicit cloud/local copy. Local browser data is not automatically uploaded. Hosted builds fail closed if cloud config is missing; loopback without config preserves local mode.
- Added SQL migration with per-user read RLS, authenticated owner-bound save RPC, direct write denial, expected revision checks and 8 MiB document bounds. Conflicting or failed saves preserve an exportable in-memory document, block further workspace interaction and offer retry; browser close warns while a save is pending. Manual refresh/reconciliation replaces realtime syncing for this prototype.
- Added Vercel configuration (root apps/outreach), frontend-only public env template, ignored private env/deployment files, and DEPLOYMENT.md with SQL, private test user setup, disabled signups, env variables, branch selection and acceptance checks. Google credentials are not used in frontend.
- Validation: 47 existing tests passed; 3 new cloud tests passed, including executing the actual SQL in PGlite/PostgreSQL to check anonymous denial, owner isolation, direct-write denial, conflicts and invalid/oversize documents. Production build passed; Vite reports a 606 kB JS bundle size warning (not a build failure).
- Browser verification was attempted but the in-app browser could not connect to localhost even after starting the server. No updated visual, live sign-in or hosted end-to-end verification is claimed.
- AE state: not accessed or changed. No hosted database migration, remote account modification or Vercel deployment was performed. Gmail OAuth, sending, warm-up and background tasks remain unimplemented.
- Next: user applies SQL and creates a private test login; push branch when remote access is available, deploy with public env values, then verify live auth/save across devices before implementing Gmail callback/token storage.

- Git sync attempt: local commit created, but GitHub rejected the branch push with HTTP 403: the authenticated Kraftelite account does not have write access to ProductDesigner-Ath/Creative-OS. Source remains committed locally; Vercel must wait for an authorised push.

### 2026-11-14 — GitHub access resolved

- User confirmed write access. Retried push successfully: codex/outreach-layout is now on origin, tracking origin/codex/outreach-layout. Hosted prototype implementation commit: 4c15c8d.
- User reports the SQL migration succeeded and private login setup was completed in Supabase; these remote steps have not been independently verified. No source changes or new test runs were required for this push.
- Next: deploy the branch on Vercel with apps/outreach as root and the two public Supabase environment values, then verify live login and persistence. No Vercel deployment or Gmail connection has been performed. AE state unchanged.

### 2026-11-14 — Production deployment and Gmail OAuth implementation

- Confirmed PR #7 merged into main (4687312). Vercel created creative-os with apps/outreach as root, Vite build and the public Supabase configuration. Production URL: https://creative-os-drab-five.vercel.app. Vercel showed Deployed to Production. Final live login check was interrupted by an open Chrome extension popup; no successful cloud login/save is claimed.
- Added server-side Google Web OAuth flow with official google-auth-library, PKCE, ten-minute single-use database state, Secure HttpOnly SameSite callback cookie, verified Google ID-token mailbox binding, strict two-account allowlist and authenticated Creative OS ownership. Main satavue.com is excluded.
- Added AES-256-GCM encrypted refresh-token storage, with owner/mailbox authenticated context. Server-only SQL tables deny browser roles access. Status returns metadata only; explicit connection checks refresh credentials without reading or sending mail. Disconnect deletes stored access and pending state, while explaining separate Google grant removal.
- Added real shadcn Mailboxes connect/check/disconnect states and callback outcomes. Connection requests identity and gmail.send; no inbox read, send endpoint, automated warm-up or background worker is enabled. Updated deployment instructions with exact callback and server-only variables. Existing frontend workspace backups contain no credentials.
- Validation: production build passed (existing nonfatal >500 kB bundle warning); 47 existing tests, 3 cloud tests and 5 Gmail security/integration tests passed. Gmail SQL tested in PostgreSQL/PGlite for server-only access and mailbox constraints. npm audit found 0 vulnerabilities. Remote OAuth consent, migration and secrets remain pending; no mailbox is connected yet.
- AE state: not accessed or changed. Next: deploy the Gmail code, apply the Gmail migration, configure production-only secrets and Google callback, then user approves each mailbox connection and verifies refresh/persistence.

### 2026-11-15 — Gmail branch review and validation

- Resumed the existing codex/gmail-connection branch on the laptop; all prior OAuth implementation files were present. Reviewed token encryption, state consumption/PKCE, verified identity binding, owner-filtered queries, production callback, frontend controls and server-only migration.
- Re-ran validation successfully: 47 existing tests + 3 cloud tests + 5 Gmail tests (55 total), production Vite build and git diff --check. The existing 610 kB bundle warning is nonfatal. No provider credentials are included in tracked source or the migration.
- The installed GitHub CLI is authenticated; no Vercel, Google Cloud or Supabase CLI is installed, no private deployment env file is present in the repository, and browser-control tools are not exposed in this session. Remote configuration and mailbox consent remain unverified and incomplete.
- AE state: not accessed or changed. Next: push/review this branch, then apply the server-only migration and production secrets and register the exact Google callback before consenting to each outreach mailbox.

- Git sync completed: f93ac1a pushed to codex/gmail-connection. PR #8 (https://github.com/ProductDesigner-Ath/Creative-OS/pull/8) passed Vercel preview checks and was merged into main as 0a686b7d0170c8e4f4081dec27f299996957b2a6. Production rollout and Gmail configuration remain unverified. An immediate post-merge API check returned 404, so no successful production Gmail endpoint is claimed.
- User requested Chrome plugin access. Rechecked the available tool registry and Browser instructions; browser interaction/connection tools are not exposed in this session. No Vercel secrets, Supabase migration or Google OAuth settings were changed remotely. Next: restore the Browser connection, verify production rollout, then finish configuration and user consent.
- Follow-up production check reached the deployed Gmail API and returned HTTP 503 with setupRequired=true, confirming the route is live and fails closed until production server secrets are configured. Mailbox consent and connection remain pending.

### 2026-11-15 — Browser access restored; Gmail database prepared

- Chrome Browser plugin became available and connected successfully. Applied 202611140002 Gmail schema through the signed-in Supabase SQL Editor; result: Success. No rows returned.
- Added APP_URL and SUPABASE_URL to Vercel Production only. Vercel confirmed both saved and a redeployment is required. No provider secrets were copied or configured.
- Google Cloud opened under parikalpanastudios@gmail.com and reported missing access to creative-os-514710. Left the Google tab for the user to sign in with the Workspace admin account that owns the project. No IAM access request or permission expansion was performed.
- Remaining: correct Google session, callback/API/scope setup, production-only private credentials/encryption key, redeploy, and user consent for both mailboxes. AE state unchanged.

### 2026-11-15 — Production Gmail secrets saved and OAuth sign-in reached

- User explicitly approved saving SUPABASE_SECRET_KEY and GMAIL_TOKEN_ENCRYPTION_KEY as Production-only Vercel secrets and redeploying. Copied the existing Supabase server key through the browser and generated a cryptographically random 32-byte encryption key; no secret values were displayed, committed or added to frontend variables.
- Vercel confirmed both secrets saved. User completed Vercel authenticator verification. Production redeployment 6sNwyt5t79dg6Upr59WiLts1H3eR reached Ready, Current, on main merge 0a686b7.
- In the signed-in Creative OS Mailboxes view, Retry succeeded with no server setup/storage error and both Connect Gmail controls available. Started OAuth for sagorika@satavuestudio.com; Google reached its password sign-in screen with the correct outreach identity. User sign-in and Google consent are pending; no connected mailbox or token refresh is claimed yet.
- User reports Google callback saved, Gmail API enabled, Audience Internal, and required identity/send scopes selected. These Google settings have not been independently audited. No emails were sent or read. AE state unchanged.

### 2026-11-15 — Gmail callback failure diagnosis

- First real Gmail authorization returned the generic callback failure. Mailboxes remains disconnected. Vercel runtime logs contained platform startup messages only because the callback deliberately suppressed raw provider errors.
- Added fixed, allowlisted callback diagnostic labels separating token exchange (including invalid_client, invalid_grant and redirect_uri_mismatch), identity verification and encrypted token storage. Logged only the fixed failure reason; provider messages, request codes, proofs and tokens remain excluded. Added user-facing explanations tied to those labels.
- Added a handler-level regression test proving valid diagnostics while preventing unknown provider text and credentials from reaching redirects or logs. No change to scopes, account restrictions or token validation. AE state unchanged.
- Next: deploy the diagnostic improvement and retry authorization to identify the provider failure before changing any credentials.
- Diagnostic tests passed (6 Gmail tests), production build passed, and PR #9 passed Vercel preview checks and merged as d4060f1. Production rollout verification and fresh OAuth retry were interrupted because Chrome reported another extension UI blocking automation. No root cause or completed connection is claimed. Next: user dismisses the extension UI, then verify production and retry authorization.

### 2026-11-15 — Reviewed single-email sending implementation

- User screenshot confirmed both outreach mailboxes connected with successful token checks. User requested the reviewed-send milestone. Started codex/reviewed-email-sending and merged remote main normally to preserve the prior merged feature/log history; no force push or reset used.
- Added separate server-only outbox/suppression migration and service-role-only RPCs. Claims recheck approval, immutable source draft, connected sender, persistent recipient suppression, a 20-attempt rolling 24-hour mailbox cap and 60-second minimum spacing under database locks. A review is single-use and expires after ten minutes.
- Added review/status/send/suppress endpoints, UTF-8 plaintext MIME with a real sender address footer, tokenized unsubscribe confirmation/one-click handling, encrypted Gmail refresh-token use and one Gmail submission with no automatic retry. Unknown/interrupted outcomes remain blocked from replay and direct users to check Gmail Sent manually. No existing Gmail token or permission was changed.
- Added shadcn Email workspace controls for saved-draft/sender selection, exact message review, explicit checkbox + Send 1 email, acceptance/uncertain history and confirmed one-way do-not-contact restrictions. Connected mailbox copy now points to the review flow. Manual lead stages remain separate from provider acceptance history.
- Sending is disabled by default; activation requires a real OUTREACH_POSTAL_ADDRESS and REVIEWED_SENDING_ENABLED=true in Production plus the new database migration. No real addresses were invented, no live leads were imported, and no email was sent.
- AE state: not accessed or changed. Remaining: finish automated checks, push/review the branch, apply the migration, configure the user's real postal address, and verify the hosted review UI before enabling real sends. Browser tooling is not exposed in this turn, so no visual audit is claimed.
- Validation completed: 47 existing + 3 cloud + 6 Gmail + 8 sending tests passed (64 total), including disabled-feature/address gates. Actual PostgreSQL migration tests exercised suppression, limits, draft changes, expiration, single claims and browser-role denial. Production build passed with the existing nonfatal >500 kB bundle warning; git diff --check passed. Provider calls were injected fakes; no real email was sent. Hosted visual/sending validation and activation remain pending.
- The final activation-gate test initially failed only because its message matcher expected words instead of the OUTREACH_POSTAL_ADDRESS variable label. Corrected the assertion and reran all 8 sending tests successfully; the underlying safety gate was already returning 409 correctly.
- Pushed fc4905f/fdb1a47 to codex/reviewed-email-sending and opened PR #10: https://github.com/ProductDesigner-Ath/Creative-OS/pull/10. Vercel preview deployment/checks passed and GitHub reports mergeable. Left the PR unmerged because the production sending migration, real footer address and hosted review validation are still pending; existing production Gmail connections continue unchanged.

## 15 November 2026 — Unified leads and semantic feedback

- Removed the separate Pipeline navigation destination. Lead desk now offers labelled shadcn Table / Board buttons with pressed state and a locally remembered view preference. Switching preserves filters, selection and table page.
- Added a shared Alert primitive and Feedback wrapper with centralized red/error, amber/warning, green/success and blue/information colors, distinct Lucide icons and accessible severity labels. Applied to Gmail connection results, sending errors/configuration/uncertain outcomes, form validation, auth/load/save failures and action toasts. Send history also distinguishes result severity; accepted by Gmail still does not imply delivery.
- Updated DESIGN.md as the source of truth. Production build and diff whitespace check pass; existing large JS bundle warning remains. Browser extension tooling is unavailable, so no live visual or keyboard audit claimed. No messages sent; no database, credentials or After Effects changes.
- Next: deploy this UI update and inspect both themes and responsive layouts in the hosted app.

## 15 November 2026 — Complete independent CSV lead import

- Audited the supplied export: 1,000 records, 24 columns, 24,000 cells; 412 funded startups, 366 agency partners, 222 salons/studios. No exact duplicate rows or duplicate company/email pairs; 509 missing email addresses kept blank. Sales status: 999 New, 1 Pitched. These are source labels, not verified provider activity.
- Verified every original cell survives normalization and CSV re-export through originalFields. Normalized record payload approximately 1.89 MB, below the 8 MB workspace ceiling. Source text was read in complete line windows after file-transfer tooling was unavailable; source byte encoding/line endings were normalized, not claimed byte-identical. Private lead contents remain outside Git and deployed assets.
- Expanded field mapping and lead editor to cover contact role, location, phone, verification, deal value, listing, needs, offer, fit, rejection reason and prior contact/sender. Kept original raw fields on each record; preserved existing drafts. Added source row/column and missing-email counts plus matched-row warnings to import preview.
- Removed external Original Lead Desk navigation/settings/import links and URL constant. Imported records are standalone; no source sync exists.
- Validation: all 24,000 original cells verified in both normalized records and exported CSV; 8 outreach tests pass including a regression for exact raw values, blank emails, all legacy field mappings and historical main-domain sender isolation. Production build and diff check pass; existing bundle warning remains.
- Limitation: no signed-in Chrome control is available, so the user's live Supabase workspace has NOT been modified. Final action is upload original CSV via Import CSV, inspect expected 1,000 source rows / 24 columns, resolve any existing matches, then import. Keep the user's existing lead(s); do not restore over the workspace. No messages sent. After Effects unchanged.

## 16 November 2026 — Research drafts and explicitly approved first-contact scheduler

- Added Email workspace Drafts & schedule tab using committed shadcn controls, keeping Send one email separate. Preparation guidance uses genuine expected correspondence and authentication tests, without fake warm-up activity, invented scores or inbox guarantees. Daily settings default to paused/10 and support 1–15 attempts per mailbox; once configured, the allowance includes manual claims. Main satavue.com sender remains excluded.
- Added optional source-bound OpenAI Responses drafting. User explicitly selects up to 10 leads; the UI names OpenAI as the data destination. Only bounded saved business research is sent, not email/phone fields; no browsing/scraping or social credentials. Model/key are server-configured, store:false, strict subject/body/warnings schema, no automatic approval. Existing drafts and concurrently changed research are protected. Completed partial generation results are saved if a later request fails. Drafts are Creative OS records, not Gmail Drafts.
- Added optional Gmail read-only reconnect behind a permission explanation and Google consent. Send-only remains the default. A declined read grant preserves the stored connection. Implemented conservative pre-dispatch checks: any recipient reply since approval stops that queued email; exact hard-bounce DSNs suppress, delays hold, incomplete/failed checks pause. Message bodies are processed in memory and not stored. This is not a unified inbox, continuous sent-thread monitoring or yes/no classification.
- Added private queue/settings/heartbeat schema and service-only approval/slot/claim/expiry RPCs. Slot planner suggests the next weekday 09:00–17:00 browser-timezone slot, spaced 30 minutes with a 10–15 target. Explicit approval covers exact recipient/body/footer/time. Claims recheck saved draft, scopes, suppression, enabled mailbox, fresh inbox check, date/window/rolling allowances and uniqueness under locks. Manual API cannot dispatch a queued snapshot early. Old/missed slots expire in bulk rather than forming catch-up bursts. Provider submissions are never automatically replayed after uncertainty or a processing interruption.
- Added authenticated worker endpoint and optional Supabase Cron/pg_net/Vault setup SQL. Separate Production feature flag, random worker secret, recent heartbeat and per-mailbox enable action are required. Migration itself registers no job, makes no external request and starts no sending. Scheduled follow-ups remain absent, as requested pending strategy discussion.
- Validation: root 48 tests, cloud 3, Gmail 7, manual sending 8, queue/drafting 8 = 74 passed. Actual SQL tested in PGlite with deterministic clock, including ownership/permissions, timing, manual route guard, default pause, read-check requirement, immutable source, allowance and expiration; mocked Gmail/OpenAI exercise stop conditions and no replay. Production build passed (existing large-bundle warning), diff check passed. Queue tests rerun after final slot/expiry refinements passed. No real emails, Google reconnections or paid AI calls made. No After Effects state changed.
- External setup not performed: browser extension unavailable; new migration has not been applied remotely, provider model/key absent/unverified, read-only consent not completed, job not registered, feature not activated. Live UI/keyboard and separately approved recipient tests remain required. DEPLOYMENT.md section 6 gives the concrete activation order and rollback. Keep this release as a reviewable PR until migration/configuration are ready.

### Scheduler final review

Clarified manual-limit copy when the queue's lower daily allowance is configured. An uncertain provider result or failed acceptance recording now also pauses the mailbox for explicit Gmail Sent inspection, in addition to blocking replay of the claimed message. The queue regression asserts that pause. Queue/manual-send checks and build were rerun for this refinement; no external services were invoked.

### GitHub review and preview status

Pushed commits ed4dcc5 and e0048cf to codex/outreach-preparation-scheduler and opened PR #13. The intended Vercel creative-os preview passed. A second repository-linked Vercel project named outreach failed; GitHub exposes only an inspect-logs command, not a build reason. No Vercel authenticated browser/CLI connection is available here, so the secondary project's cause is unresolved and no configuration was changed blindly. PR remains open/unmerged, production unchanged, and the migration/credentials/consent/job activation steps remain pending.

## 16 November 2026 — Release drafting independently of scheduler activation

User requested finishing automatic drafting on the live app. Split authenticated draft-readiness status from queue storage and made the UI load both independently. Draft generation uses only the already-existing private workspace and provider configuration, so the scheduler migration is no longer a prerequisite for releasing drafting. Missing queue schema shows a warning and leaves scheduling controls unavailable; automatic sending remains opt-in and untouched. Added regressions proving readiness and owned-workspace generation do not query scheduler tables or expose secrets. Queue suite now has 10 passing cases after this addition; production build/diff checks are the release checks. Provider key/model still require private Vercel configuration; no browser/Vercel connector or CLI is available in this session. No real draft generation expenditure or email sends occurred, and After Effects is unchanged. Next: push, check Creative OS preview, merge the independently usable drafting screen, then complete private provider setup.

## 2026-11-16 — Creative Studio workspace entry

- Started from the current deployed `main` branch, which contains the newer lead-management and email workflow. The older local Creative OS interface was not copied over it.
- Added a separate Creative Studio entry in the application rail using the triangle icon requested by the user. The email icon now opens the lead and email workspace.
- Added a Studio page for website, development and motion work. It explicitly separates web-based work coordination from local application execution: After Effects remains available through the approved local bridge and is not exposed as an arbitrary public web command endpoint.
- This deliberately extends the current navigation scope in `DESIGN.md` at the user's direct request. The existing lead and email workflows remain intact.
- Validation: `git diff --check` passed. The production Vite build is currently blocked in this clean checkout because `apps/outreach/node_modules/.bin/vite` is absent after the locked dependency install; no build-pass claim is made. Next step: repair the dependency install or run the build in the deployment environment, then publish the branch.

## 2026-11-16 — Studio preview validation

- The Outreach app dependencies were installed with development dependencies included after the environment's production-only npm setting omitted Vite.
- `npm.cmd run outreach:build` now passes: Vite completed a production bundle successfully. The only build note is the existing JavaScript chunk-size warning.
- Started the local Studio preview at `http://127.0.0.1:47833/` and verified the triangle rail button opens the Creative Studio page. The mail rail button remains the entry to Lead desk and email work.
- The Studio page is a web coordination surface. It intentionally does not execute After Effects commands remotely; those remain on the approved local bridge.

## 2026-11-16 — Studio mode navigation

- Updated the Creative Studio triangle mode so it switches the entire navigation context, not only the main content panel.
- The Studio sidebar now contains Studio, Reference room, App bridges, and Development log. The email rail icon returns to the lead and email workspace and restores its lead-specific menu.
- Added clear hosted-workspace screens for reference review, approved app bridges, and Studio implementation notes. They describe the current boundary accurately: web coordinates work; the local bridge handles approved production-app commands.
- Validation: `npm.cmd run outreach:build` passes. Browser verification confirmed the triangle exposes the Studio-specific sidebar and the main Studio page.

## 2026-11-16 — Visible Creative Brief and expanded app bridges

- Replaced the invisible Create brief status notification with a visible in-page Creative Brief form. It has project name, work type, direction, Save brief, Cancel and Add references actions.
- Expanded Studio → App bridges to show the agreed local production adapters: After Effects, Blender, Photoshop, Illustrator, InDesign, Figma and Premiere Pro. Each has an explicit Working, Needs setup or Planned state and does not claim a remote command connection.
- Validation: `npm.cmd run outreach:build` passes. The browser automation session disconnected during the live-preview reload; source compilation is verified and the local preview server remains available at port 47833.

## 2026-11-16 — Projects foundation

- Added a third Projects rail entry. A project is now the durable container for a saved Creative Brief and its connected work context.
- Saving a Studio brief creates an Active project with its name, work type, direction, timestamps and activity entry, then opens the Projects area.
- Added a first Projects page with a project list, retained brief direction, task creation, task status, and explicit reference/output counts. These records are part of the workspace document, so hosted workspaces persist them through the existing authenticated workspace save path.
- Local workspaces continue to save projects in browser storage; hosted access from other devices requires the existing Supabase deployment configuration and authenticated sign-in.
- Validation: `npm.cmd run outreach:build` passes. App-bridge connection work remains deferred until this project-management foundation is reviewed.

## 2026-11-16 — Project-specific navigation

- Projects now has its own sidebar context rather than inheriting the lead and email navigation.
- The project sidebar contains Project overview, Brief, Tasks, References, Outputs and Activity. The selected section is reflected in the open project header.
- Validation: `npm.cmd run outreach:build` passes. The next refinement can make each project section an independently focused panel; the current project view already retains the matching brief, task, reference/output and activity data together.

## 2026-11-16 — Shared project context and reference attachment

- Added a persistent project context bar to Studio and Reference Room. It selects the active project and displays its reference, task and output counts.
- Reference Room now adds a URL or working note directly to the selected project. Each saved reference records type, timestamp and a project activity entry.
- This establishes the project as the shared source of truth between Studio creation and source-material review. Local video uploads and app-generated outputs will use this same project ID when their hosted connections are added.
- Validation: `npm.cmd run outreach:build` passes.

## 2026-11-16 — Studio and Projects UI consistency repair

- Fixed shared-shell context bugs in both new systems. Studio subpages now keep the Studio rail active and use Studio labels in the breadcrumb and footer.
- Projects now uses Projects labels in the shell and removes lead-specific status copy from its context.
- Project sidebar selections now focus the matching content: Brief, Tasks, References, Outputs or Activity. Overview retains the complete project summary.
- Validation: `npm.cmd run outreach:build` passes. Browser inspection is temporarily unavailable in the automated in-app session, so verification is build-level until the session reconnects.

## 2026-11-16 — Workspace rail and account-control repair

- Corrected the main rail icon treatment: inactive workspace icons use the neutral rail style and only the active Studio mode receives the orange context surface.
- Removed the duplicate settings and profile controls from the top navigation.
- Kept Settings at the bottom of the left rail and made the left profile avatar a button that opens an account menu. Hosted workspaces show Sign out; local preview accurately shows Not signed in.
- Validation: `npm.cmd run outreach:build` passes.

## 2026-11-16 — Unified Studio shell and project context

- Unified active-state treatment across rail and side navigation; inactive icons are neutral and the active workspace uses the semantic orange context surface.
- Replaced the triangle rail symbol with a centered Studio clapperboard mark and simplified the project rail to a plain folder icon.
- Removed development log from the Studio menu, removed light/dark switching, and made the workspace permanently dark.
- Moved the selected-project control into the top bar for Studio, Reference Room, App Bridges and Projects. All work is now explicitly attached to that current project context.
- Added local file selection in Reference Room. The selected file’s name, type and size are saved to the project as local-reference metadata; full cross-device binary file storage will require the future hosted storage connection.
- Made the existing rail collapse icon functional and moved account/sign-out controls to the left rail only.
- Validation: `npm.cmd run outreach:build` passes.

## 2026-11-16 — Neutral Studio and Projects active states

- Removed orange emphasis from the new Studio and Projects rail/sidebar active states.
- Restored the established neutral active treatment: muted surface, divider and primary text.
- Validation: `npm.cmd run outreach:build` passes.

## 2026-11-16 — Local creative app bridge evidence refresh

- Recovered the local-only app-host agent handshake on `127.0.0.1:47832`; its host token stays in ignored local connection storage and is not part of the repository.
- Verified Illustrator through the allowlisted Windows COM inspection: Illustrator `30.8.1` responded with zero documents open. This confirms the current bridge can inspect that local application and can offer its existing controlled sample-create operation.
- Photoshop inspection reached the local agent but did not complete; its current result is `needs_setup` with a local Adobe scripting/launch failure. No documents were edited.
- InDesign inspection reached the local agent but Windows returned `0x80080005` (`CO_E_SERVER_EXEC_FAILURE`) while retrieving its COM server. No documents were edited.
- Figma's local MCP transport and tool catalog are reachable, but its Figma Desktop plugin has no active file connection. It remains `needs_setup` until the desktop plugin is running in an open Figma file.
- Premiere Pro remains planned: this repository has no Premiere bridge implementation, so it must not be labelled connected.
- Limitation: these results apply to the existing local service at `D:\Creative-OS`; the web workspace currently presents connection readiness and project context, but does not yet invoke that service from its UI.
- Follow-up recovery attempt: launching Photoshop and InDesign normally did not resolve their failures. InDesign returned the same COM-server launch error; Photoshop's inspection stalled, so the local bridge agent was restarted to return the service to an idle connected state. Both Adobe apps and all documents were left open and untouched.

## 2026-11-16 — Connection sweep and verified local sample

- Tested the local application connection inventory. Illustrator is the only newly verified connected product: the allowlisted sample flow created an editable `sample.ai` (231,221 bytes) and a validated PNG preview in ignored local artifact storage. The receipt confirms Illustrator 30.8.1, one open sample document, and a successful save.
- Photoshop remains `needs_setup` because the controlled inspection does not complete. InDesign remains `needs_setup` because Windows cannot start its COM server (`0x80080005`). Figma's local MCP transport responds, but Figma Desktop has no attached plugin/file session. Premiere Pro, Webflow and Framer have no implemented local bridge.
- After Effects received a read-only `composition.getActive` request through its localhost bridge. It created a retained receipt but no response, so it is intentionally treated as unavailable. The bridge's durable safety lock means it was not retried automatically.
- Blender dry-run inspection reports its configured local executable timed out and is not available. No Blender scene was created.
- No existing user documents were modified. Generated Illustrator artifacts remain local and ignored by Git.

## 16 November 2026 — Integrate existing Studio before account-scoped assistant

Merged the existing creative-studio-hub work into a branch based on the released drafting/scheduler code. Resolved App and log conflicts by preserving Studio/Projects features and the current email draft flow, including draft warnings and save result handling. Existing project JSON uses the same private workspace document. Production build passed; no external application, email or deployment action performed. Next: add separate persistent assistant conversations/files/memory so chat history does not enlarge or overwrite workspace documents.

## 16 November 2026 — Restore production Studio/Projects regression

User reported that the latest production deployment replaced the expected interface. Confirmed main was released from the email feature branch without the previously existing creative-studio-hub shell. Paused new assistant development and isolated the already-merged restoration as codex/restore-studio-projects. It restores the existing Studio, Projects, Reference room, project sections and navigation while preserving current draft preparation/manual sending and saved project data in the same workspace JSON. No database or account data changes, credentials, sending activation or After Effects actions. Root 48 tests, cloud 3, production build and diff checks pass. Next: deploy this focused restoration and verify the production bundle exposes both Studio/Projects and Drafts & schedule before resuming assistant work.

## 16 November 2026 — Persistent Studio assistant implementation

- Continued from restored main 8ec3639 on codex/persistent-studio-assistant. Added an Assistant action to the existing topbar and a shared shadcn Sheet with Chat, Memory and Files tabs. Studio, Projects, all project sections, leads and email navigation remain present.
- Separate private owner-scoped conversations, messages, revisioned memory notes and attachment metadata; private Supabase Storage bucket. Account JWTs verified server-side on every request; mutation Origin checked. Project/lead context validated against the owner's saved workspace. Studio notes plus scoped notes and bounded recent/keyword-recalled history inform responses. No claim of unlimited recall or importing external ChatGPT history.
- Private signed uploads accept PDF/image/UTF-8 text, max 5 MiB/file and three/message. Actual bytes validated before readiness; bytes do not enter workspace JSON. Existing Reference room file metadata is not retroactively converted into file bytes. Files can be opened or reattached in their original conversation. Old attachments are not automatically resubmitted to the model.
- Server calls OpenAI Responses with store:false and structured output, no external tools. Email suggestions have explicit Save as lead draft; baseline and workspace CAS protect newer edits. No approval, schedule, send, source scraping or local application action is available to chat. Provider failure retains failed user turns; idempotency prevents automatic model replay.
- Memory notes use compare-and-swap revisions. Recent conversations/messages refresh while panel is open; notes reload explicitly to preserve local edits. Conversation export includes all paginated messages plus metadata/notes, not file bytes. Deletion removes blobs before rows; recent uploads impose a two-hour wait so signed upload links expire before deletion. Failed deletion remains retryable.
- Checks so far: eight assistant tests passed (including actual PGlite migration, browser-role denial, cross-owner FK, memory conflict, turn idempotency/deletion lock, source-bound proposals, provider failure). Production Vite build passed with existing large-chunk warning. No paid provider call or private-cloud migration performed. Browser visual/keyboard review unavailable in this session. Existing AE/document state untouched.
- Next: complete regression checks, publish review branch/PR, then apply the assistant migration and configure OPENAI_API_KEY plus ASSISTANT_MODEL before deploying/trying the panel on the same Creative OS account on two devices.

## 16 November 2026 — Assistant regression validation

- Full root suite: 48/48 passed. All outreach suites: 36/36 passed, including eight new assistant checks (84 tests total). Production build passed; original large-chunk warning remains. `git diff --check` passed. Tests use synthetic data and mock provider calls; no actual email or paid model request.
- Reviewed file lifecycle concurrency: reservations and deletion now lock the conversation; a two-hour upload-token expiry wait prevents signed uploads recreating removed blobs. Added precise attachment failure feedback, full-history JSON export and focus return to the labelled Assistant trigger.
- Retained all restored workspace modes and AE state; no bridge requests. Actual cross-device/cloud upload checks and browser visual/keyboard review remain pending. Production is unchanged until the reviewed branch is released and assistant schema/configuration is applied.

## 16 November 2026 — Assistant review branch published

- Published commit 3a605bd and opened PR #15: https://github.com/ProductDesigner-Ath/Creative-OS/pull/15. Production main was not changed.
- Additional Vite SSR smoke check rendered the restored App with synthetic cloud data and confirmed Assistant, Studio, Projects and Lead desk labels without runtime errors. This is a rendering check, not browser interaction or visual acceptance.
- Next activation prerequisite remains the assistant SQL migration and server model/key configuration, followed by actual two-device/cloud smoke checks. AE state remains untouched.

## 16 November 2026 — Assistant merged to main at user request

- User explicitly requested pushing to main. Merged PR #15 with a merge commit preserving history: 8c7f00ff40aece39794968d645777fef1ff0e903. Local main fast-forwarded to the merged remote branch; restored Studio/Projects shell retained.
- Feature validation remains 84 passing tests and successful production build. Vercel production deployment triggered by main merge; assistant database migration and OpenAI configuration still require confirmation before live responses can be called working. No database writes, paid model requests, mail sending or AE changes performed.

## 16 November 2026 — Make Assistant chat discoverable

- User could not find chat after release. Confirmed production HTML includes the new assistant stylesheet; the original entry point was only in the crowded topbar. Added a labelled Assistant chat sidebar action across Studio, Projects and Email, retaining the topbar action. Added `?assistant=1` deep link and responsive header sizing so project context does not crowd the action.
- Preserved lead edit guard and restored workspace navigation. No database, mail or After Effects actions. Next: production build/render checks, push this focused visibility fix and verify deployment. Model responses remain dependent on assistant schema and server configuration.
- Visibility fix validation: production build and diff checks passed; Vite SSR with synthetic workspace and `?assistant=1` confirms the labelled sidebar trigger and expanded chat state. Browser visual review remains unavailable.

## 16 November 2026 — Multi-provider assistant and in-app API connections

- User requested GPT/Claude-style assistance and OpenAI, Claude and Higgsfield connections directly in App bridges. Added a full-window chat layout with recent conversations and a compact-panel option, provider selection, preserved Studio/project/lead context and account memory. Existing workspace shell remains intact.
- Added owner-scoped encrypted API connection storage and an App bridges panel with password entry, exact chat model ID, verify/save, connection check and remove-key actions. API keys never enter workspace JSON, exports, URLs or response payloads. AES-GCM binds credentials to account and provider; AI_CREDENTIAL_ENCRYPTION_KEY uses the existing Gmail encryption key as fallback without changing it. Connection revisions prevent another device's key being silently overwritten.
- OpenAI/Claude adapters use fixed API origins, structured replies and selected private file inputs. Conversations keep their provider and model; changing provider starts a new conversation. No tools, email sending or creative application actions added. Higgsfield is explicitly a media provider, not chat: connection verification requests an upload URL only, without image/video generation or a claimed model-access guarantee.
- Verified official OpenAI authentication, Claude Messages/structured-output/model APIs and Higgsfield authentication/quick-start contracts. Higgsfield shared docs use key-ID/secret terminology while current quick-start uses one complete copied credential: UI accepts the complete copied key as-is and sends `Authorization: Key <credential>`, without inventing fields or splitting the value.
- Validation so far: production build passed; 13 assistant/connection tests passed, including actual migrations, owner-bound encryption, browser-role denial, conflict handling, provider request formats and failure preservation. Markdown dependency installation encountered a restricted global npm cache; retrying with an isolated temporary cache. No actual provider request, key, database write, mail or AE change performed.
- Next: finish formatting/accessibility, run regression/render checks, publish review and main release with explicit migration prerequisites.

## 16 November 2026 — Provider routing, formatted chat and activation path

- Added safe Markdown/GFM display with raw HTML skipped, copy-response control and Enter/Shift+Enter composer behavior. Installed dependencies through an isolated cache after the system npm cache denied writes; dependency audit reported zero vulnerabilities. No system cache permissions changed.
- Added direct App bridges route (`?view=bridges`) and a setup shortcut from unconfigured chat. Provided one rerunnable SQL installer that applies missing assistant and provider migrations while retaining existing data, with a real-schema rerun test.
- Preserved legacy environment-based OpenAI chat when the provider table is not installed. Missing schema remains explicit for in-app key actions/Claude. Provider selection cannot redirect an existing conversation or accept arbitrary API hosts.
- Checks so far: 15 assistant/connection tests passed and production build passed; existing bundle-size warning persists and Markdown increases the bundle. No real provider, private Supabase or creative-tool calls performed; AE state retained. Next: complete all regression and server rendering checks and publish the release.

## 16 November 2026 — Multi-provider release validation

- Root suite 48/48 and all outreach suites 43/43 passed. Two additional targeted regression tests also passed: saved conversation provider overrides a conflicting browser provider, and stale key replacement preserves the current credential (93 passing checks total across the verified suites).
- Vite SSR rendered Studio, Projects, App bridges, Reference room, Leads, Email and Mailboxes with the shared assistant entry. App bridges render includes OpenAI, Claude, Higgsfield and the original application bridges. Production build and diff checks passed. Browser visual/keyboard, real provider and private database checks remain unperformed; no claim of live provider access.
- Added a combined migration installer, documented exact in-app connection steps, environment fallback behavior, model pinning, media limitations and billing separation. Existing queue generation and sending are unchanged; no After Effects state modified.
- Next: publish and merge reviewed code to main, verify the primary Vercel release; private activation requires the user to run the provided SQL and enter their own provider credentials in the app.

## 16 November 2026 — Release multi-provider chat to main

- Merged PR #16 (https://github.com/ProductDesigner-Ath/Creative-OS/pull/16) into main as 3d52ee8034b6f90a7445a0d20ce86decb953c633, preserving the existing integrated workspace. Primary Creative OS Vercel preview passed. The separate legacy `outreach` project remains misconfigured and fails independently.
- Published full-window GPT/Claude chat and in-app AI connections with 93 verified passing tests and successful build/server-render checks. No private credentials were collected, no schema applied remotely, and no paid provider/media/email/creative-bridge action occurred. AE state unchanged.
- Next private activation: run supabase/setup/ai_assistant.sql once, then connect keys under Studio → App bridges → AI connections. Provider access is not verified until the user's own key check succeeds.

## 16 November 2026 — Single global bottom-right Assistant entry

- User requested a common chat entry instead of repeated navigation actions. Removed the sidebar and topbar Assistant buttons and added one fixed bottom-right launcher across workspace modes, reusing the shared Button, existing dialog focus-return ID and lead-edit guard.
- Added desktop/mobile safe-area spacing and a 48px minimum target, below existing modal overlays. Chat state, provider settings, application navigation and all AE work remain unchanged. No database or provider operations.
- Next: build and render-check that each workspace exposes exactly one launcher, then push to main and verify the primary Vercel deployment.
- Validation: production build and diff checks passed; server-render checks across all seven workspace modes confirm exactly one global launcher and no sidebar chat action. Existing bundle-size warning remains. Browser visual interaction was not available. Publishing this focused UI change directly to main under the existing release authorization.

## 16 November 2026 — Chat window icon controls

- Replaced the expand/compact text action with Maximize2/Minimize2 icons and grouped it beside an X close button in the chat header. Disabled the duplicate shared Sheet close button for this instance only; both actions reuse shared Button primitives, accessible labels/tooltips and touch sizing.
- Preserved expand state, Escape handling, unsaved-content close guard and focus return to the global launcher. No server, credential, email, database or AE operations changed.
- Next: production build/diff checks, push to main and verify primary deployment.
- Validation: production build and diff checks passed. Existing bundle-size warning persists; browser visual/keyboard checks remain unavailable. AE state untouched. Publishing the focused icon change to main.

## 2026-12-03 — Install Bridge
Replaced static status claims with selection, hosted selection handoff to the local preview, session-protected setup and read-only verification. Run npm run outreach:install, npm run outreach:build and npm run outreach with Node 22+ and open http://127.0.0.1:47832/?view=bridges. Keep the companion running. It reuses an authenticated bridge or starts one on install.
Build passed and 51 tests passed with loopback enabled. On macOS the Install Bridge and Test connection controls each returned Connected from project.listCompositions (zero compositions). No project edits. Hosted deployment and Windows remain unverified. GitHub remote history lacked the other adapters. Next step is to obtain the missing plugin and adapter sources.

## 2026-12-03 — Individual bridge actions
Replaced the shared action with Install Bridge and Test connection per supported app. Reused the local Figma Console MCP runtime and Desktop Bridge manifest with figma_get_status probe enabled. Added an isolated Blender Python version check using factory startup and disabled auto-execution. The hosted link targets one local row.
Build and 51 tests passed. Actual local UI returned 75 AE compositions without edits. Figma needs Desktop Bridge running inside a design file. Blender 4.0 preferences exist but no executable was found. Resume with Test connection after plugin startup or set BLENDER_EXE and restart the companion. Hosted and Windows flows remain unverified.

## 2026-12-03 — Startup verification and sign-in incident
The workspace checks installed adapters on mount and focus. Production uses an origin-restricted loopback session limited to status and test. Installation requires local confirmation. Reload verified After Effects Installed and Connected (75 compositions), Figma Installed and awaiting plugin, Blender Needs setup. Build and all 51 tests passed. No project edits.
Production HTML returned 200. Supabase Auth failed DNS resolution locally and through Google public DNS (NXDOMAIN). Sign-in now reports service unavailability. Project state requires dashboard sign-in. Verify project availability and DNS before retesting login. Deployment verification pending.

## 2026-12-03 — Production verification for 3039773
GitHub main received 3039773. Vercel creative-os reported success. The production page at https://creative-os-drab-five.vercel.app/ served index-BIS8eufX.js containing the per-app install controls, startup session check and sign-in service error. The separate outreach deployment reported failure (dpl_Dyoni7LodQYsN5UHAuHKUqr2rpGs). Its cause remains unverified.
Login remains unresolved. Public DNS returned NXDOMAIN for the configured Supabase hostname. Check project status in the authenticated dashboard, confirm the configured URL and retest sign-in and workspace loading. Hosted bridge verification requires a working session and the updated companion. Local checks are recorded above.

## 2026-12-03 - Production deployment check
The legacy outreach project ran npm run build in the repository root and failed. Its Git integration was disconnected. The primary creative-os project uses apps/outreach. The first subsequent preview passed with one Vercel check. The previous main commit retained the old failed check. This documentation update triggers a fresh production build.

## 2026-12-03 — Outreach foundation
Overview previously listed every pending lead. It now shows up to five action groups. Open a group or View all for search, filters and 10/25/50-row pagination. Companies groups by normalised company name. Expand a company to add another contact. CSV and lead records support industry, department, authority, LinkedIn, city and country. Companies sharing a name can appear together. No destructive migration.
Enter a local meeting time on the lead to set Call booked. Upcoming meetings appear in the header and Overview and open the contact sheet. These are manual records. Calendly sync, unread notifications, cancellation handling and automatic company-wide sequence holds remain pending.
Knowledge stores dated decisions, evidence and preferences. Up to 15 active entries feed lead chats. Saving an edited generated message in the lead sheet queues a comparison for review (latest per lead, 20 total). Only explicit preferences are promoted. Test with a signed-in provider before relying on generated drafts.
Local build passed with a bundle-size warning. 51 root and 48 outreach tests passed. Browser checks used sample records for grouped actions, filtered tasks, company expansion, prefilled contact form, meeting fields and knowledge navigation. No sends, live provider calls or project edits. Development branch only. Next work covers discovery, enrichment, Calendly and reply-aware day 3/7/15 scheduling.

## 2026-12-03 — Discovery, booking holds and Claude follow-up review
Added Discover, a market-specific opt-in scheduler, account Claude drafting, day 3/7/15 review, signed Calendly ingestion and company-level database holds. See apps/outreach/DEPLOYMENT.md for setup and limitations. Discovery initially timed out and included mismatched headquarters. Country-first filtering, headquarters matching and executive end-date checks returned ten EU records in the local UI. Verified the Follow-ups tab and signed-out state.
Production build passed with the existing chunk warning. 51 root and 52 outreach tests passed, including migration execution, cancellation replay, claim holds, signature validation, sequence dates and Claude context. No live mail or provider drafts, external booking, production migration, scheduler activation or AE edits. Remaining work includes verified department contacts, live provider validation and threaded follow-up dispatch.

## 2026-12-03 - Duplicate Vercel deployment resolved
Pushes triggered both projects. The outreach build for 411bdbe ran npm run build at the repository root and failed with Missing script: build. Disconnected the legacy outreach Git integration. Vercel project inspect verified outreach is disconnected and creative-os tracks main with apps/outreach as its root. No application or AE changes. Check the next push for a single Vercel project.

## 2026-12-04 — Outreach delivery and research
Added reviewed day 3/7/15 Gmail thread scheduling, reply polling, Hunter contact review, Claude research and meeting briefs, website and booking settings and conversion summaries. The supplied Satavue URL returns a coming-soon page. Booking URL pending. Local UI verified Knowledge, Companies and Overview. Vite passed with a bundle warning. 51 root and 54 outreach tests passed, including database claims, duplicate enrollment, threading and contact filtering. No live messages or AE changes. Supabase CLI authorization, production migration, workers, Calendly and Hunter setup and signed-in verification remain pending. See apps/outreach/DEPLOYMENT.md.

2026-12-04 — Default new outreach drafts to https://cal.com/sataview/15min. Saved settings take precedence. Cal.com events require a separate webhook. Outreach build and 54 tests passed.

2026-12-04 — Added signed Cal.com booking events and shared dashboard labels. Build and 55 tests passed. Production configuration pending.

2026-12-04 — Applied queue, booking, discovery and sequence migrations in production via SQL editor. Verified 16 RLS tables. Enrolled EU and added Vercel daily discovery with Overview status. Build and 56 tests passed. Cal.com owner configured, signing key pending.

2026-12-04 — Added follow-up time validation for days 3, 7 and 15. Build and 57 tests passed. Gmail read consent and production scheduler activation pending. No mail sent.

2026-12-04 — Installed production pg_cron and pg_net, provisioned Vault and Vercel verifier, configured Hunter. 58 tests and build passed. Mail delivery remains paused.

2026-12-04 — Verified both Gmail scheduler endpoints returned HTTP 200 with a fresh heartbeat and sending paused. Configured Cal.com production signing variable. Provider delivery requires verification.

2026-12-05 — Consolidated five API authentication paths and two booking handlers. Malformed OAuth cookies could throw when character and byte lengths differed. Validate hex before constant-time comparison. Generated the assistant installer from source migrations, verified identical bytes, and pinned the UI download to the previous SQL snapshot. Regenerate and refresh that link if the schema changes. 51 root and 61 outreach tests passed, production build passed, npm production audit clean. No AE changes. Verify deployed request rejection before relying on release.

2026-12-05 — Added reviewed public requests, saved social searches, fit scoring, portfolio ranking, evidence-based Claude audits and proposals, reply suggestions, domain checks and deal estimates. Applied and verified restricted cache. Public scan reached seven feeds but found no qualifying posts after filtering job roundups. Local scoring UI verified. 117 tests and build passed. No AE changes or emails. Live Claude, Gmail consent and scheduled feed delivery remain to verify.

## 2026-12-10 — Lead generation branch, first collector

Existing company lookup lacked a dedicated multi-board hiring scan. Added local Ashby and Greenhouse collection, source grouping and email candidates for review. Reproduction and scope in services/discovery/README.md. Sandbox network blocked the first scan. Approved network run returned 30 listings from four boards and one distinct email candidate. Three fixture tests passed. No deployment, scheduler, database writes, outreach or AE changes. Next expand source coverage and validate contact relevance.

## 2026-12-10 — Lever and restricted discovery runner

Added public Lever pagination using documented fields and no third-party packages. See services/discovery/README.md for review and reproduction. Initial restricted run denied snapshot rename. Granted read access to runs alongside write access. Five fixture tests passed and five boards responded with 30 matching listings total, zero from Spotify. Branch only, no deployment, Gmail or AE changes. Next validate more Lever boards and expand discovery.

## 2026-12-10 — Expanded market test and Discover integration

Initial expanded scan hit ten 404s from invalid board identifiers. Removed invalid entries, added location review after hybrid contracts ranked too highly and flagged Velir's application constraint. Two clean 50-board runs yielded 119 unique posting URLs across 28 companies each. Reproduce via services/discovery/README.md. Dated public snapshot in Discover with manual research intake. All 79 tests passed and Vite built with a chunk size warning. Server rendering confirmed count, source and existing company state despite sandbox blocking Vite's optional WebSocket. All 119 records passed in-memory source and inactive outreach checks. No browser or production database test. No deployment, Gmail or AE changes. Next validate agency eligibility and add direct buyer sources.

## 2026-12-10 — Direct buyer and partnership screening

Call scanPosts in apps/outreach/lib/public-posts.mjs to reproduce the 16 public feed searches. Two launches and a DIY post matched broad wording. Fixed the punctuation boundary after a second run retained both launches. Third run returned zero matches and no source errors. Discover now distinguishes partnership language and public authors from verified buyers. Two manually reviewed procurement briefs include expiry, submission instructions and research-only intake. Published recipients are in notes, not campaign email fields. No automated RFP refresh or decision-maker verification. 81 tests and production build passed with bundle size warning. Branch only, no deployment, browser test, AE changes or email activity. Next automate tender sourcing and validate eligibility.

## 2026-12-10 — Proposal timeline

Discover previously listed static dates without urgency. Added India calendar countdowns, open and closed views, exact cutoff handling and due date handoff. CDCPDA time is unknown, with Pacific day end used for archiving only. Open /?view=discover and save both requests. Verified 8 and 25 days, 119 hiring listings and both saved states after browser reload in local preview. 82 tests passed and build succeeded with chunk size warning. No production deployment, AE changes or outreach. Source refresh for these curated briefs remains manual.

## 2026-12-10 — Discovery views and procurement research

Separated five views to reduce clutter. Run node services/discovery/tenders.mjs then rebuild outreach to refresh the CriticalWP snapshot. Ten notices retrieved, three additional briefs checked on issuer sites. Directory-only matches require human review. The research log is a dated snapshot, not a permanent automatic history. Verified navigation and five local saved leads in browser. Corrected a component filename collision before commit to preserve existing booking and pipeline research. Build passed with size warning, 84 tests passed. Branch preview only, no production, outreach or AE changes. Next add historical storage and additional buyer sources.

## 2026-12-10 — Retired company directory

Removed Wikidata client, company lookup, overview schedules, server access and allowed origin. Legacy market settings are ignored. Daily public posts remain independent. Verified four Discover views and five briefs in local preview, no provider references in build, 83 tests passed. No deployment, existing records deleted or AE changes. Production needs branch rollout.

## 2026-12-10 — Cloud discovery activated

Deployed tracked outreach files from 1b84ce9 directly to Creative OS production without merging main. Vercel confirmed two registered daily schedules at 02:30 and 14:30 UTC. Hobby timing is approximate. Manual morning cron returned HTTP 200 and unauthenticated access returned 401. Combined local live check reached 50 boards, 16 social searches and 10 tender notices. 84 tests passed. Overview and Discover read the server feed. Latest 180 run summaries retained. Unverified notices remain separate from reviewed leads. No outreach or AE changes. Signed-in production rendering and natural scheduled runs still need observation. See DISCOVERY.md for standing scope.

## 2026-12-10 — Reconcile production dashboard

Signed-in audit found five briefs missing from production Lead Desk. Added all five and verified persistence on reload. Overview and expanded hiring list agreed at 118 links. Research log used a static 119-item snapshot. Switched to retained cloud data and handled empty scans. Build and 84 tests passed. Production rollout via tracked outreach archive. Only manually triggered history observed so far. No outreach or AE changes.

## 2026-12-11 — Lead pipeline backend: prospect review queue, companies and contacts

Branch `claude/project-thread-7gnccv` = `main` + `codex/lead-generation` (merged cleanly) + this work. Requested by Ath: strengthen the lead area, remove loose pieces, keep PM and invoicing for later. UI/UX redesign happens in a separate thread; this step is backend plus minimal navigation cleanup.

Changes
- Migration `202612110001_lead_pipeline.sql` adds five server-only tables: `creative_os_signals` (every hiring post, public request and tender, unique by URL, first and last seen), `creative_os_discovery_runs` (run log with per-source counts and errors), `creative_os_prospect_reviews` (accept, dismiss or snooze per company), `creative_os_companies` and `creative_os_contacts` (several contacts per company, lowercase unique email per owner, trigger keeps contacts on the owner's own companies). `accept_creative_os_prospect` records the decision and creates or reuses the company in one call.
- The twice-daily discovery job now also stores fresh scan items as signals and logs a run. Re-runs update `last_seen` only, so the first sighting and older evidence are never lost. The previous feed cache is still written so the current Discover screen keeps working until the UI thread moves to the new API.
- New `/api/leads/{prospects,sources,companies,review,contact,find-contacts}`. Reads are GET, writes are same-origin POST; every call verifies the signed-in owner. The prospect queue groups live signals by company, ranks direct requests above tenders above hiring signals, hides companies already in Lead desk, accepted, snoozed, or dismissed (new evidence after a dismissal resurfaces the company), and drops postings not seen for three days. Hiring signals are capped at 50/100 and labelled "Hiring signal only" (DISCOVERY.md: never infer purchasing intent from jobs).
- Accepting returns a Lead desk record (stage New, email stage Researching, evidence with dated source links) for the browser to save; nothing is approved or sent.
- Hunter domain search now keeps up to five decision makers (founder, CEO, heads, directors, design, brand, marketing, product), skips generic and invalid addresses, maps verification to verified/risky/unverified and saves them as contacts. Needs `HUNTER_API_KEY` from an account Ath owns.
- Removed loose pieces: Processes & systems page, its modal and header button; the unused Gmail setup popup. Studio and Projects are hidden from the rail until project management work starts (code kept). App bridges moved into the lead menu as "Connections" so AI keys stay reachable.

Tests: 9 new tests in `apps/outreach/tests/leads.test.mjs` (signal normalisation, queue ranking and hiding rules, contact picking, lead creation, source stats, Hunter failures, endpoint auth/origin/method, SQL roles and constraints in PGlite, scan recording). Outreach 85 + discovery 8 + root 51 pass. Production build passes (existing chunk-size warning). Local render check: Overview, Lead desk, Connections and Discover load with no page errors.

Not done / limits: migration not yet applied to Supabase; nothing deployed. Discover still reads the old feed cache; switching it to `/api/leads/prospects` is UI work. Leads themselves still live in the workspace document; moving opportunities into tables is a later step once the new Lead desk UI exists. Tags and Knowledge pages are unchanged pending the UI thread. No After Effects state touched. No emails sent.

Next: apply the migration, merge, watch the next 08:00/20:00 IST runs fill `creative_os_signals`, then wire the Discover review queue in the UI thread.

## 2026-12-11 — new lead sources and the Project or Subscription track

Builds on the lead pipeline step. Ath chose new sources before automation.

- Funding signals (`apps/outreach/lib/funding.mjs`): TechCrunch venture, EU-Startups and Wamda feeds (software rounds from the last 45 days, Seed to Series B ranked highest) and SEC Form D filings (tech issuers only; funds, pooled vehicles and amendments skipped; up to five named officers or directors kept). Form D runs only when `SEC_CONTACT_EMAIL` is set, because SEC asks automated clients to identify themselves. A funding round is a reason to research, never proof of need.
- One-time project requests: new public search terms (pitch deck, rebrand, Webflow, Framer, UX audit, logo, app redesign), new service patterns, and the monthly HN "Freelancer? Seeking freelancer?" thread (top-level Seeking freelancer posts only). Contract job postings now become Project prospects, capped at 65, above full-time hiring signals (capped at 50).
- Government tenders (`apps/outreach/lib/public-tenders.mjs`): UK Contracts Finder, EU TED (design CPV codes) and US SAM.gov (design NAICS codes, only when `SAM_API_KEY` is set). Only notices with an open deadline and a source link are kept.
- Offer track: every signal, prospect and lead carries `offer` = project or subscription. Requests and tenders are projects unless the post asks for ongoing, retainer, monthly or embedded work. Funding and full-time hiring are subscription. A won Project lead shows "Offer the design subscription" in Needs attention until its tag is changed. CSV import and export carry the tag.
- Accepting a Form D prospect files its named officers as contacts (no email, source "SEC Form D").
- Migration `202612110002_lead_sources.sql`: adds the `funding` kind, `offer` and `people` columns; marks existing requests and tenders as projects.

Tests: `tests/sources.test.mjs` (6 fixture tests for feeds, Form D, tenders, the HN thread and the SEC contact rule) and one new leads test plus migration checks. Outreach and discovery 100 pass, root 51 pass, build passes.

Not done / limits: not deployed and the migration is not applied. Real feeds were checked by hand for format only; live counts will show after the first scheduled run. Reddit is left out because its terms block automated reading. Nothing is sent automatically.

## 2026-12-12 — automation up to the send

Most of the send side already existed: reviewed scheduling in weekday 09:00–17:00 slots, follow-ups on days 3, 7 and 15 that stop on a reply, bounce, booking or unsubscribe, and a fresh Gmail check before every send. This step automates the work between accepting a prospect and approving its first email.

- `apps/outreach/lib/prepare.mjs`: on accept, the server looks up contacts with Hunter when the company has a domain and nobody with an email, picks the best contact (verified decision maker first), guesses the recipient's time zone from the location, and writes a first draft with the owner's Claude connection. The draft direction follows the offer track: projects get "name the need, rough quote after a call"; subscriptions get "embedded design team, monthly", with no prices or savings. Claude flags "Weak fit:" when the evidence does not show a funded software company or a design need.
- Public requests found on boards (for example the HN freelancer thread) with no email get a proposal to post by hand, never an email.
- `POST /api/leads/prepare {leadId}` redrafts an open lead; it refuses leads already past the first email.
- The suggested send slot now follows the recipient's business hours when their time zone is known. The picker still shows the owner's own time.
- Every prepared email stops at "Ready for review". Approval, scheduling and sending are unchanged and still need the owner.

Tests: `tests/prepare.test.mjs` (6). Outreach and discovery 106 pass, root 51 pass, build passes.

Also: optional `HUNTER_API_KEY_2` is tried only when the first Hunter key is rejected or out of credits (both lookups share `lib/hunter.mjs`).

Not done / limits: drafting needs Claude connected in Connections; without it the lead is prepared without a draft and says so. Time zones are a best guess from location text. Discover's accept button (UI thread) should show the `prepared` warnings returned with the lead. Not deployed.

## 2026-12-12 — daily top picks

Ath chose this over learning from results and agency workspaces.

- `apps/outreach/lib/screening.mjs`: after each scheduled scan, Claude (the owner's connection) screens up to 45 new or changed prospects in batches of 15 against the ideal client (funded software startups, Seed to Series B, USA, Middle East, EU, UK) and both offer tracks. Each gets pick, maybe or skip, a 0–100 fit and a one-line reason. A prospect is screened again only when new evidence arrives.
- `GET /api/leads/prospects` now returns `picks` (up to 10 picks, best fit first), `queue` (maybes and unscreened) and `screenedOut` (skips, with reasons). Skips stay visible and can still be accepted; nothing is dismissed, accepted or contacted automatically.
- `POST /api/leads/screen` screens on demand.
- Migration `202612120001_prospect_screens.sql`: one new server-only table. Before it is applied the queue works unscreened.

Tests: `tests/screening.test.mjs` (4) and migration checks. Outreach and discovery 111 pass, root 51 pass, build passes.

Not done / limits: needs Claude connected in Connections; without it the queue is unscreened and the scan logs nothing new. Screening costs one Claude call per 15 prospects. The Discover screen (UI thread) needs to show the picks list and the screened-out list. Not deployed.

## 2026-12-13 — open-source data for a stronger pipeline

Ath asked to use published GitHub projects where they are secure and have no hidden agenda. The rule applied: use their data, not their code. Nothing from these projects runs inside Creative OS, and no new npm packages were added.

Vetted and used:
- **yc-oss/api** (github.com/yc-oss/api): daily JSON of Y Combinator companies, built from YC's public directory. `lib/yc.mjs` reads the current and previous year's batches from raw.githubusercontent.com and keeps active, early-stage software companies in the US, Canada, Europe, UK or Middle East, as funding signals (subscription track), top 60 per scan, best first (hiring and recent batches score higher). The company website comes with the signal, so accepting fills the domain and contact lookup can start at once. The repository shows no licence file; the data are public company facts and only the JSON is read.
- **disposable-email-domains** (CC0, about 11,000 domains), vendored at a fixed commit in `apps/outreach/data/` with a README. `lib/email-checks.mjs` rejects throwaway domains and domains with no mail server (DNS MX lookup only, never SMTP), and marks personal mailboxes. Used when a contact is added by hand and when a lead is prepared.

Looked at and not used:
- Wappalyzer forks (webappanalyzer): GPL-3.0 data. `lib/site-signals.mjs` uses a small fingerprint list of our own instead (Webflow, Framer, WordPress, Wix, Squarespace, Shopify, Bubble, HubSpot, Next.js, Notion sites, Carrd) and flags dated sites (old copyright year, no mobile viewport, old jQuery, Bootstrap 3). On accept or prepare, the homepage is read once (https only, two redirects at most, no IP addresses, 8 s timeout) and the result goes into the lead notes for the draft.
- SMTP mailbox verifiers (Reacher, AfterShip email-verifier): need outbound port 25, which serverless hosts block, and probing mail servers can harm sender reputation.
- LinkedIn and job-board scrapers (for example JobSpy) and paid scraping actors: they break those sites' terms.

Also: `vercel.json` includes `data/**` with the API functions so the vendored list ships.

Tests: `tests/open-data.test.mjs` (4) and updated prepare tests. Outreach and discovery 115 pass, root 51 pass, build passes. Not deployed.

## 2026-12-13 — learn from results

Ath chose this over product-launch signals and agency workspaces.

- `apps/outreach/lib/results.mjs`: maps each lead back to its source (the part after " · " in the lead's source) and offer track, and counts prospects found, accepted and dismissed, leads, emailed, replied, meetings, won and lost. Outcomes use the furthest stage reached, the send history and Gmail reply records.
- Ranking: a source with at least 10 decisions, or 8 emails, gets a score nudge of up to ±15 in the review queue, from how often you accept it and how often it gets replies, compared with all sources (smoothed so small numbers do not swing it). The reason shows in the prospect's "why" line.
- `GET /api/leads/results`: per-source rows with rates and the current rank adjustment, per-offer rows, and a weekly report (this week against last week: prospects found, accepted, dismissed, emails sent; replies, meetings and wins to date; best replying source).
- Read-only: nothing is changed, dismissed or contacted.

Tests: `tests/results.test.mjs` (4). Outreach and discovery 119 pass, root 51 pass, build passes.

Not done / limits: replies and wins have no dates in the workspace, so the weekly report gives them as totals to date. Source counts cover signals still held (the most recent 3,000). A results page in the app is UI-thread work. Not deployed.

## 2026-12-13 — Hunter email verification before review

- When a lead is prepared (on accept or on demand), the chosen address is checked with Hunter's Email Verifier (half a credit) unless Hunter already marked it verified. Invalid or disposable results move on to the next best person, up to three checks. The result is saved on the contact. Without a Hunter key, nothing changes.
- `lib/hunter.mjs` `hunterVerify` uses the same second-key fallback as contact search.

Tests: 2 new in `tests/prepare.test.mjs`. Outreach and discovery 121 pass.

Limit: contacts table statuses are verified, risky or unverified; a failed address is saved as unverified and could be checked again on a later prepare.

## 2026-12-13 — startup launch signals (Show HN)

Ath chose startup launches as the next source.

- `apps/outreach/lib/launches.mjs`: each scan reads Show HN posts from the last 14 days with at least 5 points (public HN search API). It keeps named products with their own https website and drops code libraries, open-source tools and hobby posts. Each becomes a `launch` prospect on the project track, live for 21 days, ranked between direct requests and funding. Front-page and software launches score higher. The product website comes with the signal, so accepting fills the domain.
- Migration `202612130001_launch_signals.sql` adds the `launch` kind.
- Product Hunt is not included: its API terms forbid commercial use without permission from Product Hunt (hello@producthunt.com).

Tests: `tests/launches.test.mjs` (3) plus a migration check. Outreach and discovery 124 pass, root 51 pass, build passes. Not deployed.

## 2026-12-16 — lead-to-meeting pipeline, Phase 1: bookings and replies

Ath asked for the pipeline in the build plan to be live by 1 January 2027.

- Booking link: drafts and the assistant use https://cal.com/satavue/15min. A saved old cal.com/sataview link is read as the new one (`bookingLink` in `lib/pipeline.mjs`).
- Bookings: each Cal.com or Calendly booking change adds one in-app alert (`bookingAlert`, deduplicated, never fails the webhook). In the app, `usePipelineSync` checks bookings and sorted replies every minute and moves leads on (`lib/lead-sync.mjs`): a booking sets Call booked and the meeting time, a reschedule moves the time, a cancel returns the lead to Replied, and an unknown address becomes a new lead with source "Website booking". Each booking and reply is applied once, so a stage changed by hand afterwards is kept.
- Replies: when the inbox check finds a reply it still stops the sequence first, then reads the reply, sorts it with Claude (owner connection) into interested, proposal, not now, wrong person, declined, opt-out, out of office or unclear, and falls back to a word match. Opt-outs go to do-not-contact at once. The type, snippet and date are saved on the reply hold and an alert is raised. Lead effects: interested and the rest set Replied, proposal sets Proposal, declined sets Lost (never after a booked call), not now sets a check-in date 90 days on, opt-out sets Unsubscribed.
- API (`/api/queue/...`): `replies` and `alerts` (GET), `reply-type` (POST, owner correction; opt-out also suppresses) and `alerts-read` (POST).
- Migration `202612160001_reply_types_alerts.sql`: reply type columns on `creative_os_reply_holds` with an owner read policy, and a server-written `creative_os_alerts` table.

- Follow-ups without per-item review (Ath's rule: only first emails and proposals wait for review): when the worker is idle and `FOLLOWUP_SENDING_ENABLED` is `true`, it takes one first email sent in the last 3 days, checks holds (reply, booking, company, pause, internal-only), has Claude write the day 3, 7 and 15 follow-ups and enrols them through `enrol_creative_os_sequence` (`lib/auto-followups.mjs`). Slots are the first free half-hour on a weekday 09:00-17:00 in the lead's zone, 30 minutes from the mailbox's other sends and under its daily cap. Each first email is tried once (`creative_os_outbox.auto_enrol_at`); a failure raises an alert and the manual Follow-ups planner still works. Every send is still re-checked for replies, bookings, opt-outs and bounces by `claim_creative_os_followup`.

Tests: `tests/pipeline-sync.test.mjs` (8), `tests/auto-followups.test.mjs` (3). Outreach 128 pass, build passes.

Not done yet: automatic answers to interested and wrong-person replies, out-of-office resume, alert emails, and the new Outreach and alerts screens from the Figma design.

## 2026-12-16 — automatic answers to replies

- `lib/answers.mjs`: when the inbox check sorts a reply as interested, Claude writes a short answer with the booking link (https://cal.com/satavue/15min, required in the text); for wrong person, a thank-you asking who to speak to. It is sent in the same Gmail thread (In-Reply-To the reply), without review, at most once per lead (`answer-<lead>` fingerprint), only when `FOLLOWUP_SENDING_ENABLED` is on, inside the mailbox's daily allowance and the internal-only rule, and never to a suppressed address. An uncertain send is marked unknown and never replayed. Each answer or skip raises an alert.

Tests: `tests/answers.test.mjs` (3). Outreach 131 pass.

Not done: resuming follow-ups after an out-of-office reply (the reply hold still stops them; the reply is marked out of office for the owner), and alert emails (alerts are in the app, which Ath accepted).
