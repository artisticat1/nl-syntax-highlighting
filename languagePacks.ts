import { App, Platform, normalizePath } from "obsidian";
import { LANGUAGES, LanguageInfo, NlpLanguage, NlpFn, getNlp, hasNlpInstance, registerNlpInstance } from "nlp";

const CDN_BASE = "https://cdn.jsdelivr.net/npm";

// hide the dynamic import from esbuild so it stays a runtime URL import
const importUrl = (url: string): Promise<unknown> =>
	(new Function("u", "return import(u)") as (u: string) => Promise<unknown>)(url);

function requirePack(path: string): NlpFn {
	const req = (globalThis as { require?: (p: string) => unknown }).require;
	if (typeof req !== "function") throw new Error("require() is not available on this platform");
	const mod = req(path);
	const fn = typeof mod === "function" ? mod : (mod as { default?: unknown }).default;
	if (typeof fn !== "function") throw new Error("language pack did not export an nlp function");
	return fn as unknown as NlpFn;
}

/**
 * Downloads language packs (compromise forks) on first use and caches them in
 * `<pluginDir>/langs/`, so they work offline afterwards.
 * Desktop: fetch the pinned .cjs build from jsDelivr, write it to disk, require() it.
 * Mobile:  no require() available -> import the .mjs build directly from the CDN.
 */
export class LanguagePackManager {
	constructor(private app: App, private pluginDir: string, private pluginDirAbs: string = pluginDir) {}

	/** vault-relative langs dir — for adapter.exists/mkdir/writeBinary/remove */
	langsDir(): string {
		return normalizePath(`${this.pluginDir}/langs`);
	}

	/** vault-relative pack path — for adapter operations */
	packPath(lang: LanguageInfo): string {
		return normalizePath(`${this.langsDir()}/${lang.pkg}@${lang.version}.cjs`);
	}

	/** absolute pack path — require() resolves relative paths against the wrong base, so it needs this */
	absPackPath(lang: LanguageInfo): string {
		return normalizePath(`${this.pluginDirAbs}/langs/${lang.pkg}@${lang.version}.cjs`);
	}

	async isCached(lang: LanguageInfo): Promise<boolean> {
		return await this.app.vault.adapter.exists(this.packPath(lang));
	}

	async scanCached(): Promise<Set<NlpLanguage>> {
		const cached = new Set<NlpLanguage>();
		for (const lang of LANGUAGES) {
			if (!lang.bundled && await this.isCached(lang)) cached.add(lang.code);
		}
		return cached;
	}

	async ensureLoaded(lang: LanguageInfo): Promise<NlpFn> {
		if (hasNlpInstance(lang.code)) return getNlp(lang.code);
		if (lang.bundled) return getNlp(lang.code);

		const path = this.packPath(lang);
		let fn: NlpFn;

		if (await this.app.vault.adapter.exists(path)) {
			fn = requirePack(this.absPackPath(lang));
		} else if (Platform.isMobile) {
			const url = `${CDN_BASE}/${lang.pkg}@${lang.version}/${lang.file.replace(/\.cjs$/, ".mjs")}`;
			const mod: unknown = await importUrl(url);
			const fnRaw = typeof mod === "function" ? mod : (mod as { default?: unknown }).default;
			if (typeof fnRaw !== "function") throw new Error("language pack did not export an nlp function");
			fn = fnRaw as unknown as NlpFn;
		} else {
			const url = `${CDN_BASE}/${lang.pkg}@${lang.version}/${lang.file}`;
			const res = await fetch(url);
			if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
			const buf = await res.arrayBuffer();
			if (!(await this.app.vault.adapter.exists(this.langsDir())))
				await this.app.vault.adapter.mkdir(this.langsDir());
			await this.app.vault.adapter.writeBinary(path, buf);
			fn = requirePack(this.absPackPath(lang));
		}

		registerNlpInstance(lang.code, fn);
		return fn;
	}

	async remove(lang: LanguageInfo): Promise<void> {
		const path = this.packPath(lang);
		if (await this.app.vault.adapter.exists(path)) await this.app.vault.adapter.remove(path);
	}
}
