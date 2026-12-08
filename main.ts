import { Notice, Plugin, normalizePath } from 'obsidian';
import { NLSyntaxHighlightViewPlugin } from 'syntaxHighlight';
import { NLSyntaxHighlightPluginSettings, DEFAULT_SETTINGS, NLSyntaxHighlightSettingTab } from 'settings';
import { Extension } from '@codemirror/state';
import { NlpLanguage, getLanguageInfo, hasNlpInstance } from 'nlp';
import { LanguagePackManager } from 'languagePacks';


export default class NLSyntaxHighlightPlugin extends Plugin {
	settings: NLSyntaxHighlightPluginSettings;
	extensions: Extension[];
	wordsToOverrideDict: {[word: string]: string};
	styleEl: Element;
	packManager: LanguagePackManager;
	cachedLanguages: Set<NlpLanguage> = new Set();


	async onload() {
		await this.loadSettings();
		this.addSettingTab(new NLSyntaxHighlightSettingTab(this.app, this));

		// language packs (all languages except bundled English) are cached in the plugin dir
		// manifest.dir is relative to the vault root; the adapter API wants vault-relative
		// paths, but require() needs an absolute path -> compute both.
		const pluginDirRel = this.manifest.dir ?? `${this.app.vault.configDir}/plugins/${this.manifest.id}`;
		const adapterAny = this.app.vault.adapter as unknown as { getBasePath?: () => string; basePath?: string };
		const basePath: string = typeof adapterAny.getBasePath === "function" ? adapterAny.getBasePath() : (adapterAny.basePath ?? "");
		const pluginDirAbs = basePath ? normalizePath(`${basePath}/${pluginDirRel}`) : pluginDirRel;
		this.packManager = new LanguagePackManager(this.app, pluginDirRel, pluginDirAbs);
		this.cachedLanguages = await this.packManager.scanCached();

		// preload the selected language pack in the background if it is not bundled
		const selected = getLanguageInfo(this.settings.language);
		if (selected && !selected.bundled) void this.ensureLanguage(selected.code);

		this.loadWordsToOverrideDict();

		this.extensions = this.settings.enabled ? [NLSyntaxHighlightViewPlugin.extension] : [];
		this.registerEditorExtension(this.extensions);
		
		this.styleEl = document.head.createEl("style");
		this.reloadStyle();

		this.addCommands();
	}

	onunload() {
		this.styleEl.remove();
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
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
			this.extensions.push(NLSyntaxHighlightViewPlugin.extension);
		} else {
			this.extensions.pop();
		}

		this.app.workspace.updateOptions(); 
	}

	convertSettingsToStyle(settings: NLSyntaxHighlightPluginSettings) {
		let style = "";

		const partsOfSpeech = ["adjective", "noun", "adverb", "verb", "conjunction"];
		const enabled = [settings.adjectiveEnabled, settings.nounEnabled, settings.adverbEnabled, settings.verbEnabled, settings.conjunctionEnabled];
		const colors = [settings.adjectiveColor, settings.nounColor, settings.adverbColor, settings.verbColor, settings.conjunctionColor];

		for (let i = 0; i < partsOfSpeech.length; i++) {
			if (enabled[i]) {
				if (settings.classToApplyHighlightingTo.length > 0) {
					style = style.concat(`.${settings.classToApplyHighlightingTo} .${partsOfSpeech[i]} { color: ${colors[i]} }\n`);
				}
				else {
					style = style.concat(`.${partsOfSpeech[i]} { color: ${colors[i]} }\n`);
				}
			}
		}

		return style;
	}

	reloadStyle() {
		this.styleEl.textContent = this.convertSettingsToStyle(this.settings);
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

	/** Make sure the language pack for `code` is loaded (downloading it on first use). Returns false on failure (English fallback stays active). */
	async ensureLanguage(code: NlpLanguage): Promise<boolean> {
		const lang = getLanguageInfo(code);
		if (!lang) return false;
		if (lang.bundled) return true;
		if (hasNlpInstance(code)) { this.cachedLanguages.add(code); return true; }

		if (this.cachedLanguages.has(code)) {
			// pack is on disk from a previous download — load it without a notice
			try { await this.packManager.ensureLoaded(lang); return true; }
			catch { /* fall through and re-download */ }
		}

		const notice = new Notice(`Downloading ${lang.label} (${lang.pkg}@${lang.version}, ~${lang.sizeKB} KB)…`, 0);
		try {
			await this.packManager.ensureLoaded(lang);
			this.cachedLanguages.add(code);
			notice.hide();
			new Notice(`${lang.label} ready.`);
			return true;
		} catch (e) {
			notice.hide();
			const msg = e instanceof Error ? e.message : String(e);
			new Notice(`Could not download ${lang.label} (${msg}). Falling back to English.`, 8000);
			return false;
		}
	}

	async removeLanguagePack(code: NlpLanguage): Promise<void> {
		const lang = getLanguageInfo(code);
		if (!lang || lang.bundled) return;
		await this.packManager.remove(lang);
		this.cachedLanguages.delete(code);
	}

	reloadEditorExtensions() {
		if (this.settings.enabled) {
			this.extensions.pop();
			this.app.workspace.updateOptions();
			this.extensions.push(NLSyntaxHighlightViewPlugin.extension);
		}
		this.app.workspace.updateOptions();
	}
}
