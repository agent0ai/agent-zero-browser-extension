# Third-party assets and source licensing

The owner authorized making this source repository public on 2026-09-06.
No project-wide source license has been selected. Public visibility is not a
blanket license grant; dependency/font licenses apply only to their own works.
Source licensing and the asset provenance below remain release-review items.

## Font

The font binary was copied from Agent Zero's bundled `webui/vendor/fonts`
assets. Its upstream SIL Open Font License 1.1 file sits beside it in
`public/fonts` and is carried into built packages. The exact binary hash,
rather than an unverified upstream version or commit, identifies this copy.

| Asset | Upstream | SHA-256 |
| --- | --- | --- |
| `rubik-variable.ttf` | [Rubik Project Authors](https://github.com/googlefonts/rubik) | `1b3a7437ba2af80e465e773ed60c5036d1ba6ace492d89046dbcf18fb31e4e88` |

Copyright 2015 The Rubik Project Authors. See the complete license text in
`public/fonts/rubik-OFL.txt`.

## Settings icon

The gear outline in `src/instance/App.tsx` is the `settings` glyph of Google's
Material Symbols, read from the icon font bundled with Agent Zero's Web UI
(`webui/vendor/google`), so the gear matches the one in the Web UI. Material
Symbols are licensed under the Apache License 2.0. Its text ships in the
package as `licenses/material-symbols-LICENSE.txt`.

## Existing icons

The three PNGs in `public/icons` are pre-existing workspace assets preserved
in this initial private import. Their original authorship and redistribution
rights have not been established; this is an open public-release gate, not a
claim that they were generated or are covered by the font licenses.

## JavaScript dependencies

The package bundles one runtime dependency, [Preact](https://github.com/preactjs/preact)
(MIT, copyright 2015-present Jason Miller). Its license text ships in the
package as `licenses/preact-LICENSE.txt`. Build and test tools are not
distributed. The lockfile records the exact dependency graph.
