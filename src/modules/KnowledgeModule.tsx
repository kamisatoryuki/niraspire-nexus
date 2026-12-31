import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { formatLocaleDate } from '../lib/i18n';
import type { DocCategory } from '../types/nexus';
import { Button, Input, PageHeader, Select, Surface, Textarea, cn } from '../components/ui';

/**
 * Safe plain-React markdown block renderer (no raw HTML injection).
 */
function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2.5 text-sm text-[#334155] leading-relaxed">
      {lines.map((line, i) => {
        if (line.startsWith('### ')) {
          return <h4 key={i} className="font-display font-semibold text-sm text-[#0F172A] pt-2">{line.slice(4)}</h4>;
        }
        if (line.startsWith('## ')) {
          return <h3 key={i} className="font-display font-semibold text-base text-[#0F172A] pt-3">{line.slice(3)}</h3>;
        }
        if (line.startsWith('# ')) {
          return <h2 key={i} className="font-display font-semibold text-lg text-[#0F172A] pb-1 border-b border-[#E2E8F0]">{line.slice(2)}</h2>;
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return <li key={i} className="ml-4 list-disc">{line.slice(2)}</li>;
        }
        if (line.trim() === '') return <div key={i} className="h-1" />;
        return <p key={i} className="whitespace-pre-wrap">{line}</p>;
      })}
    </div>
  );
}

export function KnowledgeModule() {
  const { t, language, state, saveDocument, mode, pagination, loadMore } = useNexus();
  const [selectedId, setSelectedId] = useState<string>(state.documents[0]?.id || '');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(false);

  const activeDoc = state.documents.find((d) => d.id === selectedId) || state.documents[0];

  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocCategory>('sop');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [revSummary, setRevSummary] = useState('');

  const filteredDocs = state.documents.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase()) ||
      d.tags.some((tg) => tg.toLowerCase().includes(search.toLowerCase()))
  );

  const startNew = () => {
    setDraftId(undefined);
    setTitle('');
    setCategory('sop');
    setSummary('');
    setContent('# New Document\n\nWrite documentation content here.');
    setTags('');
    setRevSummary('Initial version');
    setEditing(true);
  };

  const startEdit = () => {
    if (!activeDoc) return;
    setDraftId(activeDoc.id);
    setTitle(activeDoc.title);
    setCategory(activeDoc.category);
    setSummary(activeDoc.summary);
    setContent(activeDoc.content);
    setTags(activeDoc.tags.join(', '));
    setRevSummary('');
    setEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    saveDocument({
      id: draftId,
      title: title.trim(),
      category,
      summary: summary.trim(),
      content,
      tags: tags.split(',').map((s) => s.trim()).filter(Boolean),
      revisionSummary: revSummary.trim() || 'Updated document',
    });
    setEditing(false);
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.knowledge.title}
        description={t.nav.modules.knowledge.desc}
        actions={
          <Button variant="primary" size="sm" onClick={startNew}>
            <Plus className="w-3.5 h-3.5" />
            {t.knowledge.newDoc}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-3">
          <Input
            placeholder={t.common.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#F1F5F9]">
            {filteredDocs.map((doc) => {
              const active = activeDoc?.id === doc.id && !editing;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(doc.id);
                    setEditing(false);
                  }}
                  className={cn(
                    'w-full text-left p-3.5 transition-colors',
                    active ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                  )}
                >
                  <p className="text-sm font-medium text-[#0F172A]">{doc.title}</p>
                  <p className="text-xs text-[#64748B] mt-1">
                    {doc.category.toUpperCase()} · v{doc.version} · {formatLocaleDate(doc.updatedAt, language)}
                  </p>
                </button>
              );
            })}
          </div>
          {mode === 'cloud' && pagination.documents.hasMore && (
            <div className="pt-1">
              <Button
                variant="ghost"
                size="sm"
                disabled={pagination.documents.loading}
                onClick={() => loadMore('documents')}
              >
                {pagination.documents.loading ? 'Loading...' : 'Load more documents'}
              </Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          {editing ? (
            <Surface title={draftId ? t.common.edit : t.knowledge.newDoc}>
              <form onSubmit={handleSave} className="space-y-4">
                <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
                <div className="grid grid-cols-2 gap-3">
                  <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as DocCategory)}>
                    <option value="sop">SOP</option>
                    <option value="adr">ADR</option>
                    <option value="spec">Specification</option>
                    <option value="coding_standard">Coding Standard</option>
                    <option value="api_doc">API Doc</option>
                    <option value="debugging">Debugging Note</option>
                    <option value="project_doc">Project Doc</option>
                  </Select>
                  <Input label="Tags (comma separated)" value={tags} onChange={(e) => setTags(e.target.value)} />
                </div>
                <Input label="Summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
                <Textarea
                  label="Markdown Content"
                  rows={12}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="font-mono text-xs"
                />
                <Input label={t.knowledge.revisionSummary} value={revSummary} onChange={(e) => setRevSummary(e.target.value)} />
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" onClick={() => setEditing(false)}>{t.common.cancel}</Button>
                  <Button type="submit" variant="primary">{t.knowledge.saveVersion}</Button>
                </div>
              </form>
            </Surface>
          ) : activeDoc ? (
            <div className="space-y-5">
              <Surface
                title={activeDoc.title}
                subtitle={`${activeDoc.category.toUpperCase()} · v${activeDoc.version} · ${activeDoc.tags.join(' · ')}`}
                action={
                  <Button variant="secondary" size="sm" onClick={startEdit}>
                    {t.common.edit}
                  </Button>
                }
              >
                <SafeMarkdown content={activeDoc.content} />
              </Surface>

              <Surface title={t.knowledge.versionHistory}>
                <div className="divide-y divide-[#F1F5F9]">
                  {activeDoc.versions.map((v) => (
                    <div key={v.version} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                      <span className="text-[#0F172A]">
                        <span className="font-mono font-semibold">v{v.version}</span> — {v.summary}
                      </span>
                      <span className="text-[#64748B] whitespace-nowrap">
                        {v.updatedBy} · {formatLocaleDate(v.updatedAt, language)}
                      </span>
                    </div>
                  ))}
                </div>
              </Surface>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
