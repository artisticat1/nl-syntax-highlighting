# Multilanguage Part-of-Speech Highlighter

A plugin for [Obsidian.md](https://obsidian.md/) that highlights adjectives, nouns, adverbs, verbs, and conjunctions in the editor. Inspired by iA Writer. Forked from [artisticat1/nl-syntax-highlighting](https://github.com/artisticat1/nl-syntax-highlighting).

![screenshot 1](img/screenshot_1.png)

Colours can be customised in the plugin settings.

The language of the text can be selected in the plugin settings under **Language**. Each language is processed with a fork of [compromise](https://github.com/spencermountain/compromise) and marked with a maturity indicator: 🟢 stable, 🟡 beta, 🔴 experimental.

Only English is bundled in `main.js` (~550 KB). The other language packs are downloaded on first use from jsDelivr (pinned versions, ~0.5–0.75 MB each), cached in the plugin folder (`langs/`), and work offline afterwards; on mobile they are imported directly from the CDN. Manage them under **Language packs** in the settings (Download / Remove).

![screenshot 2](img/screenshot_2.png)

The highlighting can be toggled on or off at any time via the command **Multilanguage Part-of-Speech Highlighter: Toggle on/off** in the Command palette.

Multilanguage support includes:
- 🟢 English ([compromise](https://github.com/spencermountain/compromise))
- 🟡 German ([de-compromise](https://github.com/nlp-compromise/de-compromise))
- 🟡 Spanish ([es-compromise](https://github.com/nlp-compromise/es-compromise))
- 🟡 French ([fr-compromise](https://github.com/nlp-compromise/fr-compromise))
- 🟡 Italian ([it-compromise](https://github.com/nlp-compromise/it-compromise))
- 🔴 Portuguese ([pt-compromise](https://github.com/nlp-compromise/pt-compromise))
- 🟡 Japanese ([ja-compromise](https://github.com/nlp-compromise/ja-compromise))

## Contributing

Any contributions and PRs are welcome.

## Acknowledgements

This plugin uses [compromise](https://github.com/spencermountain/compromise) and its language forks ([de](https://github.com/nlp-compromise/de-compromise), [es](https://github.com/nlp-compromise/es-compromise), [fr](https://github.com/nlp-compromise/fr-compromise), [it](https://github.com/nlp-compromise/it-compromise), [pt](https://github.com/nlp-compromise/pt-compromise), [ja](https://github.com/nlp-compromise/ja-compromise)) to detect parts of speech.
