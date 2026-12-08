import { App, PluginSettingTab, Setting, SettingDefinitionItem, debounce } from 'obsidian';
import MultilanguagePosHighlightPlugin from './main';
import { NlpLanguage, LANGUAGES, QUALITY_META } from "./nlp";


export interface MultilanguagePosHighlightPluginSettings {
	adjectiveEnabled: boolean,
	adjectiveColor: string,
	nounEnabled: boolean,
	nounColor: string,
	adverbEnabled: boolean,
	adverbColor: string,
	verbEnabled: boolean,
	verbColor: string,
	conjunctionEnabled: boolean,
	conjunctionColor: string,
	classToApplyHighlightingTo: string,
	wordsToOverride: string,
	enabled: boolean,
	language: NlpLanguage,
}

export const DEFAULT_SETTINGS: MultilanguagePosHighlightPluginSettings = {
	adjectiveEnabled: true,
	adjectiveColor: "#b97a0a",
	nounEnabled: true,
	nounColor: "#ce4924",
	adverbEnabled: true,
	adverbColor: "#c333a7",
	verbEnabled: true,
	verbColor: "#177eB8",
	conjunctionEnabled: true,
	conjunctionColor: "#01934e",
	classToApplyHighlightingTo: "",
	wordsToOverride: "",
	enabled: true,
	language: "en",
}


export class MultilanguagePosHighlightSettingTab extends PluginSettingTab {
	plugin: MultilanguagePosHighlightPlugin;

