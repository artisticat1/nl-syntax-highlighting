import enNlp from "compromise";
import deNlp from "de-compromise";
import esNlp from "es-compromise";
import frNlp from "fr-compromise";
import itNlp from "it-compromise";
import ptNlp from "pt-compromise";
import jaNlp from "ja-compromise";

export type NlpLanguage = "en" | "de" | "es" | "fr" | "it" | "pt" | "ja";

export type LanguageQuality = "stable" | "beta" | "experimental";

export interface LanguageInfo {
	code: NlpLanguage;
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
	{ code: "en", label: "English (compromise)", quality: "stable" },
	{ code: "de", label: "Deutsch (de-compromise)", quality: "beta" },
	{ code: "es", label: "Español (es-compromise)", quality: "beta" },
	{ code: "fr", label: "Français (fr-compromise)", quality: "beta" },
	{ code: "it", label: "Italiano (it-compromise)", quality: "beta" },
	{ code: "pt", label: "Português (pt-compromise)", quality: "experimental" },
	{ code: "ja", label: "日本語 (ja-compromise)", quality: "beta" },
];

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

type NlpFn = (text: string) => DocLike;

const nlpRegistry: Record<NlpLanguage, unknown> = {
	en: enNlp,
	de: deNlp,
	es: esNlp,
	fr: frNlp,
	it: itNlp,
	pt: ptNlp,
	ja: jaNlp,
};

const nlpInstances: Partial<Record<NlpLanguage, NlpFn>> = {};

export function getNlp(language: NlpLanguage): NlpFn {
	let nlp = nlpInstances[language];
	if (!nlp) {
		nlp = (nlpRegistry[language] ?? enNlp) as unknown as NlpFn;
		nlpInstances[language] = nlp;
	}
	return nlp;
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
