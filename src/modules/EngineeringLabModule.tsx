import React, { useState } from 'react';
import { Loader2, Plus, Sparkles } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import type { EngineeringRecordType } from '../types/nexus';
import { Button, Input, Modal, PageHeader, Select, Surface, Textarea } from '../components/ui';

export function EngineeringLabModule() {
  const { mode, t, state, getAuthHeaders, addEngineeringRecord, pushToast } = useNexus();
  const [selectedId, setSelectedId] = useState(state.engineeringRecords[0]?.id || '');
  const [createOpen, setCreateOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisOutput, setAnalysisOutput] = useState('');
  const [analysisError, setAnalysisError] = useState('');

  const [title, setTitle] = useState('');
  const [recordType, setRecordType] = useState<EngineeringRecordType>('snippet');
  const [lang, setLang] = useState('typescript');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');

  const active = state.engineeringRecords.find((r) => r.id === selectedId) || state.engineeringRecords[0];

  const handleAnalyze = async () => {
    if (!active || analyzing) return;
    setAnalyzing(true);
    setAnalysisError('');
    setAnalysisOutput('');
    try {
      if (mode !== 'cloud') {
        const msg = 'Protected AI endpoints require signing in with a verified Firebase account.';
        setAnalysisError(msg);
        pushToast(msg, 'error');
        return;
      }
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/utility', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          organizationId: state.organization.id,
          task: 'code_review',
          input: `Record Type: ${active.recordType}\nLanguage: ${active.language}\nTitle: ${active.title}\n\n${active.content}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAnalysisError(data.error || 'Analysis failed.');
        pushToast(data.error || 'Analysis failed.', 'error');
        return;
      }
      setAnalysisOutput(data.output || '');
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.engineering.title}
        description={t.nav.modules.engineering.desc}
        actions={
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            {t.engineering.newRecord}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2">
          {state.engineeringRecords.map((rec) => (
            <button
              key={rec.id}
              type="button"
              onClick={() => {
                setSelectedId(rec.id);
                setAnalysisOutput('');
                setAnalysisError('');
              }}
              className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                active?.id === rec.id
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F8FAFC]'
              }`}
            >
              <p className="text-sm font-medium">{rec.title}</p>
              <p className={`text-xs mt-1 ${active?.id === rec.id ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>
                {rec.recordType} · {rec.language}
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 space-y-5">
          {active && (
            <Surface
              title={active.title}
              subtitle={`${active.recordType} · ${active.language} — ${active.summary}`}
              action={
                <Button variant="primary" size="sm" onClick={handleAnalyze} disabled={analyzing}>
                  {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {analyzing ? t.engineering.analyzing : t.engineering.analyzeWithAI}
                </Button>
              }
            >
              <pre className="bg-[#0F172A] text-[#E2E8F0] rounded-md p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                <code>{active.content}</code>
              </pre>
            </Surface>
          )}

          {analysisError && (
            <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-3">
              {analysisError}
            </p>
          )}

          {analysisOutput && (
            <Surface title={t.engineering.analysisResult}>
              <p className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">{analysisOutput}</p>
            </Surface>
          )}
        </div>
      </div>

      <Modal open={createOpen} onOpenChange={setCreateOpen} title={t.engineering.newRecord}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addEngineeringRecord({
              title: title.trim(),
              recordType,
              language: lang.trim(),
              summary: summary.trim(),
              content,
            });
            setTitle(''); setSummary(''); setContent('');
            setCreateOpen(false);
          }}
        >
          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Record Type" value={recordType} onChange={(e) => setRecordType(e.target.value as EngineeringRecordType)}>
              <option value="design">Design Record</option>
              <option value="snippet">Code Snippet</option>
              <option value="debugging">Debugging Report</option>
              <option value="api">API Design</option>
              <option value="database">Database Notes</option>
              <option value="refactor">Refactoring Plan</option>
              <option value="evaluation">Tech Evaluation</option>
            </Select>
            <Input label="Language / Format" value={lang} onChange={(e) => setLang(e.target.value)} />
          </div>
          <Input label="Summary" value={summary} onChange={(e) => setSummary(e.target.value)} />
          <Textarea label="Content" rows={8} value={content} onChange={(e) => setContent(e.target.value)} className="font-mono text-xs" required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