	constructor(app: App, plugin: MultilanguagePosHighlightPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();

		new Setting(containerEl)
		.setName("Enabled")
		.setDesc("Toggle the highlighting on or off")
		.addToggle(toggle =>
				toggle.setValue(this.plugin.settings.enabled)
					.onChange(async (value) => {
						this.plugin.settings.enabled = value;
						await this.plugin.saveSettings();
						this.plugin.updateExtensionEnabled(value);
					}));


		new Setting(containerEl)
		.setName("Language")
		.setDesc("Language used for part-of-speech detection. 🟢 stable, 🟡 beta, 🔴 experimental.")
		.addDropdown(dropdown => {
			const current = this.plugin.settings.language;
			for (const lang of LANGUAGES) {
				dropdown.addOption(lang.code, `${QUALITY_META[lang.quality].emoji} ${lang.name}`);
			}
			dropdown
				.setValue(current)
				.onChange(async (value) => {
					const code = (LANGUAGES.some(l => l.code === value) ? value : "en") as NlpLanguage;
					this.plugin.settings.language = code;
					await this.plugin.saveSettings();
					this.plugin.reloadEditorExtensions();
					this.display();
				});
		});

		new Setting(containerEl).setName("Parts of speech").setHeading();

		const adjectives = new Setting(containerEl).setName("Adjectives");
		let adjectiveToggle:HTMLElement;

		adjectives.addToggle(toggle =>
			{
				adjectiveToggle = toggle.toggleEl;
				adjectiveToggle.parentElement?.parentElement?.prepend(adjectiveToggle);

				toggle.setValue(this.plugin.settings.adjectiveEnabled)
					.onChange(async (value) => {
						this.plugin.settings.adjectiveEnabled = value;
						await this.plugin.saveSettings();
						this.plugin.reloadStyle();
					})
			}
		);

		adjectives.addColorPicker(component => component
			.setValue(this.plugin.settings.adjectiveColor)
			.onChange(async (value) => {
				this.plugin.settings.adjectiveColor = value;
				await this.plugin.saveSettings();
				this.plugin.reloadStyle();
		}));



		const nouns = new Setting(containerEl).setName("Nouns");
		let nounToggle:HTMLElement;

		nouns.addToggle(toggle =>
			{
				nounToggle = toggle.toggleEl;
				nounToggle.parentElement?.parentElement?.prepend(nounToggle);

				toggle.setValue(this.plugin.settings.nounEnabled)
					.onChange(async (value) => {
						this.plugin.settings.nounEnabled = value;
						await this.plugin.saveSettings();
						this.plugin.reloadStyle();
					})
			}
		);

		nouns.addColorPicker(component => component
			.setValue(this.plugin.settings.nounColor)
			.onChange(async (value) => {
				this.plugin.settings.nounColor = value;
				await this.plugin.saveSettings();
				this.plugin.reloadStyle();
		}));



		const adverbs = new Setting(containerEl).setName("Adverbs");
		let adverbToggle:HTMLElement;

		adverbs.addToggle(toggle =>
			{
				adverbToggle = toggle.toggleEl;
				adverbToggle.parentElement?.parentElement?.prepend(adverbToggle);

				toggle.setValue(this.plugin.settings.adverbEnabled)
					.onChange(async (value) => {
						this.plugin.settings.adverbEnabled = value;
						await this.plugin.saveSettings();
						this.plugin.reloadStyle();
					})
			}
		);

		adverbs.addColorPicker(component => component
			.setValue(this.plugin.settings.adverbColor)
			.onChange(async (value) => {
				this.plugin.settings.adverbColor = value;
				await this.plugin.saveSettings();
				this.plugin.reloadStyle();
		}));



		const verbs = new Setting(containerEl).setName("Verbs");
		let verbToggle:HTMLElement;

		verbs.addToggle(toggle =>
			{
				verbToggle = toggle.toggleEl;
				verbToggle.parentElement?.parentElement?.prepend(verbToggle);

				toggle.setValue(this.plugin.settings.verbEnabled)
					.onChange(async (value) => {
						this.plugin.settings.verbEnabled = value;
						await this.plugin.saveSettings();
						this.plugin.reloadStyle();
					})
			}
		);

		verbs.addColorPicker(component => component
			.setValue(this.plugin.settings.verbColor)
			.onChange(async (value) => {
				this.plugin.settings.verbColor = value;
				await this.plugin.saveSettings();
				this.plugin.reloadStyle();
		}));



		const conjunctions = new Setting(containerEl).setName("Conjunctions");
		let conjunctionToggle:HTMLElement;

		conjunctions.addToggle(toggle =>
			{
				conjunctionToggle = toggle.toggleEl;
				conjunctionToggle.parentElement?.parentElement?.prepend(conjunctionToggle);

				toggle.setValue(this.plugin.settings.conjunctionEnabled)
					.onChange(async (value) => {
						this.plugin.settings.conjunctionEnabled = value;
						await this.plugin.saveSettings();
						this.plugin.reloadStyle();
					})
			}
		);

		conjunctions.addColorPicker(component => component
			.setValue(this.plugin.settings.conjunctionColor)
			.onChange(async (value) => {
				this.plugin.settings.conjunctionColor = value;
				await this.plugin.saveSettings();
				this.plugin.reloadStyle();
			}));


		new Setting(containerEl).setName("Misc").setHeading();

		new Setting(containerEl)
			.setName('Words to override')
			.setDesc('Occasionally, words may be misclassfied. Type words here to override their classification. Use the format word: part-of-speech, with each word separated by a new line. e.g. snowy: adjective')
			.addTextArea(text => text
				.setValue(this.plugin.settings.wordsToOverride)
				.setPlaceholder(`snowy: adjective
cloud: noun`)
				.onChange(async (value) => {
					this.plugin.settings.wordsToOverride = value;
					this.plugin.loadWordsToOverrideDict();

					this.plugin.reloadEditorExtensions();
					debounce(() => {
						this.plugin.reloadEditorExtensions();
					}, 1000);

					await this.plugin.saveSettings();
				}));


		new Setting(containerEl)
		.setName('CSS class to apply syntax highlighting to')
		.setDesc('If specified, the syntax highlighting will only be applied to notes with the "cssclass" property in their YAML equal to the specified value.')
		.addText(text => text
			.setValue(this.plugin.settings.classToApplyHighlightingTo)
			.onChange(async (value) => {
				this.plugin.settings.classToApplyHighlightingTo = value;
				await this.plugin.saveSettings();
				this.plugin.reloadStyle();
			}));

	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		const languageOptions: Record<string, string> = {};
		for (const lang of LANGUAGES) languageOptions[lang.code] = `${QUALITY_META[lang.quality].emoji} ${lang.name}`;

		const partsOfSpeech: [string, string][] = [
			["adjective", "Adjectives"],
			["noun", "Nouns"],
			["adverb", "Adverbs"],
			["verb", "Verbs"],
			["conjunction", "Conjunctions"],
		];

		return [
			{
				name: "Enabled",
				desc: "Toggle the highlighting on or off",
				control: { type: "toggle", key: "enabled", defaultValue: DEFAULT_SETTINGS.enabled },
			},
			{
				name: "Language",
				desc: "Language used for part-of-speech detection",
				control: { type: "dropdown", key: "language", defaultValue: DEFAULT_SETTINGS.language, options: languageOptions },
			},
			{
				type: "group",
				heading: "Parts of speech",
				items: partsOfSpeech.flatMap(([pos, label]) => [
					{
						name: label,
						control: { type: "toggle", key: `${pos}Enabled`, defaultValue: DEFAULT_SETTINGS[`${pos}Enabled` as keyof MultilanguagePosHighlightPluginSettings] as boolean },
					},
					{
						name: `${label} color`,
						control: { type: "color", key: `${pos}Color` },
					},
				]),
			},
			{
				type: "group",
				heading: "Misc",
				items: [
					{
						name: "Words to override",
						desc: "Override the classification of words, one per line, in the format word: part-of-speech (e.g. snowy: adjective)",
						control: { type: "textarea", key: "wordsToOverride", placeholder: "snowy: adjective\ncloud: noun" },
					},
					{
						name: "CSS class to apply syntax highlighting to",
						desc: "If specified, the syntax highlighting will only be applied to notes with the \"cssclass\" property in their YAML equal to the specified value",
						control: { type: "text", key: "classToApplyHighlightingTo" },
					},
				],
			},
		];
	}
}
