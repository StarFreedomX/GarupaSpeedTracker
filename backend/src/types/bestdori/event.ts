export type BestdoriEventsAllRaw = Record<string, BestdoriEventRaw | undefined>;

export interface BestdoriEventRaw {
    eventType?: string | null;
    eventName?: Array<string | null>;
    assetBundleName?: string | null;
    startAt?: Array<string | null>;
    endAt?: Array<string | null>;
}

/** 完整活动数据（用于活动综合力计算） */
export interface BestdoriEventFullRaw {
    eventType: string;
    eventName: (string | null)[];
    attributes: Array<{ attribute: string; percent: number }>;
    characters: Array<{ characterId?: number; percent: number }>;
    members: Array<{ situationId?: number; percent: number }>;
    eventAttributeAndCharacterBonus?: { parameterPercent?: number; pointPercent?: number };
    eventCharacterParameterBonus?: { performance?: number; technique?: number; visual?: number };
    limitBreaks: Array<{ rarity: number; rank: number; percent: number }>;
    startAt?: Array<string | null>;
    endAt?: Array<string | null>;
}

/**
 * Bestdori 活动 JSON（`all.6.json` 的单项或 `{id}.json`）原样透传；只改写下列分服字段，其余字段保持 Bestdori 原值。
 * Bestdori event JSON passed through verbatim; only the per-server fields below are rewritten.
 */
export type BestdoriEventPassthrough = Record<string, unknown> & {
    eventName?: Array<string | null>;
    startAt?: Array<string | null>;
    endAt?: Array<string | null>;
    musics?: Array<unknown[] | null>;
};

export type EventListResponse = Record<string, EventListItem>;

export interface EventListItem {
    eventType: string | null;
    eventName: Array<string | null>;
    assetBundleName: string | null;
    startAt: Array<string | null>;
    endAt: Array<string | null>;
}
