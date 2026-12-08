import { App, PluginSettingTab, Setting, debounce } from 'obsidian';
import NLSyntaxHighlightPlugin from 'main';
import { NlpLanguage, LANGUAGES, QUALITY_META, LanguageInfo } from "nlp";


export interface NLSyntaxHighlightPluginSettings {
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

export const DEFAULT_SETTINGS: NLSyntaxHighlightPluginSettings = {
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


export class NLSyntaxHighlightSettingTab extends PluginSettingTab {
	plugin: NLSyntaxHighlightPlugin;

	constructor(app: App, plugin: NLSyntaxHighlightPlugin) {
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


		const langStatus = (lang: LanguageInfo): string =>
			lang.bundled ? "bundled" : (this.plugin.cachedLanguages.has(lang.code) ? "downloaded" : `⬇ ~${lang.sizeKB} KB`);

		new Setting(containerEl)
		.setName("Language")
		.setDesc("Language of the text, used for part-of-speech detection. Indicator shows how mature the language support is: 🟢 stable · 🟡 beta (rule-based, occasional mis-tags — see Words to override below) · 🔴 experimental. Only English is bundled; other languages are downloaded on first use (see Language packs below).")
		.addDropdown(dropdown => {
			for (const lang of LANGUAGES) {
				dropdown.addOption(lang.code, `${QUALITY_META[lang.quality].emoji} ${lang.label} · ${langStatus(lang)}`);
			}
			dropdown
				.setValue(this.plugin.settings.language)
				.onChange(async (value) => {
					const code = (LANGUAGES.some(l => l.code === value) ? value : "en") as NlpLanguage;
					this.plugin.settings.language = code;
					await this.plugin.saveSettings();
					await this.plugin.ensureLanguage(code); // downloads the pack on first use
					this.plugin.reloadEditorExtensions();
					this.display();
				});
		});

		new Setting(containerEl).setName("Language packs").setHeading();

		for (const lang of LANGUAGES.filter(l => !l.bundled)) {
			const cached = this.plugin.cachedLanguages.has(lang.code);
			const row = new Setting(containerEl)
				.setName(`${QUALITY_META[lang.quality].emoji} ${lang.label}`)
				.setDesc(`${lang.pkg}@${lang.version} · ~${lang.sizeKB} KB · ${cached ? "downloaded — works offline" : "not downloaded — fetched from jsDelivr on first use"}`);
			if (cached) {
				row.addButton(btn => btn
					.setButtonText("Remove")
					.onClick(async () => {
						await this.plugin.removeLanguagePack(lang.code);
						this.display();
					}));
			} else {
				row.addButton(btn => btn
					.setButtonText("Download")
					.setCta()
					.onClick(async () => {
						await this.plugin.ensureLanguage(lang.code);
						this.display();
					}));
			}
		}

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
}
