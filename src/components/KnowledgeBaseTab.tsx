import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Plus,
  Search,
} from 'lucide-react';
import type { Classification, SpecDocument } from '../types/aerospec';
import { ClassificationLabel } from './ClassificationLabel';

interface KnowledgeBaseTabProps {
  documents: SpecDocument[];
  highlightedDocId: string | null;
  onAddCustomClause: (payload: {
    docId: string;
    title: string;
    classification: Classification;
    section: string;
    heading: string;
    content: string;
  }) => void;
  onTestQueryInCopilot: (query: string) => void;
}

const FILTER_OPTIONS: Array<{ id: 'ALL' | Classification; label: string }> = [
  { id: 'ALL', label: 'All Documents' },
  { id: 'PUBLIC', label: 'PUBLIC' },
  { id: 'INTERNAL_ENG', label: 'INTERNAL_ENG' },
  { id: 'ITAR_EXPORT_CONTROLLED', label: 'ITAR_EXPORT_CONTROLLED' },
];

export function KnowledgeBaseTab({
  documents,
  highlightedDocId,
  onAddCustomClause,
  onTestQueryInCopilot,
}: KnowledgeBaseTabProps) {
  const [filter, setFilter] = useState<'ALL' | Classification>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Live ingestion form state
  const [docId, setDocId] = useState('ACT-990-THERM');
  const [title, setTitle] = useState('High-Altitude Thermal Relief Valve Addendum');
  const [classification, setClassification] = useState<Classification>('INTERNAL_ENG');
  const [section, setSection] = useState('§7.1');
  const [heading, setHeading] = useState('Thermal Relief Cracking Pressure');
  const [content, setContent] = useState(
    'The ACT-990 thermal relief valve cartridge shall crack open at 4120 psi (284.1 bar) and reseat leak-tight above 3890 psi across -55°C to +135°C.'
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [lastIndexedBanner, setLastIndexedBanner] = useState<{
    docId: string;
    section: string;
    suggestedQuery: string;
  } | null>(null);

  const filteredDocs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return documents.filter((doc) => {
      if (filter !== 'ALL' && doc.classification !== filter) return false;
      if (!q) return true;
      const inMeta =
        doc.docId.toLowerCase().includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.summary.toLowerCase().includes(q);
      const inClauses = doc.clauses.some(
        (c) =>
          c.section.toLowerCase().includes(q) ||
          c.heading.toLowerCase().includes(q) ||
          c.content.toLowerCase().includes(q)
      );
      return inMeta || inClauses;
    });
  }, [documents, filter, searchTerm]);

  const handleIngest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docId.trim() || !title.trim() || !section.trim() || !heading.trim() || !content.trim()) {
      setFormError('All specification fields are required to index a new clause.');
      return;
    }
    const cleanDocId = docId.trim().toUpperCase();
    const cleanSection = section.trim().startsWith('§') ? section.trim() : `§${section.trim()}`;

    onAddCustomClause({
      docId: cleanDocId,
      title: title.trim(),
      classification,
      section: cleanSection,
      heading: heading.trim(),
      content: content.trim(),
    });

    setFormError(null);
    setLastIndexedBanner({
      docId: cleanDocId,
      section: cleanSection,
      suggestedQuery: `What are the ${cleanDocId} ${heading.trim().toLowerCase()} requirements?`,
    });
  };

  const totalClauses = documents.reduce((acc, d) => acc + d.clauses.length, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left / Main: Document & Clause Inspector */}
      <div className="lg:col-span-8 space-y-5">
        <section className="rounded-[2px] glass-panel p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">
                Knowledge Base &amp; Specification Inspector
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                {documents.length} Indexed Manuals · {totalClauses} Chunked Clauses · Real-Time BM25 + Semantic Vector Ready
              </p>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter Knowledge Base by Classification"
              className="flex items-center gap-1 p-1 rounded-[2px] bg-[#090A0C] border border-white/10 overflow-x-auto"
            >
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  aria-pressed={filter === opt.id}
                  className={`px-3 py-1.5 rounded-[2px] text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === opt.id
                      ? 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative md:w-64">
              <Search
                className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="kb-search-input" className="sr-only">
                Search Knowledge Base Specifications
              </label>
              <input
                id="kb-search-input"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Doc ID, clause, or value..."
                className="w-full rounded-md bg-[#090A0C] border border-white/12 pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#E85D3B]"
              />
            </div>
          </div>
        </section>

        {/* Filtered Documents List */}
        {filteredDocs.length === 0 ? (
          <div className="rounded-[2px] glass-panel p-8 text-center">
            <p className="text-sm text-slate-300">
              No specifications match your current filter or search term.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('ALL');
                setSearchTerm('');
              }}
              className="mt-3 px-3.5 py-1.5 rounded-[2px] bg-[#F4F4F5] hover:bg-white text-xs font-semibold text-[#09090B] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDocs.map((doc) => {
              const isHighlighted = highlightedDocId === doc.docId;
              return (
                <article
                  key={doc.docId}
                  className={`rounded-[2px] glass-panel p-5 space-y-4 transition-colors ${
                    isHighlighted ? '!border-[#E85D3B]' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-bold text-[#E85D3B]">
                          {doc.docId}
                        </span>
                        <span className="text-xs font-mono text-zinc-400">
                          {doc.revision}
                        </span>
                        <ClassificationLabel classification={doc.classification} compact />
                      </div>
                      <h3 className="text-sm font-semibold text-[#F4F4F5]">{doc.title}</h3>
                      <p className="text-xs text-zinc-400">
                        {doc.authority} · Effective {doc.effectiveDate} · {doc.clauses.length} Clauses
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-white/10">
                    {doc.clauses.map((clause) => (
                      <div key={clause.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-[#E85D3B]">
                              {clause.section}
                            </span>
                            <h4 className="text-xs font-semibold text-[#F4F4F5]">
                              {clause.heading}
                            </h4>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onTestQueryInCopilot(
                                `What does ${doc.docId} ${clause.section} specify regarding ${clause.heading.toLowerCase()}?`
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-400 hover:text-[#E85D3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>Query Clause</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed mt-1.5">
                          {clause.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Column: Live Custom Specification Ingestion */}
      <aside className="lg:col-span-4 space-y-5">
        <section className="rounded-[2px] glass-panel p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#E85D3B]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-white">
              Live Index New Specification
            </h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Paste any engineering specification or export-controlled addendum during a live demo to index it immediately into the Hybrid RAG corpus.
          </p>

          <form onSubmit={handleIngest} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="kb-new-docid"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Document ID
                </label>
                <input
                  id="kb-new-docid"
                  type="text"
                  value={docId}
                  onChange={(e) => setDocId(e.target.value)}
                  className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                />
              </div>
              <div>
                <label
                  htmlFor="kb-new-section"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Clause Section
                </label>
                <input
                  id="kb-new-section"
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="kb-new-title"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Manual / Specification Title
              </label>
              <input
                id="kb-new-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#E85D3B]"
              />
            </div>

            <div>
              <label
                htmlFor="kb-new-classification"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Export-Control Classification
              </label>
              <select
                id="kb-new-classification"
                value={classification}
                onChange={(e) => setClassification(e.target.value as Classification)}
                className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
              >
                <option value="PUBLIC">PUBLIC</option>
                <option value="INTERNAL_ENG">INTERNAL_ENG</option>
                <option value="ITAR_EXPORT_CONTROLLED">ITAR_EXPORT_CONTROLLED</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="kb-new-heading"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Clause Heading
              </label>
              <input
                id="kb-new-heading"
                type="text"
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#E85D3B]"
              />
            </div>

            <div>
              <label
                htmlFor="kb-new-content"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Technical Clause Text
              </label>
              <textarea
                id="kb-new-content"
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#E85D3B] resize-none"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-[#EF4444]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[2px] bg-[#F4F4F5] hover:bg-white text-[#09090B] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Index Clause into Hybrid RAG</span>
            </button>
          </form>

          {lastIndexedBanner && (
            <div
              role="status"
              className="rounded-[2px] bg-[#34D399]/10 border border-[#34D399]/40 p-3 space-y-2"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Indexed [{lastIndexedBanner.docId} {lastIndexedBanner.section}] Live
                </span>
              </div>
              <button
                type="button"
                onClick={() => onTestQueryInCopilot(lastIndexedBanner.suggestedQuery)}
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#E85D3B] hover:text-white underline underline-offset-2 cursor-pointer"
              >
                <span>Test immediately in Spec Copilot</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
