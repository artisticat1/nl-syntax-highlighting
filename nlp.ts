import enNlp from "compromise";

export type NlpLanguage = "en" | "de" | "es" | "fr" | "it" | "pt" | "ja";

export type LanguageQuality = "stable" | "beta" | "experimental";

export interface LanguageInfo {
	code: NlpLanguage;
	/** short native name, used in the settings dropdown */
	name: string;
	/** longer label with library name, used in notices/README */
	label: string;
	quality: LanguageQuality;
	/** true = shipped inside main.js; false = downloaded on first use (see languagePacks.ts) */
	bundled: boolean;
	/** npm package used for the runtime download, pinned to `version` */
	pkg: string;
	version: string;
	/** file inside the npm package; the .mjs build is used at runtime (see languagePacks.ts) */
	file: string;
	/** approximate download size in KB, shown in the settings UI */
	sizeKB: number;
}

export const QUALITY_META: Record<LanguageQuality, { emoji: string; label: string }> = {
	stable: { emoji: "🟢", label: "stable" },
	beta: { emoji: "🟡", label: "beta" },
	experimental: { emoji: "🔴", label: "experimental" },
};

// Quality reflects how mature the underlying NLP library is:
// - en: compromise 14.x, actively maintained, battle-tested
// - de/es/fr/it/ja: rule-based forks of compromise (0.x); work well but occasionally
//   mis-tag (the "Words to override" setting exists for those cases)
// - pt: 0.1.0, earliest-stage fork
// NOTE: keep `version` in sync with devDependencies in package.json (used by the test suite)
export const LANGUAGES: LanguageInfo[] = [
	{ code: "en", name: "English", label: "English (compromise)", quality: "stable", bundled: true, pkg: "compromise", version: "14.8.1", file: "builds/compromise.cjs", sizeKB: 0 },
	{ code: "de", name: "Deutsch", label: "Deutsch (de-compromise)", quality: "beta", bundled: false, pkg: "de-compromise", version: "0.1.2", file: "builds/de-compromise.cjs", sizeKB: 526 },
	{ code: "es", name: "Español", label: "Español (es-compromise)", quality: "beta", bundled: false, pkg: "es-compromise", version: "0.4.0", file: "builds/es-compromise.cjs", sizeKB: 626 },
	{ code: "fr", name: "Français", label: "Français (fr-compromise)", quality: "beta", bundled: false, pkg: "fr-compromise", version: "0.4.0", file: "builds/fr-compromise.cjs", sizeKB: 597 },
	{ code: "it", name: "Italiano", label: "Italiano (it-compromise)", quality: "beta", bundled: false, pkg: "it-compromise", version: "0.4.0", file: "builds/it-compromise.cjs", sizeKB: 746 },
	{ code: "pt", name: "Português", label: "Português (pt-compromise)", quality: "experimental", bundled: false, pkg: "pt-compromise", version: "0.1.0", file: "builds/pt-compromise.cjs", sizeKB: 638 },
	{ code: "ja", name: "日本語", label: "日本語 (ja-compromise)", quality: "beta", bundled: false, pkg: "ja-compromise", version: "0.3.0", file: "builds/ja-compromise.cjs", sizeKB: 569 },
];

export function getLanguageInfo(code: NlpLanguage): LanguageInfo | undefined {
	return LANGUAGES.find(l => l.code === code);
}

export interface PosSpan {
	partOfSpeech: string;
	start: number;
	end: number;
}

interface TermJson {
	pre: string;
	text: string;
	post: string;
	tags: string[];
}

interface DocLike {
	json(): { terms: TermJson[] }[];
}

export type NlpFn = (text: string) => DocLike;

// Only English is bundled; other languages are registered here at runtime
// by LanguagePackManager once their pack is downloaded/loaded.
const nlpInstances: Partial<Record<NlpLanguage, NlpFn>> = {
	en: enNlp as unknown as NlpFn,
};

export function registerNlpInstance(code: NlpLanguage, fn: NlpFn): void {
	nlpInstances[code] = fn;
}

export function hasNlpInstance(code: NlpLanguage): boolean {
	return !!nlpInstances[code];
}

export function getNlp(language: NlpLanguage): NlpFn {
	// fall back to English if the selected language pack is not loaded (yet)
	const fallback: NlpFn = enNlp as unknown as NlpFn;
	return nlpInstances[language] ?? nlpInstances.en ?? fallback;
}

function categoryForTags(tags: string[]): string | null {
	const has = (tag: string) => tags.indexOf(tag) !== -1;
	if (has("Adjective") || has("IAdjective")) return "adjective"; // IAdjective: Japanese i-adjectives
	if (has("Noun") && !has("Pronoun") && !has("Possessive") && !has("Determiner")) return "noun";
	if (has("Adverb")) return "adverb";
	if (has("Verb")) return "verb";
	if (has("Conjunction")) return "conjunction";
	return null;
}

export function getPosSpans(text: string, language: NlpLanguage): PosSpan[] {
	const doc = getNlp(language)(text);
	const spans: PosSpan[] = [];
	let offset = 0;
	for (const sentence of doc.json()) {
		for (const term of sentence.terms) {
			const start = offset + term.pre.length;
			const end = start + term.text.length;
			offset = end + term.post.length;
			const category = categoryForTags(term.tags);
			if (category !== null && end > start) {
				spans.push({ partOfSpeech: category, start, end });
			}
		}
	}
	return spans;
}
