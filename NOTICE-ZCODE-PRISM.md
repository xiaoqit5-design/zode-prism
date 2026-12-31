# Zcode Prism derivative notice

Zcode Prism 0.4.2 is an independent Windows ZCode adaptation of Codex Prism 0.4.8, incorporating Obsidian Prism work by RMvdesi and the Codex Prism contributors. It is licensed GPL-3.0-only.

The `prism/` directory vendors the Codex Prism runtime, schema, local storage, media transfer, optional Wallpaper Engine integration and bundled Spectrum assets needed to run independently. Original source attribution is retained. The vendored store's data root is changed to `.zcode-prism` (or `ZCODE_PRISM_DATA_DIR`), and package metadata identifies this adaptation's runtime version. Runtime assembly namespaces the copied UI, changes target guards for ZCode, supplies reversible structural anchors and semantic color mappings, replaces task/usage components with inactive adapters, and substitutes app-specific views.

The `src/` directory implements the ZCode-specific integration. Preserve this notice, original source headers, LICENSE, NOTICE and THIRD_PARTY_NOTICES.md when redistributing. The upstream notices provide provenance and do not imply that every upstream feature is enabled here.

The local zcode-beautify installation informed initial investigation of ZCode's CDP startup and semantic color tokens; its runtime files and npm dependencies are not bundled.

On 2026-12-31, schema.mjs, mascot-companion.js, dock-views.js, dock.css, optics/rig.js and optics/bond.js were extended for three additional independently selectable actor species, with a four-actor concurrency cap. In 0.2.2, src/anime-pets.js was redrawn using native Canvas vector paths, and optics/rig.js was extended to render vector layers with expression-aware caching and continuous squash/stretch transforms. Existing pixel actors retain their original rendering path. These are newly authored interpretations of Doraemon, Pikachu and Totoro, not copied official sprites. Character names identify their respective characters and do not imply affiliation or endorsement. No image-generation output is included in the runtime.

In 0.3.0, the vendored schema, wallpaper runtime and wallpaper view add an independent sidebar-alpha setting. ZCode-specific surface styles remove stacked scrims. New numeric-only usage adapters subscribe read-only to the visible session projection and use the existing native diagnostic reader for request TPS; Codex task reaction and calendar integrations remain disabled.

In 0.3.1, usage is placed inline immediately before the native model selector with cache, TPS and context ordering, including narrow-window compaction and reversible host styling.

In 0.4.0, the signed live-UI update protocol in `src/updates/` (GitHub release lookup, release envelope verification, two-generation atomic switch with rollback) is adapted from Codex Prism with this project's own release identity: `project.json` names this repository, the signed asset is `zcode-prism-ui.json`, the signed file list extends the upstream `UI_PARTS` with the `zcode/` adaptation layer, and `src/updates/publisher.pub` is the public half of a P-256 publisher key generated on the maintainer's own Windows account. It never queries the Codex Prism repository and does not trust its publisher key. The maintainer tools in `tools/` (CNG signing, signed packaging, privacy and attribution gate) are likewise adapted. Codex Prism's Windows update recovery and shortcut icon repair are not included.

Also in 0.4.0, `src/anime-pets.js` adds a fourth vector companion, 小虎 (xiaohu), a grey-brown tabby kitten with a cream muzzle and chest, a ringed tail and a pink ruffled collar, drawn from the maintainer's own kitten photograph with native Canvas paths. It is not a third-party character. The species registries in the vendored `prism/src/config/schema.mjs`, `prism/src/runtime/mascot-companion.js`, `dock-views.js`, `dock.css`, `optics/rig.js` (whose spec alphabet gains `x`) and `optics/bond.js` list the new species, and `src/zcode-surfaces.css` renders it smoothly like the other vector actors.

In 0.4.2, 小满 (xiaoman) is an original Canvas orange tabby companion drawn with reference to owner-provided photographs. The source photos and their metadata are not distributed.
The same release adds 小葵 (xiaokui), an asymmetric calico, and 小新 (xiaoxin), a blue-eyed long-haired bicolor. Both are original Canvas illustrations based on owner-provided photos; source photos are not distributed.
