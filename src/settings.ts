import { App, PluginSettingTab } from 'obsidian';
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

	getSettingDefinitions() {
		const languageOptions: Record<string, string> = {};
		for (const lang of LANGUAGES) languageOptions[lang.code] = `${QUALITY_META[lang.quality].emoji} ${lang.name}`;

		const partsOfSpeech = [
			{ pos: "adjective", label: "Adjectives", enabled: DEFAULT_SETTINGS.adjectiveEnabled },
			{ pos: "noun", label: "Nouns", enabled: DEFAULT_SETTINGS.nounEnabled },
			{ pos: "adverb", label: "Adverbs", enabled: DEFAULT_SETTINGS.adverbEnabled },
			{ pos: "verb", label: "Verbs", enabled: DEFAULT_SETTINGS.verbEnabled },
			{ pos: "conjunction", label: "Conjunctions", enabled: DEFAULT_SETTINGS.conjunctionEnabled },
		] as const;

		// plain loop instead of flatMap: the reviewer's type environment lacks the
		// ES2019 lib, which made flatMap an error-typed (any) call
		type PosItem =
			| { name: string; control: { type: "toggle"; key: string; defaultValue: boolean } }
			| { name: string; control: { type: "color"; key: string } };
		const posItems: PosItem[] = [];
		for (const { pos, label, enabled } of partsOfSpeech) {
			posItems.push({ name: label, control: { type: "toggle", key: `${pos}Enabled`, defaultValue: enabled } });
			posItems.push({ name: `${label} color`, control: { type: "color", key: `${pos}Color` } });
		}

		return [
			{
				name: "Enabled",
				desc: "Toggle the highlighting on or off",
				control: { type: "toggle" as const, key: "enabled", defaultValue: DEFAULT_SETTINGS.enabled },
			},
			{
				name: "Language",
				desc: "Language used for part-of-speech detection. 🟢 stable, 🟡 beta, 🔴 experimental",
				control: { type: "dropdown" as const, key: "language", defaultValue: DEFAULT_SETTINGS.language, options: languageOptions },
			},
			{
				type: "group" as const,
				heading: "Parts of speech",
				items: posItems,
			},
			{
				type: "group" as const,
				heading: "Misc",
				items: [
					{
						name: "Words to override",
						desc: "Override the classification of words, one per line, in the format word: part-of-speech (e.g. snowy: adjective)",
						control: { type: "textarea" as const, key: "wordsToOverride", placeholder: "snowy: adjective\ncloud: noun" },
					},
					{
						name: "CSS class to apply syntax highlighting to",
						desc: "If specified, the syntax highlighting will only be applied to notes with the \"cssclass\" property in their YAML equal to the specified value",
						control: { type: "text" as const, key: "classToApplyHighlightingTo" },
					},
				],
			},
		];
	}

	override async setControlValue(key: string, value: unknown): Promise<void> {
		Object.assign(this.plugin.settings, { [key]: value });
		await this.plugin.saveSettings();

		if (key === "enabled") this.plugin.updateExtensionEnabled(value as boolean);
		else if (key === "language") this.plugin.reloadEditorExtensions();
		else if (key === "wordsToOverride") {
			this.plugin.loadWordsToOverrideDict();
			this.plugin.reloadEditorExtensions();
		} else this.plugin.reloadStyle();
	}
}
