import type { ExternalProvider } from './config.js';
import type { SearchOptions } from './service.js';

export type FilterKey = 'timeRange' | 'language' | 'page' | 'categories';
export type SearchFilters = Pick<SearchOptions, FilterKey>;
export type NativeParams = Record<string, string | number | boolean | string[]>;

const days = { day: 1, week: 7, month: 30, year: 365 };

export function isTimeRange(value: string): value is NonNullable<SearchFilters['timeRange']> {
    return value === 'all' || Object.hasOwn(days, value);
}

export function directFilters(provider: ExternalProvider, filters: SearchFilters, now = Date.now()) {
    const params: NativeParams = {};
    const forwarded: FilterKey[] = [];
    function send(key: FilterKey, fields: NativeParams) {
        Object.assign(params, fields);
        forwarded.push(key);
    }

    const { timeRange, language, page } = filters;
    if (timeRange && timeRange !== 'all') {
        if (provider === 'exa') {
            send('timeRange', {
                startPublishedDate: new Date(now - days[timeRange] * 86_400_000).toISOString(),
                endPublishedDate: new Date(now).toISOString(),
            });
        } else if (provider === 'tavily') {
            send('timeRange', { time_range: timeRange, filter_by_published_date: true });
        } else if (provider === 'firecrawl') {
            send('timeRange', { tbs: 'qdr:' + timeRange[0] });
        }
    }
    if (language && language !== 'all' && language !== 'auto') {
        if (provider === 'tavily') send('language', { language, filter_by_language: true });
        if (provider === 'jina') send('language', { hl: language });
    }
    if (provider === 'jina' && page !== undefined) send('page', { page });

    const categories = [...new Set(filters.categories)];
    if (categories.length) {
        const single = categories.length === 1 ? categories[0] : undefined;
        if (provider === 'exa' && single === 'news') send('categories', { category: single });
        if (provider === 'tavily' && single && ['general', 'news', 'finance'].includes(single)) send('categories', { topic: single });
        const sources = categories.map(category => category === 'general' ? 'web' : category);
        if (sources.every(source => ['web', 'news', 'images'].includes(source))) {
            if (provider === 'firecrawl') send('categories', { sources });
            if (provider === 'jina' && single) send('categories', { type: sources[0] });
        }
    }
    return { forwarded, params };
}

/** Tavily and Firecrawl name their CLI switches after the API fields. */
export function cliFilterArgs(params: NativeParams): string[] {
    return Object.entries(params).flatMap(([name, value]) => {
        const flag = '--' + name.replaceAll('_', '-');
        return value === true ? [flag] : [flag, String(value)];
    });
}
