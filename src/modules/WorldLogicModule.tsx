import React, { useState } from 'react';
import { Play, Plus } from 'lucide-react';
import { useNexus } from '../context/NexusContext';
import { analyzeWorldConsistency, runWorldSimulation } from '../lib/worldLogic';
import { Button, Input, Modal, PageHeader, Select, StatusText, Surface, Textarea } from '../components/ui';

export function WorldLogicModule() {
  const { t, state, addWorld, updateWorld } = useNexus();
  const [selectedId, setSelectedId] = useState(state.worlds[0]?.id || '');
  const [worldOpen, setWorldOpen] = useState(false);
  const [axiomText, setAxiomText] = useState('');
  const [abName, setAbName] = useState('');
  const [abCost, setAbCost] = useState('25');
  const [abFree, setAbFree] = useState(false);
  const [simAbilityId, setSimAbilityId] = useState('');
  const [simTicks, setSimTicks] = useState('5');

  const [wName, setWName] = useState('');
  const [wGenre, setWGenre] = useState('Hard Sci-Fi');
  const [wDesc, setWDesc] = useState('');

  const world = state.worlds.find((w) => w.id === selectedId) || state.worlds[0];
  const report = world ? analyzeWorldConsistency(world) : null;

  const handleRunSim = () => {
    if (!world) return;
    const ability = world.abilities.find((a) => a.id === simAbilityId) || world.abilities[0];
    if (!ability) return;
    const run = runWorldSimulation(world, ability, Number(simTicks) || 5);
    updateWorld(world.id, (w) => ({ ...w, simulations: [run, ...w.simulations].slice(0, 10) }));
  };

  return (
    <div>
      <PageHeader
        title={t.nav.modules.world_logic.title}
        description={t.worldLogic.isolationNotice}
        actions={
          <Button variant="primary" size="sm" onClick={() => setWorldOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            {t.worldLogic.newWorld}
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {state.worlds.map((w) => (
          <Button
            key={w.id}
            variant={world?.id === w.id ? 'navy' : 'secondary'}
            size="sm"
            onClick={() => setSelectedId(w.id)}
          >
            {w.name}
          </Button>
        ))}
      </div>

      {world && report && (
        <div className="space-y-5">
          {/* Consistency Report */}
          <Surface
            title={t.worldLogic.consistencyReport}
            subtitle={`${world.genre} — ${world.description}`}
            action={
              <StatusText tone={report.consistent ? 'positive' : 'danger'}>
                {report.consistent
                  ? t.worldLogic.consistent
                  : report.contradictions.length === 1
                  ? '1 Contradiction Detected'
                  : `${report.contradictions.length} ${t.worldLogic.contradictionsFound}`}
              </StatusText>
            }
          >
            {report.contradictions.length > 0 ? (
              <ul className="space-y-1.5 text-xs text-[#B91C1C] list-disc list-inside">
                {report.contradictions.map((c, idx) => <li key={idx}>{c}</li>)}
              </ul>
            ) : (
              <p className="text-xs text-[#15803D]">
                All defined abilities satisfy resource capacities and foundational axioms.
              </p>
            )}
            {report.warnings.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-[#B45309] list-disc list-inside">
                {report.warnings.map((w, idx) => <li key={idx}>{w}</li>)}
              </ul>
            )}
          </Surface>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Axioms & Resources */}
            <Surface title={t.worldLogic.axioms}>
              <ul className="space-y-2 text-xs text-[#334155] mb-4">
                {world.axioms.map((a) => (
                  <li key={a.id} className="pb-2 border-b border-[#F1F5F9]">
                    <span className="font-mono text-[#64748B] capitalize">{a.category}:</span> {a.statement}
                  </li>
                ))}
              </ul>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!axiomText.trim()) return;
                  updateWorld(world.id, (w) => ({
                    ...w,
                    axioms: [
                      ...w.axioms,
                      { id: `ax_${Date.now()}`, statement: axiomText.trim(), category: 'conservation' },
                    ],
                  }));
                  setAxiomText('');
                }}
              >
                <input
                  value={axiomText}
                  onChange={(e) => setAxiomText(e.target.value)}
                  placeholder="Add conservation or causality axiom..."
                  className="flex-1 rounded-md border border-[#CBD5E1] px-3 py-1.5 text-xs"
                />
                <Button type="submit" variant="secondary" size="sm">{t.worldLogic.addAxiom}</Button>
              </form>
            </Surface>

            {/* Abilities */}
            <Surface title={t.worldLogic.abilities}>
              <ul className="space-y-2 text-xs text-[#334155] mb-4">
                {world.abilities.map((ab) => {
                  const res = world.resources.find((r) => r.id === ab.resourceId);
                  return (
                    <li key={ab.id} className="pb-2 border-b border-[#F1F5F9] flex justify-between gap-2">
                      <div>
                        <p className="font-medium text-[#0F172A]">{ab.name}</p>
                        <p className="text-[#64748B]">
                          Cost: {ab.cost} {res?.unit || ''} · Cooldown: {ab.cooldownTicks} {ab.cooldownTicks === 1 ? 'tick' : 'ticks'}
                        </p>
                      </div>
                      {ab.requiresFreeResource && <StatusText tone="danger">Free-resource violation</StatusText>}
                    </li>
                  );
                })}
              </ul>
              <form
                className="space-y-2 pt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!abName.trim() || !world.resources[0]) return;
                  updateWorld(world.id, (w) => ({
                    ...w,
                    abilities: [
                      ...w.abilities,
                      {
                        id: `ab_${Date.now()}`,
                        name: abName.trim(),
                        resourceId: w.resources[0].id,
                        cost: Number(abCost) || 0,
                        cooldownTicks: 1,
                        effect: 'Experimental constraint-tested ability.',
                        requiresFreeResource: abFree,
                      },
                    ],
                  }));
                  setAbName(''); setAbFree(false);
                }}
              >
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={abName}
                    onChange={(e) => setAbName(e.target.value)}
                    placeholder="Ability name"
                    className="col-span-2 rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    value={abCost}
                    onChange={(e) => setAbCost(e.target.value)}
                    placeholder="Cost"
                    className="rounded-md border border-[#CBD5E1] px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-[#475569]">
                    <input type="checkbox" checked={abFree} onChange={(e) => setAbFree(e.target.checked)} />
                    Claims zero-cost / free energy
                  </label>
                  <Button type="submit" variant="secondary" size="sm">{t.worldLogic.addAbility}</Button>
                </div>
              </form>
            </Surface>
          </div>

          {/* Simulator */}
          <Surface
            title={t.worldLogic.simulator}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select ability to simulate"
                  value={simAbilityId || world.abilities[0]?.id || ''}
                  onChange={(e) => setSimAbilityId(e.target.value)}
                  className="text-xs border border-[#CBD5E1] rounded px-2 py-1.5 bg-white max-w-[200px]"
                >
                  {world.abilities.map((ab) => <option key={ab.id} value={ab.id}>{ab.name}</option>)}
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={simTicks}
                  onChange={(e) => setSimTicks(e.target.value)}
                  aria-label="Simulation ticks"
                  className="w-16 text-xs border border-[#CBD5E1] rounded px-2 py-1.5 font-mono tabular-nums"
                />
                <Button variant="primary" size="sm" onClick={handleRunSim}>
                  <Play className="w-3.5 h-3.5" />
                  {t.worldLogic.runSimulation}
                </Button>
              </div>
            }
          >
            {world.simulations.length === 0 ? (
              <p className="text-xs text-[#64748B]">Run a tick simulation to observe resource depletion, cooldowns, and axiom violations.</p>
            ) : (
              <div className="space-y-4">
                {world.simulations.map((sim) => (
                  <div key={sim.id} className="border border-[#E2E8F0] rounded-md p-3 bg-[#F8FAFC]">
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-medium text-[#0F172A]">
                        {sim.abilityName} · {sim.ticks} ticks · {sim.startingResource} → {sim.endingResource}
                      </span>
                      <StatusText tone={sim.consistent ? 'positive' : 'danger'}>
                        {sim.consistent ? 'Consistent' : 'Conflict Detected'}
                      </StatusText>
                    </div>
                    <ul className="font-mono text-[11px] text-[#475569] space-y-0.5">
                      {sim.log.map((line, i) => <li key={i}>{line}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Surface>
        </div>
      )}

      <Modal open={worldOpen} onOpenChange={setWorldOpen} title={t.worldLogic.newWorld}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addWorld({
              name: wName.trim(),
              genre: wGenre.trim(),
              description: wDesc.trim(),
              axioms: [{ id: 'ax_init', statement: 'Energy cannot be created from nothing.', category: 'conservation' }],
              resources: [{ id: 'res_init', name: 'Core Reserve', unit: 'EU', maxCapacity: 100, renewableRatePerTick: 10 }],
              abilities: [],
              simulations: [],
            });
            setWName(''); setWDesc('');
            setWorldOpen(false);
          }}
        >
          <Input label="World Name" value={wName} onChange={(e) => setWName(e.target.value)} required />
          <Select label="Genre" value={wGenre} onChange={(e) => setWGenre(e.target.value)}>
            <option value="Hard Sci-Fi">Hard Sci-Fi</option>
            <option value="Systems Fantasy">Systems Fantasy</option>
            <option value="Speculative Solarpunk">Speculative Solarpunk</option>
          </Select>
          <Textarea label="Description" rows={3} value={wDesc} onChange={(e) => setWDesc(e.target.value)} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setWorldOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit" variant="primary">{t.common.create}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
