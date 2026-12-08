import enNlp from "compromise";
import deNlp from "de-compromise";
import jaNlp from "ja-compromise";

export type NlpLanguage = "en" | "de" | "ja";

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
// - de/ja: 0.x rule-based forks of compromise; work well but occasionally mis-tag
//   (the "Words to override" setting exists for those cases)
export const LANGUAGES: LanguageInfo[] = [
	{ code: "en", label: "English (compromise)", quality: "stable" },
	{ code: "de", label: "Deutsch (de-compromise)", quality: "beta" },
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
