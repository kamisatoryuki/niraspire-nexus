import React, { useState } from 'react';
import { Plus, ArrowRight } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { formatMoney, toMinorUnits } from '../lib/finance';
import type { CurrencyCode, LeadStage, Proposal } from '../types/nexus';
import { Button, EmptyState, Input, Modal, PageHeader, Select, StatusText, Surface, TabBar, Textarea } from '../components/ui';

const STAGES: LeadStage[] = ['new', 'qualified', 'discovery', 'proposal_sent', 'negotiation', 'won', 'lost'];

export function CRMModule() {
  const {
    t,
    language,
    state,
    can,
    addLead,
    updateLeadStage,
    convertLeadToClient,
    addClient,
    addService,
    addProposal,
    updateProposalStatus,
    addProject,
    setActiveModule,
    mode,
    pagination,
    loadMore,
  } = useNexus();

  const [tab, setTab] = useState<'pipeline' | 'clients' | 'services' | 'proposals'>('pipeline');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [leadOpen, setLeadOpen] = useState(false);
  const [clientOpen, setClientOpen] = useState(false);
  const [proposalOpen, setProposalOpen] = useState(false);
  const [serviceOpen, setServiceOpen] = useState(false);

  // Lead form
  const [lTitle, setLTitle] = useState('');
  const [lCompany, setLCompany] = useState('');
  const [lContact, setLContact] = useState('');
  const [lEmail, setLEmail] = useState('');
  const [lCountry, setLCountry] = useState('Singapore');
  const [lValue, setLValue] = useState('25000');
  const [lCurrency, setLCurrency] = useState<CurrencyCode>('USD');

  // Client form
  const [cCompany, setCCompany] = useState('');
  const [cContact, setCContact] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cCountry, setCCountry] = useState('Indonesia');
  const [cIndustry, setCIndustry] = useState('Technology');
  const [cCurrency, setCCurrency] = useState<CurrencyCode>('IDR');

  // Service form
  const [sName, setSName] = useState('');
  const [sCategory, setSCategory] = useState('Engineering');
  const [sPrice, setSPrice] = useState('50000000');
  const [sCurrency, setSCurrency] = useState<CurrencyCode>('IDR');
  const [sDesc, setSDesc] = useState('');

  // Proposal form
  const [pTitle, setPTitle] = useState('');
  const [pLeadId, setPLeadId] = useState('');
  const [pAmount, setPAmount] = useState('100000000');
  const [pCurrency, setPCurrency] = useState<CurrencyCode>('IDR');
  const [pScope, setPScope] = useState('');

  const filteredLeads = stageFilter === 'all' ? state.leads : state.leads.filter((l) => l.stage === stageFilter);

  const handleLaunchProjectFromClient = (clientId: string, companyName: string, currency: CurrencyCode) => {
    addProject({
      name: `${companyName} Delivery Initiative`,
      clientId,
      ownerId: state.members[0]?.userId || 'demo_owner',
      status: 'planning',
      budgetMinor: toMinorUnits(currency === 'IDR' ? 50000000 : 15000, currency),
      currency,
      progress: 0,
      deadline: '2027-03-31',
      summary: `Project created directly from CRM client record ${companyName}.`,
    });
    setActiveModule('projects');
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.crm.title}
        description={t.nav.modules.crm.desc}
        actions={
          can('crm:write') && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setProposalOpen(true)}>
                {t.crm.newProposal}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setLeadOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.crm.newLead}
              </Button>
            </>
          )
        }
      />

      <TabBar
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'pipeline', label: t.crm.pipeline, count: state.leads.length },
          { id: 'clients', label: t.crm.clients, count: state.clients.length },
          { id: 'proposals', label: t.crm.proposals, count: state.proposals.length },
          { id: 'services', label: t.crm.services, count: state.services.length },
        ]}
      />

      {tab === 'pipeline' && (
        <Surface
          title={t.crm.pipeline}
          action={
            <select
              aria-label="Filter leads by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="text-xs border border-[#CBD5E1] rounded-md px-2.5 py-1.5 bg-white text-[#0F172A]"
            >
              <option value="all">{t.common.all}</option>
              {STAGES.map((st) => (
                <option key={st} value={st}>
                  {t.crm.stages[st]}
                </option>
              ))}
            </select>
          }
        >
          {filteredLeads.length === 0 ? (
            <EmptyState
              title={t.common.emptyState}
              action={<Button variant="primary" size="sm" onClick={() => setLeadOpen(true)}>{t.crm.newLead}</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 pr-4">Opportunity</th>
                    <th className="py-2.5 pr-4">Company</th>
                    <th className="py-2.5 pr-4">{t.common.country}</th>
                    <th className="py-2.5 pr-4 text-right">Est. Value</th>
                    <th className="py-2.5 pr-4">Stage</th>
                    <th className="py-2.5 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredLeads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#0F172A]">{lead.title}</p>
                        <p className="text-xs text-[#64748B]">{lead.contactName} · {lead.followUpDate}</p>
                      </td>
                      <td className="py-3 pr-4 text-[#334155] whitespace-nowrap">{lead.companyName}</td>
                      <td className="py-3 pr-4 text-[#64748B] whitespace-nowrap">{lead.country}</td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-[#0F172A] whitespace-nowrap">
                        {formatMoney(lead.estimatedValueMinor, lead.currency, language)}
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          aria-label={`Stage for ${lead.title}`}
                          value={lead.stage}
                          onChange={(e) => updateLeadStage(lead.id, e.target.value as LeadStage)}
                          className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white text-[#0F172A]"
                        >
                          {STAGES.map((st) => (
                            <option key={st} value={st}>
                              {t.crm.stages[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        {lead.convertedClientId ? (
                          <StatusText tone="positive">{t.crm.alreadyConverted}</StatusText>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => convertLeadToClient(lead.id)}
                          >
                            {t.crm.convertToClient}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {mode === 'cloud' && pagination.leads.hasMore && (
                <div className="pt-3 border-t border-[#F1F5F9]">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pagination.leads.loading}
                    onClick={() => loadMore('leads')}
                  >
                    {pagination.leads.loading ? 'Loading...' : 'Load more leads'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Surface>
      )}

      {tab === 'clients' && (
        <Surface
          title={t.crm.clients}
          action={
            can('crm:write') && (
              <Button variant="primary" size="sm" onClick={() => setClientOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.crm.newClient}
              </Button>
            )
          }
        >
          {state.clients.length === 0 ? (
            <EmptyState title={t.common.emptyState} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 pr-4">Company</th>
                    <th className="py-2.5 pr-4">Contact</th>
                    <th className="py-2.5 pr-4">{t.common.country}</th>
                    <th className="py-2.5 pr-4">{t.common.currency}</th>
                    <th className="py-2.5 pr-4">{t.common.status}</th>
                    <th className="py-2.5 text-right">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {state.clients.map((cli) => (
                    <tr key={cli.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#0F172A]">{cli.companyName}</p>
                        <p className="text-xs text-[#64748B]">{cli.industry}</p>
                      </td>
                      <td className="py-3 pr-4 text-[#475569]">
                        <p>{cli.contactName}</p>
                        <p className="text-xs font-mono text-[#64748B]">{cli.email}</p>
                      </td>
                      <td className="py-3 pr-4 text-[#64748B] whitespace-nowrap">{cli.country}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-[#0F172A]">{cli.currency}</td>
                      <td className="py-3 pr-4">
                        <StatusText tone={cli.status === 'active' ? 'positive' : 'neutral'}>{cli.status}</StatusText>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleLaunchProjectFromClient(cli.id, cli.companyName, cli.currency)}
                        >
                          {t.crm.createProjectFromClient}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {mode === 'cloud' && pagination.clients.hasMore && (
                <div className="pt-3 border-t border-[#F1F5F9]">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={pagination.clients.loading}
                    onClick={() => loadMore('clients')}
                  >
                    {pagination.clients.loading ? 'Loading...' : 'Load more clients'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Surface>
      )}

      {tab === 'proposals' && (
        <Surface title={t.crm.proposals}>
          {state.proposals.length === 0 ? (
            <EmptyState title={t.common.emptyState} />
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {state.proposals.map((p) => (
                <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[#0F172A]">{p.title}</p>
                    <p className="text-xs text-[#64748B] mt-0.5">{p.scopeSummary}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <span className="font-mono text-xs font-medium text-[#0F172A] tabular-nums">
                      {formatMoney(p.amountMinor, p.currency, language)}
                    </span>
                    <select
                      aria-label={`Status for ${p.title}`}
                      value={p.status}
                      onChange={(e) => updateProposalStatus(p.id, e.target.value as Proposal['status'])}
                      className="text-xs border border-[#CBD5E1] rounded px-2 py-1 bg-white"
                    >
                      <option value="draft">Draft</option>
                      <option value="sent">Sent</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                      <option value="expired">Expired</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      )}

      {tab === 'services' && (
        <Surface
          title={t.crm.services}
          action={
            can('crm:write') && (
              <Button variant="primary" size="sm" onClick={() => setServiceOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                {t.crm.newService}
              </Button>
            )
          }
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {state.services.map((srv) => (
              <div key={srv.id} className="border border-[#E2E8F0] rounded-lg p-4 bg-[#F8FAFC]">
                <p className="text-xs text-[#64748B]">{srv.category} · {srv.billingModel}</p>
                <h3 className="text-sm font-display font-semibold text-[#0F172A] mt-1">{srv.name}</h3>
                <p className="text-xs text-[#475569] mt-2 leading-relaxed">{srv.description}</p>
                <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums mt-4 pt-3 border-t border-[#E2E8F0]">
                  {formatMoney(srv.basePriceMinor, srv.currency, language)}
                </p>
              </div>
            ))}
          </div>
        </Surface>
      )}

      {/* Modals */}
      <Modal open={leadOpen} onOpenChange={setLeadOpen} title={t.crm.newLead}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const val = Number(lValue) || 0;
            addLead({
              title: lTitle.trim(),
              companyName: lCompany.trim(),
              contactName: lContact.trim(),
              email: lEmail.trim(),
              country: lCountry.trim(),
              stage: 'new',
              estimatedValueMinor: toMinorUnits(val, lCurrency),
              currency: lCurrency,
              followUpDate: '2027-01-20',
              ownerId: state.members[0]?.userId || 'demo_owner',
              notes: '',
            });
            setLTitle(''); setLCompany(''); setLContact(''); setLEmail('');
            setLeadOpen(false);
          }}
        >
          <Input label="Opportunity Title" value={lTitle} onChange={(e) => setLTitle(e.target.value)} required />
          <Input label="Company Name" value={lCompany} onChange={(e) => setLCompany(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Contact Name" value={lContact} onChange={(e) => setLContact(e.target.value)} />
            <Input label={t.common.country} value={lCountry} onChange={(e) => setLCountry(e.target.value)} />
          </div>
          <Input label={t.common.email} type="email" value={lEmail} onChange={(e) => setLEmail(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Estimated Value" type="number" value={lValue} onChange={(e) => setLValue(e.target.value)} required />
            <Select label={t.common.currency} value={lCurrency} onChange={(e) => setLCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="SGD">SGD</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLeadOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={clientOpen} onOpenChange={setClientOpen} title={t.crm.newClient}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addClient({
              companyName: cCompany.trim(),
              contactName: cContact.trim(),
              email: cEmail.trim(),
              country: cCountry.trim(),
              industry: cIndustry.trim(),
              currency: cCurrency,
              status: 'active',
              notes: '',
            });
            setCCompany(''); setCContact(''); setCEmail('');
            setClientOpen(false);
          }}
        >
          <Input label="Company Name" value={cCompany} onChange={(e) => setCCompany(e.target.value)} required />
          <Input label="Contact Name" value={cContact} onChange={(e) => setCContact(e.target.value)} />
          <Input label={t.common.email} type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <Input label={t.common.country} value={cCountry} onChange={(e) => setCCountry(e.target.value)} />
            <Input label="Industry" value={cIndustry} onChange={(e) => setCIndustry(e.target.value)} />
            <Select label={t.common.currency} value={cCurrency} onChange={(e) => setCCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="SGD">SGD</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setClientOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={proposalOpen} onOpenChange={setProposalOpen} title={t.crm.newProposal}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addProposal({
              title: pTitle.trim(),
              leadId: pLeadId || undefined,
              amountMinor: toMinorUnits(Number(pAmount) || 0, pCurrency),
              currency: pCurrency,
              status: 'draft',
              validUntil: '2027-02-28',
              scopeSummary: pScope.trim(),
            });
            setPTitle(''); setPScope('');
            setProposalOpen(false);
          }}
        >
          <Input label="Proposal Title" value={pTitle} onChange={(e) => setPTitle(e.target.value)} required />
          <Select label="Linked Lead (optional)" value={pLeadId} onChange={(e) => setPLeadId(e.target.value)}>
            <option value="">None</option>
            {state.leads.map((l) => (
              <option key={l.id} value={l.id}>{l.title} ({l.companyName})</option>
            ))}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label={t.common.amount} type="number" value={pAmount} onChange={(e) => setPAmount(e.target.value)} required />
            <Select label={t.common.currency} value={pCurrency} onChange={(e) => setPCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="SGD">SGD</option>
              <option value="EUR">EUR</option>
            </Select>
          </div>
          <Textarea label="Scope Summary" rows={3} value={pScope} onChange={(e) => setPScope(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setProposalOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={serviceOpen} onOpenChange={setServiceOpen} title={t.crm.newService}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addService({
              name: sName.trim(),
              category: sCategory.trim(),
              basePriceMinor: toMinorUnits(Number(sPrice) || 0, sCurrency),
              currency: sCurrency,
              billingModel: 'fixed',
              description: sDesc.trim(),
            });
            setSName(''); setSDesc('');
            setServiceOpen(false);
          }}
        >
          <Input label="Service Name" value={sName} onChange={(e) => setSName(e.target.value)} required />
          <Input label="Category" value={sCategory} onChange={(e) => setSCategory(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Baseline Price" type="number" value={sPrice} onChange={(e) => setSPrice(e.target.value)} required />
            <Select label={t.common.currency} value={sCurrency} onChange={(e) => setSCurrency(e.target.value as CurrencyCode)}>
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
              <option value="SGD">SGD</option>
            </Select>
          </div>
          <Textarea label="Description" rows={3} value={sDesc} onChange={(e) => setSDesc(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setServiceOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
