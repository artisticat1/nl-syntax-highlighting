import { App, Platform, normalizePath, requestUrl } from "obsidian";
import { LANGUAGES, LanguageInfo, NlpLanguage, NlpFn, getNlp, hasNlpInstance, registerNlpInstance } from "nlp";

const CDN_BASE = "https://cdn.jsdelivr.net/npm";

function unwrapNlpFn(mod: unknown): NlpFn {
	const fn = typeof mod === "function" ? mod : (mod as { default?: unknown }).default;
	if (typeof fn !== "function") throw new Error("language pack did not export an nlp function");
	return fn as unknown as NlpFn;
}

/**
 * Loads a self-contained ESM pack through the vault adapter and imports it via a
 * blob URL. We deliberately do NOT use require(): in the Electron renderer it
 * resolves paths against the wrong base (renderer_init), so absolute pack paths
 * reported "Cannot find module" even though the file existed in the vault.
 */
async function loadPackFromDisk(app: App, relPath: string): Promise<NlpFn> {
	try {
		const buf = await app.vault.adapter.readBinary(relPath);
		const code = new TextDecoder().decode(buf);
		const blobUrl = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
		try {
			return unwrapNlpFn(await import(blobUrl));
		} finally {
			URL.revokeObjectURL(blobUrl);
		}
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		throw new Error(`loading pack ${relPath}: ${msg}`);
	}
}

/**
 * Downloads language packs (compromise forks) on first use and caches them in
 * `<pluginDir>/langs/` (vault-relative), so they work offline afterwards.
 * Desktop: download the pinned .mjs build from jsDelivr via requestUrl, write it via the adapter, load it from disk.
 * Mobile:  no reliable fs access -> import the .mjs build directly from the CDN.
 */
export class LanguagePackManager {
	constructor(private app: App, private pluginDir: string) {}

	/** vault-relative langs dir and pack path — the adapter API works vault-relative */
	langsDir(): string {
		return normalizePath(`${this.pluginDir}/langs`);
	}

	packPath(lang: LanguageInfo): string {
		return normalizePath(`${this.langsDir()}/${lang.pkg}@${lang.version}.mjs`);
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
			fn = await loadPackFromDisk(this.app, path);
		} else if (Platform.isMobile) {
			const url = `${CDN_BASE}/${lang.pkg}@${lang.version}/${lang.file.replace(/\.cjs$/, ".mjs")}`;
			fn = unwrapNlpFn(await import(url));
		} else {
			const url = `${CDN_BASE}/${lang.pkg}@${lang.version}/${lang.file.replace(/\.cjs$/, ".mjs")}`;
			const res = await requestUrl({ url });
			const buf = res.arrayBuffer;
			if (!(await this.app.vault.adapter.exists(this.langsDir())))
				await this.app.vault.adapter.mkdir(this.langsDir());
			await this.app.vault.adapter.writeBinary(path, buf);
			fn = await loadPackFromDisk(this.app, path);
		}

		registerNlpInstance(lang.code, fn);
		return fn;
	}

	async remove(lang: LanguageInfo): Promise<void> {
		const path = this.packPath(lang);
		if (await this.app.vault.adapter.exists(path)) await this.app.vault.adapter.remove(path);
	}
}
