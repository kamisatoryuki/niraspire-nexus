import React, { useState } from 'react';
import { Check, Loader2, Send, X } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { AI_COUNCIL_AGENTS } from '../lib/aiAgents';
import { formatLocaleDate } from '../lib/i18n';
import type { AIAgentId, AIStructuredResponse, ModuleId } from '../types/nexus';
import { Button, PageHeader, StatusText, Surface, TabBar, Textarea, cn } from '../components/ui';

export function AICouncilModule() {
  const { mode, t, language, state, can, getAuthHeaders, addAIMessage, queueAIProposal, reviewAIProposal, pushToast } = useNexus();
  const [tab, setTab] = useState<'council' | 'proposals'>('council');
  const [selectedAgentId, setSelectedAgentId] = useState<AIAgentId>('ceo');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const agent = AI_COUNCIL_AGENTS.find((a) => a.id === selectedAgentId) || AI_COUNCIL_AGENTS[0];
  const agentHistory = state.aiMessages.filter((m) => m.agentId === selectedAgentId);

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : prev.length < 5 ? [...prev, id] : prev
    );
  };

  const handleConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setErrorMsg('');

    const contextDocuments = state.documents
      .filter((d) => selectedDocIds.includes(d.id))
      .map((d) => ({ title: d.title, content: d.content }));

    try {
      if (mode !== 'cloud') {
        const msg = 'Protected AI endpoints require signing in with a verified Firebase account.';
        setErrorMsg(msg);
        pushToast(msg, 'error');
        return;
      }
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/council', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          organizationId: state.organization.id,
          agentId: selectedAgentId,
          prompt: prompt.trim(),
          contextDocuments,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.error || 'Gemini request failed.');
        pushToast(payload.error || 'Gemini request failed.', 'error');
        return;
      }

      const saved = await addAIMessage({
        id: `aim_${Date.now().toString(36)}`,
        agentId: selectedAgentId,
        prompt: prompt.trim(),
        contextDocTitles: contextDocuments.map((d) => d.title),
        response: payload.response as AIStructuredResponse,
        model: payload.model,
        usageMetadata: payload.usageMetadata,
        createdAt: new Date().toISOString(),
      });
      if (saved.ok) setPrompt('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error calling Gemini.';
      setErrorMsg(msg);
      pushToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.ai_council.title}
        description={t.aiCouncil.governanceNotice}
      />

      <TabBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'council', label: t.aiCouncil.selectAgent, count: AI_COUNCIL_AGENTS.length },
          {
            id: 'proposals',
            label: t.aiCouncil.proposals,
            count: state.aiProposals.filter((p) => p.status === 'pending').length,
          },
        ]}
      />

      {tab === 'council' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Agent Selector */}
          <div className="lg:col-span-4 space-y-2">
            {AI_COUNCIL_AGENTS.map((item) => {
              const active = item.id === selectedAgentId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedAgentId(item.id)}
                  className={cn(
                    'w-full text-left p-3.5 rounded-lg border transition-colors',
                    active
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  )}
                >
                  <p className="text-sm font-display font-semibold">{item.roleTitle}</p>
                  <p className={cn('text-xs mt-1 leading-relaxed', active ? 'text-[#CBD5E1]' : 'text-[#64748B]')}>
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Consultation Panel */}
          <div className="lg:col-span-8 space-y-5">
            <Surface title={agent.roleTitle} subtitle={agent.name}>
              <form onSubmit={handleConsult} className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#334155] mb-2">
                    {t.aiCouncil.contextDocs} ({selectedDocIds.length}/5)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {state.documents.map((doc) => {
                      const picked = selectedDocIds.includes(doc.id);
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => toggleDoc(doc.id)}
                          className={cn(
                            'px-2.5 py-1 text-xs rounded-md border transition-colors',
                            picked
                              ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8] font-medium'
                              : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#94A3B8]'
                          )}
                        >
                          {doc.title}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Textarea
                  label="Prompt"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={t.aiCouncil.promptPlaceholder}
                  required
                />

                {errorMsg && (
                  <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" disabled={loading || !prompt.trim()}>
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    {loading ? t.aiCouncil.generating : t.aiCouncil.consultAgent}
                  </Button>
                </div>
              </form>
            </Surface>

            {/* Consultation Responses */}
            {agentHistory.map((item) => (
              <Surface
                key={item.id}
                title={t.aiCouncil.decisionSummary}
                subtitle={`${item.model} · ${formatLocaleDate(item.createdAt, language)}${
                  item.usageMetadata?.totalTokens ? ` · ${item.usageMetadata.totalTokens} tokens` : ''
                }`}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      queueAIProposal({
                        agentId: item.agentId,
                        title: item.response.proposedAction?.title || `Action from ${agent.roleTitle}`,
                        summary: item.response.proposedAction?.summary || item.response.summary,
                        targetModule: (item.response.proposedAction?.targetModule as ModuleId) || 'projects',
                      })
                    }
                  >
                    {t.aiCouncil.sendToProposals}
                  </Button>
                }
              >
                <p className="text-xs text-[#64748B] mb-3 pb-3 border-b border-[#F1F5F9]">
                  Prompt: {item.prompt}
                </p>
                <p className="text-sm text-[#0F172A] leading-relaxed">{item.response.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t border-[#F1F5F9] text-xs">
                  <div>
                    <h4 className="font-semibold text-[#0F172A] mb-1.5">{t.aiCouncil.assumptions}</h4>
                    <ul className="list-disc list-inside space-y-1 text-[#475569]">
                      {(item.response.assumptions || []).map((a, i) => <li key={i}>{a}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#0F172A] mb-1.5">{t.aiCouncil.risks}</h4>
                    <ul className="list-disc list-inside space-y-1 text-[#475569]">
                      {(item.response.risks || []).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#0F172A] mb-1.5">{t.aiCouncil.evidence}</h4>
                    <ul className="list-disc list-inside space-y-1 text-[#475569]">
                      {(item.response.evidence || []).map((e, i) => <li key={i}>{e}</li>)}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-[#0F172A] mb-1.5">{t.aiCouncil.recommendations}</h4>
                    <ul className="list-disc list-inside space-y-1 text-[#475569]">
                      {(item.response.recommendations || []).map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  </div>
                </div>
              </Surface>
            ))}
          </div>
        </div>
      )}

      {tab === 'proposals' && (
        <Surface title={t.aiCouncil.proposals}>
          <div className="divide-y divide-[#E2E8F0]">
            {state.aiProposals.map((prop) => (
              <div key={prop.id} className="py-4 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <span>{AI_COUNCIL_AGENTS.find((a) => a.id === prop.agentId)?.roleTitle || prop.agentId}</span>
                    <span>·</span>
                    <span>Target: {prop.targetModule}</span>
                    <span>·</span>
                    <StatusText
                      tone={prop.status === 'approved' ? 'positive' : prop.status === 'rejected' ? 'danger' : 'warning'}
                    >
                      {prop.status}
                    </StatusText>
                  </div>
                  <h3 className="text-sm font-display font-semibold text-[#0F172A] mt-1">{prop.title}</h3>
                  <p className="text-xs text-[#475569] mt-1 leading-relaxed">{prop.summary}</p>
                  {prop.reviewedBy && (
                    <p className="text-[11px] text-[#94A3B8] mt-1">Reviewed by {prop.reviewedBy}</p>
                  )}
                </div>

                {prop.status === 'pending' && can('ai:approve') && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="primary" size="sm" onClick={() => reviewAIProposal(prop.id, 'approved')}>
                      <Check className="w-3.5 h-3.5" />
                      {t.aiCouncil.approve}
                    </Button>
                    <Button variant="danger" size="sm" onClick={() => reviewAIProposal(prop.id, 'rejected')}>
                      <X className="w-3.5 h-3.5" />
                      {t.aiCouncil.reject}
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Surface>
      )}
    </div>
  );
}
