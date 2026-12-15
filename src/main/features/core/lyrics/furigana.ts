// doc: https://kuroshiro.org

export type LyricTextToken = {
    endChar: number;
    startChar: number;
    text: string;
};

export type RomajiToken = LyricTextToken & {
    romaji: string;
};

// Matches kuroshiro's Util.hasKana / Util.hasJapanese ranges without eagerly loading kuroshiro
const KANA_RE = /[\u3040-\u30ff]/;
const JAPANESE_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fcf\uf900-\ufaff]/;

const hasKana = (text: string): boolean => KANA_RE.test(text);
const hasJapanese = (text: string): boolean => JAPANESE_RE.test(text);

let kuroshiroInstance: any = null;
let initPromise: null | Promise<any> = null;

const getDictionaryPath = (): string | undefined => {
    if (typeof document === 'undefined') {
        return undefined;
    }

    return new URL('./assets/kuromoji/', document.baseURI).href;
};

const getKuroshiroUtil = async () => {
    const utilModule: any = await import('kuroshiro/lib/util.js');
    return utilModule.patchTokens ? utilModule : utilModule.default || utilModule;
};

const getKuroshiro = async () => {
    if (kuroshiroInstance) return kuroshiroInstance;
    if (initPromise) return initPromise;

    initPromise = (async () => {
        const [kuroshiroModule, analyzerModule] = await Promise.all([
            import('kuroshiro'),
            import('kuroshiro-analyzer-kuromoji'),
        ]);
        const KuroshiroClass =
            (kuroshiroModule.default as any)?.default || kuroshiroModule.default || kuroshiroModule;
        const KuromojiAnalyzer =
            (analyzerModule.default as any)?.default || analyzerModule.default || analyzerModule;
        const dictionaryPath = getDictionaryPath();
        const analyzer = dictionaryPath
            ? new KuromojiAnalyzer({ dictPath: dictionaryPath })
            : new KuromojiAnalyzer();

        const instance = new KuroshiroClass();
        await instance.init(analyzer);
        kuroshiroInstance = instance;
        return instance;
    })();

    try {
        return await initPromise;
    } finally {
        initPromise = null;
    }
};

export const convertFurigana = async (text: string): Promise<string> => {
    if (typeof text !== 'string' || !text) {
        return text;
    }

    // check if the text contains any Japanese kana (to distinguish Japanese from Chinese text, which shares Kanji)
    // If no Japanese kana is detected, skip processing
    if (!hasKana(text)) return text;

    try {
        const kuroshiro = await getKuroshiro();
        return await kuroshiro.convert(text, { mode: 'furigana', to: 'hiragana' });
    } catch (e) {
        console.error('Furigana conversion error: ', e);
        return text;
    }
};

export const convertFuriganaFragment = async (text: string): Promise<string> => {
    if (typeof text !== 'string' || !text) {
        return text;
    }

    if (!hasJapanese(text)) {
        return text;
    }

    try {
        const kuroshiro = await getKuroshiro();
        return await kuroshiro.convert(text, { mode: 'furigana', to: 'hiragana' });
    } catch (e) {
        console.error('Furigana fragment conversion error: ', e);
        return text;
    }
};

export const convertRomaji = async (text: string): Promise<string> => {
    if (typeof text !== 'string' || !text) {
        return text;
    }

    if (!hasKana(text)) return '';

    try {
        const kuroshiro = await getKuroshiro();
        return await kuroshiro.convert(text, { mode: 'spaced', to: 'romaji' });
    } catch (e) {
        console.error('Romaji conversion error: ', e);
        return '';
    }
};

export const parseLyricsTextTokens = async (text: string): Promise<LyricTextToken[]> => {
    if (typeof text !== 'string' || !text || !hasJapanese(text)) {
        return [];
    }

    try {
        const [kuroshiro, { patchTokens }] = await Promise.all([
            getKuroshiro(),
            getKuroshiroUtil(),
        ]);
        const rawTokens = await kuroshiro._analyzer.parse(text);
        const tokens = patchTokens(rawTokens);

        let cursor = 0;

        return tokens.map((token: { surface_form: string }) => {
            const surface = token.surface_form;
            const startChar = cursor;
            cursor += surface.length;

            return {
                endChar: cursor,
                startChar,
                text: surface,
            };
        });
    } catch (e) {
        console.error('Lyrics token parse error: ', e);
        return [];
    }
};

export const convertRomajiTokens = async (text: string): Promise<RomajiToken[]> => {
    if (typeof text !== 'string' || !text) {
        return [];
    }

    if (!hasKana(text)) {
        return [];
    }

    try {
        const [kuroshiro, { kanaToRomaji, patchTokens }] = await Promise.all([
            getKuroshiro(),
            getKuroshiroUtil(),
        ]);
        const rawTokens = await kuroshiro._analyzer.parse(text);
        const tokens = patchTokens(rawTokens);

        let cursor = 0;

        return tokens.map(
            (token: { pronunciation?: string; reading: string; surface_form: string }) => {
                const surface = token.surface_form;
                const startChar = cursor;
                cursor += surface.length;

                const romaji = hasJapanese(surface)
                    ? kanaToRomaji(token.pronunciation || token.reading)
                    : surface;

                return {
                    endChar: cursor,
                    romaji,
                    startChar,
                    text: surface,
                };
            },
        );
    } catch (e) {
        console.error('Romaji token conversion error: ', e);
        return [];
    }
};
