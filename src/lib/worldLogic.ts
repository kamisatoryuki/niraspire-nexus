import type { WorldAbility, WorldSimulationRun, WorldSystem } from '../types/nexus';

export interface ConsistencyReport {
  consistent: boolean;
  contradictions: string[];
  warnings: string[];
}

/**
 * Evaluates internal logical consistency of a fictional world system.
 * Detects energy/resource conservation violations, unconstrained abilities, and missing axioms.
 */
export function analyzeWorldConsistency(world: WorldSystem): ConsistencyReport {
  const contradictions: string[] = [];
  const warnings: string[] = [];

  const conservationAxiom = world.axioms.find((a) => a.category === 'conservation');
  const resourceMap = new Map(world.resources.map((r) => [r.id, r]));

  if (world.axioms.length === 0) {
    warnings.push('No foundational axioms defined; abilities cannot be verified against world laws.');
  }

  for (const res of world.resources) {
    if (res.maxCapacity <= 0) {
      contradictions.push(`Resource "${res.name}" has non-positive max capacity (${res.maxCapacity}).`);
    }
    if (res.renewableRatePerTick < 0) {
      contradictions.push(`Resource "${res.name}" has negative regeneration rate (${res.renewableRatePerTick}).`);
    }
    if (res.renewableRatePerTick > res.maxCapacity) {
      warnings.push(
        `Resource "${res.name}" regenerates (${res.renewableRatePerTick}/tick) faster than its max capacity (${res.maxCapacity}).`
      );
    }
  }

  for (const ab of world.abilities) {
    const res = resourceMap.get(ab.resourceId);
    if (!res) {
      contradictions.push(`Ability "${ab.name}" references undefined resource ID "${ab.resourceId}".`);
      continue;
    }
    if (conservationAxiom && ab.requiresFreeResource) {
      contradictions.push(
        `Contradiction: Ability "${ab.name}" claims zero-cost / free creation, violating conservation axiom "${conservationAxiom.statement}".`
      );
    }
    if (ab.cost < 0) {
      contradictions.push(`Ability "${ab.name}" has negative resource cost (${ab.cost}).`);
    }
    if (ab.cost > res.maxCapacity) {
      contradictions.push(
        `Ability "${ab.name}" costs ${ab.cost} ${res.unit}, exceeding "${res.name}" maximum capacity (${res.maxCapacity} ${res.unit}).`
      );
    }
    if (ab.cost === 0 && ab.cooldownTicks === 0 && !ab.requiresFreeResource) {
      warnings.push(
        `Ability "${ab.name}" has zero cost and zero cooldown, risking unbounded power escalation.`
      );
    }
  }

  return {
    consistent: contradictions.length === 0,
    contradictions,
    warnings,
  };
}

export function runWorldSimulation(
  world: WorldSystem,
  ability: WorldAbility,
  ticks: number
): WorldSimulationRun {
  const safeTicks = Math.max(1, Math.min(20, ticks));
  const resource = world.resources.find((r) => r.id === ability.resourceId);
  const report = analyzeWorldConsistency(world);
  const log: string[] = [];

  if (!resource) {
    return {
      id: `sim_${Date.now()}`,
      abilityName: ability.name,
      ticks: safeTicks,
      startingResource: 0,
      endingResource: 0,
      contradictions: [`Missing resource "${ability.resourceId}" for ability "${ability.name}".`],
      consistent: false,
      log: ['Simulation aborted: target resource not defined.'],
      ranAt: new Date().toISOString(),
    };
  }

  let current = resource.maxCapacity;
  const startingResource = current;
  let cooldownRemaining = 0;

  for (let t = 1; t <= safeTicks; t++) {
    if (cooldownRemaining > 0) {
      cooldownRemaining -= 1;
      current = Math.min(resource.maxCapacity, current + resource.renewableRatePerTick);
      log.push(`Tick ${t}: Cooldown active. ${resource.name} regenerated to ${current} ${resource.unit}.`);
    } else if (ability.requiresFreeResource) {
      log.push(`Tick ${t}: ${ability.name} invoked with free-resource flag — axiom conflict logged.`);
      current = Math.min(resource.maxCapacity, current + resource.renewableRatePerTick);
    } else if (current >= ability.cost) {
      current -= ability.cost;
      cooldownRemaining = ability.cooldownTicks;
      log.push(`Tick ${t}: Cast ${ability.name} (-${ability.cost} ${resource.unit}). Remaining: ${current}.`);
      current = Math.min(resource.maxCapacity, current + resource.renewableRatePerTick);
    } else {
      current = Math.min(resource.maxCapacity, current + resource.renewableRatePerTick);
      log.push(`Tick ${t}: Insufficient ${resource.name} (need ${ability.cost}). Recovered to ${current}.`);
    }
  }

  return {
    id: `sim_${Date.now()}`,
    abilityName: ability.name,
    ticks: safeTicks,
    startingResource,
    endingResource: current,
    contradictions: report.contradictions,
    consistent: report.consistent,
    log,
    ranAt: new Date().toISOString(),
  };
}
