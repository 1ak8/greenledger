import type { Baseline, Company, Simulation } from './types'

export interface EsgPillar {
  key: 'E' | 'S' | 'G'
  name: string
  score: number | null
  band: string
  basis: string
}

export interface EsgSnapshot {
  pillars: EsgPillar[]
  overall: number | null
  band: string
  /** True once any Social field has been filled in the profile. */
  socialDeclared: boolean
  /** True once any Governance toggle has been set in the profile. */
  governanceDeclared: boolean
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

export function bandOf(score: number): string {
  if (score >= 75) return 'Leader'
  if (score >= 60) return 'Strong'
  if (score >= 45) return 'Developing'
  return 'Needs attention'
}

/**
 * Environment is computed from the carbon baseline (never self-declared).
 * Social and Governance come from the profile and are self-declared.
 */
export function computeEsg(
  company: Company | null,
  baseline: Baseline | null,
): EsgSnapshot {
  const esg = company?.esg ?? {}

  let eScore: number | null = null
  if (baseline && baseline.sectorMedian > 0) {
    const ratio = baseline.carbonIntensity / baseline.sectorMedian
    eScore = Math.round(clamp(100 - Math.max(0, ratio - 0.8) * 100, 0, 100))
  }

  const socialDeclared =
    typeof esg.womenWorkforce === 'number' ||
    typeof esg.safetyIncidents === 'number' ||
    typeof esg.localSourcing === 'number'
  const sScore = socialDeclared
    ? Math.round(
        clamp((esg.womenWorkforce ?? 0) * 1.6, 0, 40) +
          clamp(40 - (esg.safetyIncidents ?? 0) * 10, 0, 40) +
          clamp((esg.localSourcing ?? 0) * 0.4, 0, 20),
      )
    : null

  const flags = [
    esg.esgPolicy,
    esg.antiCorruption,
    esg.grievance,
    esg.boardClimate,
  ]
  const governanceDeclared = flags.some((f) => typeof f === 'boolean')
  const gScore = governanceDeclared
    ? Math.round((flags.filter(Boolean).length / flags.length) * 100)
    : null

  const pillars: EsgPillar[] = [
    {
      key: 'E',
      name: 'Environment',
      score: eScore,
      band: eScore === null ? 'Not available' : bandOf(eScore),
      basis: 'Computed from carbon intensity vs the sector median',
    },
    {
      key: 'S',
      name: 'Social',
      score: sScore,
      band: sScore === null ? 'Not declared' : bandOf(sScore),
      basis: 'Self-declared: workforce, safety, local sourcing',
    },
    {
      key: 'G',
      name: 'Governance',
      score: gScore,
      band: gScore === null ? 'Not declared' : bandOf(gScore),
      basis: 'Self-declared: policies, grievance, board oversight',
    },
  ]

  const scored = pillars
    .map((p) => p.score)
    .filter((n): n is number => typeof n === 'number')
  const overall = scored.length
    ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)
    : null

  return {
    pillars,
    overall,
    band: overall === null ? 'Not available' : bandOf(overall),
    socialDeclared,
    governanceDeclared,
  }
}

/** Share of baseline emissions the latest plan abates, 0 when unknown. */
export function abatementCoverage(
  baseline: Baseline | null,
  latest: Simulation | null,
): number | null {
  if (!baseline || !latest || baseline.totalEmissions <= 0) return null
  return (latest.totalAbatement / baseline.totalEmissions) * 100
}
