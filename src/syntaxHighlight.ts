import { EditorView, ViewUpdate, Decoration, DecorationSet, ViewPlugin } from "@codemirror/view";
import { getPosSpans, NlpLanguage } from "./nlp";
import MultilanguagePosHighlightPlugin from "./main";

// set by the plugin on load; avoids relying on internal app.plugins lookups
let pluginInstance: MultilanguagePosHighlightPlugin | null = null;

export function setHighlightPlugin(plugin: MultilanguagePosHighlightPlugin | null): void {
	pluginInstance = plugin;
}

// settings that affect the generated decorations; compared on every update
// so e.g. a language change in the dropdown triggers a full regeneration
function decorationsKey(): string {
	const p = pluginInstance;
	if (!p || !p.settings) return "";
	return `${p.settings.language}|${p.settings.wordsToOverride}`;
}


export interface DecorationSpec {
    partOfSpeech: string,
    // Start and end are measured from the start of the *line* the decoration is on
    start: number,
    end: number
}


function getAllDecosByLine(view: EditorView) {

    const widgets:{[lineNumber: number]: DecorationSpec[]} = {};

    for (const visibleRange of view.visibleRanges) {
        const startLine = view.state.doc.lineAt(visibleRange.from).number;
        const endLine = view.state.doc.lineAt(visibleRange.to).number;

        for (let i = startLine; i <= endLine; i++) {
            widgets[i] = getDecosOnLine(view, i);
        }
    }

    return widgets;
}


function getDecosOnLine(view: EditorView, lineNumber: number) {
	const widgets: DecorationSpec[] = [];

    const line = view.state.doc.line(lineNumber);
    const docText = view.state.sliceDoc(line.from, line.to);

    const plugin = pluginInstance;
    if (!plugin || !plugin.settings) return widgets;

    // when a CSS class scope is configured, only highlight inside notes carrying that class
    const scope = plugin.settings.classToApplyHighlightingTo.trim();
    if (scope && !view.dom.closest(`.${CSS.escape(scope)}`)) return widgets;

    const language: NlpLanguage = plugin.settings.language;

    for (const span of getPosSpans(docText, language)) {
        if (span.start === span.end) continue;

        const word = docText.slice(span.start, span.end);
        const partOfSpeech = (word in plugin.wordsToOverrideDict) ? plugin.wordsToOverrideDict[word] : span.partOfSpeech;

        widgets.push({partOfSpeech: partOfSpeech, start: span.start, end: span.end})
    }

	return widgets;
}


function decosByLineToDecorationSet(view: EditorView, decorationsByLine: {[lineNumber: number]: DecorationSpec[]}) {

    const allWidgets = [];

    // Add lineStart to each of the decorations' positions
    // And return the resulting widgets

    for (const lineNumberStr of Object.keys(decorationsByLine)) {
        const lineNumber = parseInt(lineNumberStr);
        const widgets = decorationsByLine[lineNumber];
        const lineStart = view.state.doc.line(lineNumber).from;


        const offsetWidgets = widgets.map((decoSpec => {
            return Decoration.mark({
                    inclusive: true,
                    attributes: {},
                    class: decoSpec.partOfSpeech
            }).range(decoSpec.start + lineStart, decoSpec.end + lineStart);
        }));

        allWidgets.push(...offsetWidgets);
    }

    return Decoration.set(allWidgets, true);
}


export const MultilanguagePosHighlightViewPlugin = ViewPlugin.fromClass(class {
    decorations: DecorationSet;
    decorationsByLine: {[lineNumber: number]: DecorationSpec[]};
    private lastDecorationsKey: string;

    constructor(view: EditorView) {
        this.lastDecorationsKey = decorationsKey();
        this.decorationsByLine = getAllDecosByLine(view);
        this.decorations = decosByLineToDecorationSet(view, this.decorationsByLine);
    }

    update(update: ViewUpdate) {
        // regenerate everything when the relevant settings changed (e.g. language dropdown)
        let shouldRegenerateAllDecorations = decorationsKey() !== this.lastDecorationsKey;
        this.lastDecorationsKey = decorationsKey();

        if (update.docChanged) {
            // Performance:
            // When the user is typing, only re-generate decorations for the current line

            if (update.startState.doc.lines === update.state.doc.lines) {
                // Check whether the user is typing
                let changeCount = 0;
                let lineChangedNumber = 0;
                let singleCharacterInserted = true;

                update.changes.iterChangedRanges((fromA, toA, fromB, toB) => {
                    changeCount += 1;
                    if (changeCount > 1) singleCharacterInserted = false;

                    if (!((fromA === toA) && (toB === fromB + 1))) singleCharacterInserted = false;

                    lineChangedNumber = update.view.state.doc.lineAt(toB).number;
                })

                if (singleCharacterInserted) {
                    // Update decorations on the line the user is currently on
                    this.decorationsByLine[lineChangedNumber] = getDecosOnLine(update.view, lineChangedNumber);
                }
                else {
                    // A bigger change was made to the document -- re-generate all decorations
                    shouldRegenerateAllDecorations = true;
                }
            }
            else {
                // Lines were added or removed -- re-generate all decorations
                shouldRegenerateAllDecorations = true;
            }
		}
        else if (update.viewportChanged) {
            shouldRegenerateAllDecorations = true;
        }


        if (shouldRegenerateAllDecorations)
            this.decorationsByLine = getAllDecosByLine(update.view);


        this.decorations = decosByLineToDecorationSet(update.view, this.decorationsByLine);
    }

}, { decorations: v => v.decorations, });
