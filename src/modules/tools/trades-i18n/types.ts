/** A trade's texts in one language: [name, plural, intro, line descriptions, extra note, tips]. */
export type TradeText = readonly [name: string, plural: string, intro: string, lines: readonly string[], note: string | null, tips: readonly string[]];

export type TradeTexts = Record<string, TradeText>;
