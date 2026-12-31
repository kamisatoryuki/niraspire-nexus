import React, { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { executeSandboxQuery } from '../lib/nl2sql';
import { Button, Input, PageHeader, Select, StatusText, Surface, TabBar, Textarea } from '../components/ui';

export function ResearchLabModule() {
  const { mode, t, state, getAuthHeaders, addExperiment, pushToast } = useNexus();
  const [tab, setTab] = useState<'playground' | 'nl2sql' | 'experiments'>('playground');

  // Prompt Playground
  const [expName, setExpName] = useState('Classification Eval Run');
  const [model, setModel] = useState<'gemini-helium' | 'gemini-3.5-flash-lite'>('gemini-helium');
  const [sysInst, setSysInst] = useState('Classify the request into one word: billing, technical, or onboarding.');
  const [prompt, setPrompt] = useState('Our April invoice still reads pending after wire transfer.');
  const [expected, setExpected] = useState('billing');
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');
  const [lastResult, setLastResult] = useState<{
    output: string;
    latencyMs: number;
    exactMatch?: boolean;
    usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
  } | null>(null);

  // NL2SQL Sandbox
  const [sql, setSql] = useState("SELECT quarter, region, revenue_usd, projects_shipped FROM studio_metrics WHERE revenue_usd > 18000 LIMIT 10");
  const [queryResult, setQueryResult] = useState<ReturnType<typeof executeSandboxQuery> | null>(null);

  const handleRunExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || running) return;
    setRunning(true);
    setRunError('');
    try {
      if (mode !== 'cloud') {
        const msg = 'Protected AI endpoints require signing in with a verified Firebase account.';
        setRunError(msg);
        pushToast(msg, 'error');
        return;
      }
      const headers = await getAuthHeaders();
      const res = await fetch('/api/ai/experiment', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          organizationId: state.organization.id,
          systemInstruction: sysInst,
          prompt,
          model,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRunError(data.error || 'Experiment execution failed.');
        pushToast(data.error || 'Experiment failed.', 'error');
        return;
      }
      const out = String(data.output || '').trim();
      const exactMatch = expected.trim()
        ? out.toLowerCase() === expected.trim().toLowerCase()
        : undefined;
      setLastResult({
        output: out,
        latencyMs: data.latencyMs,
        exactMatch,
        usage: data.usageMetadata,
      });
      addExperiment({
        name: expName.trim() || 'Untitled Experiment',
        model,
        systemInstruction: sysInst,
        prompt,
        expectedOutput: expected.trim() || undefined,
        output: out,
        exactMatch,
        latencyMs: data.latencyMs,
        inputTokens: data.usageMetadata?.inputTokens,
        outputTokens: data.usageMetadata?.outputTokens,
        totalTokens: data.usageMetadata?.totalTokens,
        version: state.experiments.length + 1,
      });
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setRunning(false);
    }
  };

  const handleRunSQL = (e: React.FormEvent) => {
    e.preventDefault();
    setQueryResult(executeSandboxQuery(sql, state.datasets));
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.research.title}
        description={t.nav.modules.research.desc}
      />

      <TabBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'playground', label: t.research.promptPlayground },
          { id: 'nl2sql', label: t.research.nl2sqlSandbox },
          { id: 'experiments', label: t.research.experiments, count: state.experiments.length },
        ]}
      />

      {tab === 'playground' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Surface title={t.research.promptPlayground} className="lg:col-span-7">
            <form onSubmit={handleRunExperiment} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input label="Experiment Name" value={expName} onChange={(e) => setExpName(e.target.value)} required />
                <Select label="Model" value={model} onChange={(e) => setModel(e.target.value as typeof model)}>
                  <option value="gemini-helium">gemini-helium</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                </Select>
              </div>
              <Textarea label={t.research.systemInstruction} rows={2} value={sysInst} onChange={(e) => setSysInst(e.target.value)} />
              <Textarea label="User Prompt" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} required />
              <Input label={t.research.expectedOutput} value={expected} onChange={(e) => setExpected(e.target.value)} />
              {runError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
                  {runError}
                </p>
              )}
              <Button type="submit" variant="primary" disabled={running}>
                {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                {t.research.runExperiment}
              </Button>
            </form>
          </Surface>

          <Surface title="Evaluation Output" className="lg:col-span-5">
            {!lastResult ? (
              <p className="text-xs text-[#64748B] py-6">
                Run an experiment to inspect model output, measured latency, exact-match score, and any API-reported token metadata.
              </p>
            ) : (
              <div className="space-y-4">
                <pre className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 text-xs font-mono whitespace-pre-wrap text-[#0F172A]">
                  {lastResult.output}
                </pre>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div className="border border-[#E2E8F0] rounded p-2.5">
                    <dt className="text-[#64748B]">Latency</dt>
                    <dd className="font-mono font-semibold text-[#0F172A] tabular-nums mt-0.5">{lastResult.latencyMs} ms</dd>
                  </div>
                  <div className="border border-[#E2E8F0] rounded p-2.5">
                    <dt className="text-[#64748B]">{t.research.exactMatch}</dt>
                    <dd className="font-medium mt-0.5">
                      {lastResult.exactMatch === undefined ? (
                        <span className="text-[#64748B]">N/A</span>
                      ) : (
                        <StatusText tone={lastResult.exactMatch ? 'positive' : 'danger'}>
                          {lastResult.exactMatch ? 'Match' : 'Mismatch'}
                        </StatusText>
                      )}
                    </dd>
                  </div>
                  {lastResult.usage?.totalTokens !== undefined && (
                    <div className="border border-[#E2E8F0] rounded p-2.5 col-span-2">
                      <dt className="text-[#64748B]">API-Reported Token Usage</dt>
                      <dd className="font-mono text-[#0F172A] tabular-nums mt-0.5">
                        In: {lastResult.usage.inputTokens ?? '—'} · Out: {lastResult.usage.outputTokens ?? '—'} · Total: {lastResult.usage.totalTokens}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}
          </Surface>
        </div>
      )}

      {tab === 'nl2sql' && (
        <div className="space-y-5">
          <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-md px-4 py-2.5 text-xs text-[#92400E]">
            {t.research.sandboxWarning}
          </div>

          <Surface title="Available Sandbox Datasets">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {state.datasets.map((ds) => (
                <div key={ds.id} className="border border-[#E2E8F0] rounded-md p-3 bg-[#F8FAFC]">
                  <p className="font-mono font-semibold text-[#0F172A]">{ds.id}</p>
                  <p className="text-[#64748B] mt-0.5">{ds.description}</p>
                  <p className="font-mono text-[11px] text-[#475569] mt-2">
                    Columns: {ds.rows[0] ? Object.keys(ds.rows[0]).join(', ') : '—'}
                  </p>
                </div>
              ))}
            </div>
          </Surface>

          <Surface title="Safe SELECT Executor">
            <form onSubmit={handleRunSQL} className="space-y-3">
              <Textarea
                label="SQL Query (SELECT only, max 25 rows)"
                rows={3}
                value={sql}
                onChange={(e) => setSql(e.target.value)}
                className="font-mono text-xs"
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" size="sm">
                  <Play className="w-3.5 h-3.5" />
                  {t.research.runQuery}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setSql('DROP TABLE studio_metrics')}
                >
                  Test Blocked DROP
                </Button>
              </div>
            </form>

            {queryResult && (
              <div className="mt-4 pt-4 border-t border-[#E2E8F0]">
                {!queryResult.ok ? (
                  <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded p-3">
                    Blocked: {queryResult.error}
                  </p>
                ) : (
                  <div>
                    <p className="text-xs text-[#64748B] mb-2 tabular-nums">
                      Returned {queryResult.rows.length} rows in {queryResult.executionMs} ms
                    </p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                            {queryResult.columns.map((c) => <th key={c} className="py-2 pr-4 font-mono">{c}</th>)}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {queryResult.rows.map((row, idx) => (
                            <tr key={idx}>
                              {queryResult.columns.map((c) => (
                                <td key={c} className="py-2 pr-4 font-mono text-[#0F172A] tabular-nums">{String(row[c])}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Surface>
        </div>
      )}

      {tab === 'experiments' && (
        <Surface title={t.research.experiments}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pr-4">Name</th>
                  <th className="py-2.5 pr-4">Model</th>
                  <th className="py-2.5 pr-4">Output</th>
                  <th className="py-2.5 pr-4 text-right">Latency</th>
                  <th className="py-2.5">{t.research.exactMatch}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {state.experiments.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#0F172A]">{exp.name}</p>
                      <p className="text-xs text-[#64748B]">v{exp.version}</p>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#475569]">{exp.model}</td>
                    <td className="py-3 pr-4 font-mono text-xs text-[#0F172A] max-w-xs truncate">{exp.output}</td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums">{exp.latencyMs} ms</td>
                    <td className="py-3">
                      {exp.exactMatch === undefined ? (
                        <span className="text-xs text-[#64748B]">—</span>
                      ) : (
                        <StatusText tone={exp.exactMatch ? 'positive' : 'danger'}>
                          {exp.exactMatch ? 'Pass' : 'Fail'}
                        </StatusText>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Surface>
      )}
    </div>
  );
}
