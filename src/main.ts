import { Plugin } from 'obsidian';
import { MultilanguagePosHighlightViewPlugin, setHighlightPlugin, bumpHighlightVersion } from './syntaxHighlight';
import { MultilanguagePosHighlightPluginSettings, DEFAULT_SETTINGS, MultilanguagePosHighlightSettingTab } from './settings';
import { Extension } from '@codemirror/state';


const POS_STYLE_VARS = [
	"--pos-adjective-color",
	"--pos-noun-color",
	"--pos-adverb-color",
	"--pos-verb-color",
	"--pos-conjunction-color",
] as const;

export default class MultilanguagePosHighlightPlugin extends Plugin {
	settings: MultilanguagePosHighlightPluginSettings;
	extensions: Extension[];
	wordsToOverrideDict: {[word: string]: string};

	onload() {
		void this.initialize();
	}

	private async initialize() {
		setHighlightPlugin(this);
		await this.loadSettings();
		this.addSettingTab(new MultilanguagePosHighlightSettingTab(this.app, this));

		this.loadWordsToOverrideDict();

		this.extensions = this.settings.enabled ? [MultilanguagePosHighlightViewPlugin.extension] : [];
		this.registerEditorExtension(this.extensions);
		
		this.reloadStyle();

		this.addCommands();
	}

	onunload() {
		setHighlightPlugin(null);
		for (const varName of POS_STYLE_VARS) document.body.style.removeProperty(varName);
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData() as Partial<MultilanguagePosHighlightPluginSettings>);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	addCommands() {
		this.addCommand({
			id: "toggle-enabled",
			name: "Toggle on/off",
			callback: async () => {
				this.settings.enabled = !this.settings.enabled;
				await this.saveSettings();
				this.updateExtensionEnabled(this.settings.enabled);
			}
		})
	}

	updateExtensionEnabled(enabled: boolean) {
		if (enabled) {
			this.extensions.push(MultilanguagePosHighlightViewPlugin.extension);
		} else {
			this.extensions.pop();
		}

		this.app.workspace.updateOptions(); 
	}

	reloadStyle() {
		const style = document.body.style;
		const enabled = [this.settings.adjectiveEnabled, this.settings.nounEnabled, this.settings.adverbEnabled, this.settings.verbEnabled, this.settings.conjunctionEnabled];
		const colors = [this.settings.adjectiveColor, this.settings.nounColor, this.settings.adverbColor, this.settings.verbColor, this.settings.conjunctionColor];

		for (let i = 0; i < POS_STYLE_VARS.length; i++) {
			if (enabled[i]) style.setProperty(POS_STYLE_VARS[i], colors[i]);
			else style.removeProperty(POS_STYLE_VARS[i]);
		}
	}

	loadWordsToOverrideDict() {
		const dict: {[word: string]: string} = {};

		const lines = this.settings.wordsToOverride.split("\n");
		lines.forEach(val => {
			const line = val.replaceAll(" ", "").split(":");

			if (line[1])
				dict[line[0]] = line[1];
		});

		this.wordsToOverrideDict = dict;
	}

	reloadEditorExtensions() {
		bumpHighlightVersion();
		if (this.settings.enabled) {
			this.extensions.pop();
			this.app.workspace.updateOptions();
			this.extensions.push(MultilanguagePosHighlightViewPlugin.extension);
		}
		this.app.workspace.updateOptions();
	}
}
