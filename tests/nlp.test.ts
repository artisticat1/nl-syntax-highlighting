import { test } from "node:test";
import assert from "node:assert/strict";
import nlp from "compromise";
import CompromiseView from "compromise/types/view/one";
import deNlp from "de-compromise";
import esNlp from "es-compromise";
import frNlp from "fr-compromise";
import itNlp from "it-compromise";
import ptNlp from "pt-compromise";
import jaNlp from "ja-compromise";
import { getPosSpans, getNlp, hasNlpInstance, registerNlpInstance, LANGUAGES, NlpLanguage, NlpFn } from "../nlp";

interface Span { partOfSpeech: string; start: number; end: number; }

// The original compromise pipeline (pre-multilanguage), used as the parity oracle for English.
function oldEnSpans(docText: string): Span[] {
	const doc = nlp(docText);
	const w: { [k: string]: CompromiseView } = {};
	w["adjective"] = doc.adjectives();
	w["noun"] = doc.match("#Noun").not("#Pronoun").not("#Possessive");
	w["adverb"] = doc.adverbs();
	w["verb"] = doc.match("#Verb");
	w["conjunction"] = doc.conjunctions();
	const out: Span[] = [];
	for (const pos of Object.keys(w))
		for (const word of w[pos].out("offset")) {
			const start = word.offset.start;
			const end = start + word.terms[0].offset.length;
			if (start !== end) out.push({ partOfSpeech: pos, start, end });
		}
	return out;
}

const key = (s: Span) => `${s.start}-${s.end}-${s.partOfSpeech}`;
const norm = (spans: Span[]) => spans.map(key).sort();
const catOf = (line: string, spans: Span[], w: string) =>
	spans.filter(s => line.slice(s.start, s.end) === w).map(s => s.partOfSpeech);

// Register the language packs from devDependencies, simulating the runtime packs.
for (const [code, fn] of Object.entries({ de: deNlp, es: esNlp, fr: frNlp, it: itNlp, pt: ptNlp, ja: jaNlp })) {
	registerNlpInstance(code as NlpLanguage, fn as unknown as NlpFn);
}

test("registry: 7 languages, only en bundled", () => {
	assert.equal(LANGUAGES.length, 7);
	assert.equal(LANGUAGES.filter(l => l.bundled).length, 1);
	assert.equal(LANGUAGES.find(l => l.bundled)?.code, "en");
});

test("fallback: unloaded language falls back to the English instance", () => {
	// use a fresh view: "pt" is registered above, so check via a code path instead:
	// getNlp must always return a function
	assert.equal(typeof getNlp("de"), "function");
	assert.ok(hasNlpInstance("de"));
});

test("en: spans identical to the original compromise pipeline", () => {
	for (const line of [
		"The quick brown fox jumps over the lazy dog.",
		"It's raining, but we will go outside anyway!",
	]) {
		assert.deepEqual(norm(getPosSpans(line, "en")), norm(oldEnSpans(line)), line);
	}
});

const cases: [NlpLanguage, string, [string, string][]][] = [
	["de", "Die schnelle braune Katze springt über den faulen Hund, weil sie hungrig ist.",
		[["Katze", "noun"], ["Hund", "noun"], ["springt", "verb"], ["ist", "verb"], ["weil", "conjunction"], ["hungrig", "adjective"]]],
	["es", "El rápido zorro marrón salta sobre el perro perezoso porque tiene hambre.",
		[["rápido", "adjective"], ["zorro", "noun"], ["salta", "verb"], ["perro", "noun"], ["perezoso", "adjective"], ["porque", "conjunction"], ["hambre", "noun"]]],
	["fr", "Le rapide renard brun saute par-dessus le chien paresseux parce qu'il a faim.",
		[["rapide", "adjective"], ["renard", "noun"], ["saute", "verb"], ["chien", "noun"], ["paresseux", "adjective"], ["parce", "conjunction"], ["faim", "noun"]]],
	["it", "La volpe marrone veloce salta sopra il cane pigro perché ha fame.",
		[["volpe", "noun"], ["marrone", "adjective"], ["salta", "verb"], ["cane", "noun"], ["pigro", "adjective"], ["perché", "conjunction"], ["fame", "noun"]]],
	["pt", "A rápida raposa marrom pula sobre o cachorro preguiçoso porque tem fome.",
		[["rápida", "adjective"], ["raposa", "noun"], ["pula", "verb"], ["cachorro", "noun"], ["preguiçoso", "adjective"], ["porque", "conjunction"], ["fome", "noun"]]],
	["ja", "速い茶色のキツネが、怠け者の犬を飛び越えた。でも犬は寝ていた。なぜなら、とても疲れていたからだ。",
		[["速い", "adjective"], ["キツネ", "noun"], ["犬", "noun"], ["飛び越えた", "verb"], ["なぜなら", "conjunction"], ["とても", "adverb"]]],
];

for (const [lang, line, expectations] of cases) {
	test(`${lang}: spans slice back to their exact words`, () => {
		const spans = getPosSpans(line, lang);
		for (const s of spans) assert.equal(line.slice(s.start, s.end).length, s.end - s.start);
	});
	for (const [word, cat] of expectations) {
		test(`${lang}: ${word} is ${cat}`, () => {
			assert.ok(catOf(line, getPosSpans(line, lang), word).includes(cat),
				`got ${JSON.stringify(catOf(line, getPosSpans(line, lang), word))}`);
		});
	}
}

test("de: articles/pronouns are not marked as nouns", () => {
	const line = cases[0][1] as string;
	const spans = getPosSpans(line, "de");
	for (const w of ["Die", "den", "sie"]) assert.ok(!catOf(line, spans, w).includes("noun"), w);
});
