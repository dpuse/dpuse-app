// ── External Dependencies & Registrations
import MiniSearch from 'minisearch';

// ── DPUse Framework
import { KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS } from '@dpuse/dpuse-shared';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// One section of a page as VitePress indexes it for the DPUse website.
export interface KnowledgeBaseSearchSection {
    id: string; // The section's address on the website: the page's path, then '#' and the heading's anchor.
    title: string; // The section's heading.
    titles: string[]; // The headings above it, from the page's title down.
    text: string;
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The website's search index as the DPUse API serves it: built from sections, then saved, as VitePress does.
export function buildKnowledgeBaseSearchIndex(sections: KnowledgeBaseSearchSection[]): string {
    const index = new MiniSearch<KnowledgeBaseSearchSection>(KNOWLEDGE_BASE_SEARCH_INDEX_OPTIONS);
    index.addAll(sections);
    return JSON.stringify(index);
}
