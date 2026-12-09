import enNlp from "compromise";

export type NlpLanguage = "en" | "de" | "es" | "fr" | "it" | "pt" | "ja";

export type LanguageQuality = "stable" | "beta" | "experimental";

export interface LanguageInfo {
	code: NlpLanguage;
	/** short native name, used in the settings dropdown */
	name: string;
	/** longer label with library name, used in README */
	label: string;
	quality: LanguageQuality;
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
export const LANGUAGES: LanguageInfo[] = [
	{ code: "en", name: "English", label: "English (compromise)", quality: "stable" },
	{ code: "de", name: "Deutsch", label: "Deutsch (de-compromise)", quality: "beta" },
	{ code: "es", name: "Español", label: "Español (es-compromise)", quality: "beta" },
	{ code: "fr", name: "Français", label: "Français (fr-compromise)", quality: "beta" },
	{ code: "it", name: "Italiano", label: "Italiano (it-compromise)", quality: "beta" },
	{ code: "pt", name: "Português", label: "Português (pt-compromise)", quality: "experimental" },
	{ code: "ja", name: "日本語", label: "日本語 (ja-compromise)", quality: "beta" },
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

function lazyNlp(mod: unknown): NlpFn {
	const fn = typeof mod === "function" ? mod : (mod as { default?: unknown }).default;
	if (typeof fn !== "function") throw new Error("language module did not export an nlp function");
	return fn as NlpFn;
}

// All languages are bundled into main.js, but each fork is only executed on
// first use (literal require() is statically bundled by esbuild and deferred),
// so startup only pays for the selected language. No runtime downloads.
const nlpLoaders: Record<NlpLanguage, () => NlpFn> = {
	en: () => enNlp,
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	de: () => lazyNlp(require("de-compromise")),
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	es: () => lazyNlp(require("es-compromise")),
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	fr: () => lazyNlp(require("fr-compromise")),
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	it: () => lazyNlp(require("it-compromise")),
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	pt: () => lazyNlp(require("pt-compromise")),
	// eslint-disable-next-line @typescript-eslint/no-var-requires
	ja: () => lazyNlp(require("ja-compromise")),
};

const nlpInstances: Partial<Record<NlpLanguage, NlpFn>> = {};

export function registerNlpInstance(code: NlpLanguage, fn: NlpFn): void {
	nlpInstances[code] = fn;
}

export function hasNlpInstance(code: NlpLanguage): boolean {
	return !!nlpInstances[code];
}

export function getNlp(language: NlpLanguage): NlpFn {
	if (!nlpInstances[language]) nlpInstances[language] = nlpLoaders[language]();
	// fall back to English for unknown codes
	return nlpInstances[language] ?? getNlp("en");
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
