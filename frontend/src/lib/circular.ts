import type { Company } from './types'

/**
 * Circular economy engine.
 *
 * Deterministic and derived from the company's sector + annual output, so the
 * prototype always shows a full picture without extra data entry. Every rupee
 * and tonne figure is indicative and labelled as such; it never silently
 * changes the carbon baseline or the optimiser portfolio.
 */

export interface CircularMaterial {
  label: string
  valuePerTonne: number // indicative market value, INR per tonne
  co2SavedPerTonne: number // tCO2e avoided per tonne kept in the loop
}

const MATERIALS: Record<string, CircularMaterial> = {
  steel_scrap: { label: 'Steel scrap', valuePerTonne: 32000, co2SavedPerTonne: 1.6 },
  mill_scale: { label: 'Mill scale', valuePerTonne: 4500, co2SavedPerTonne: 1.1 },
  bf_slag: { label: 'Blast furnace slag', valuePerTonne: 1200, co2SavedPerTonne: 0.85 },
  fly_ash: { label: 'Fly ash', valuePerTonne: 900, co2SavedPerTonne: 0.75 },
  kiln_dust: { label: 'Cement kiln dust', valuePerTonne: 700, co2SavedPerTonne: 0.5 },
  foundry_sand: { label: 'Waste foundry sand', valuePerTonne: 600, co2SavedPerTonne: 0.3 },
  cloth_offcut: { label: 'Textile offcuts', valuePerTonne: 8000, co2SavedPerTonne: 1.2 },
  plastic_scrap: { label: 'Plastic scrap', valuePerTonne: 15000, co2SavedPerTonne: 1.0 },
  paper_scrap: { label: 'Paper scrap', valuePerTonne: 12000, co2SavedPerTonne: 0.9 },
  biomass_ash: { label: 'Biomass ash', valuePerTonne: 700, co2SavedPerTonne: 0.4 },
  spent_catalyst: { label: 'Spent catalyst', valuePerTonne: 6000, co2SavedPerTonne: 0.6 },
  waste_oil: { label: 'Waste oil', valuePerTonne: 9000, co2SavedPerTonne: 1.4 },
  scrap_metal: { label: 'Mixed metal scrap', valuePerTonne: 26000, co2SavedPerTonne: 1.3 },
}

interface ScrapOutput {
  material: keyof typeof MATERIALS
  kgPerTonne: number
  internalReusePct: number
  internalReuseTargetPct: number
}

interface RawInput {
  material: keyof typeof MATERIALS
  kgPerTonne: number
  virginCostPerTonne: number
  recoveredCostPerTonne: number
}

interface SectorDef {
  scrapOutputs: ScrapOutput[]
  rawInputs: RawInput[]
}

const SECTORS: Record<string, SectorDef> = {
  steel: {
    scrapOutputs: [
      { material: 'steel_scrap', kgPerTonne: 110, internalReusePct: 55, internalReuseTargetPct: 90 },
      { material: 'bf_slag', kgPerTonne: 250, internalReusePct: 30, internalReuseTargetPct: 75 },
      { material: 'mill_scale', kgPerTonne: 30, internalReusePct: 40, internalReuseTargetPct: 80 },
      { material: 'fly_ash', kgPerTonne: 15, internalReusePct: 10, internalReuseTargetPct: 60 },
    ],
    rawInputs: [
      { material: 'steel_scrap', kgPerTonne: 200, virginCostPerTonne: 48000, recoveredCostPerTonne: 36000 },
    ],
  },
  cement: {
    scrapOutputs: [
      { material: 'kiln_dust', kgPerTonne: 60, internalReusePct: 20, internalReuseTargetPct: 70 },
    ],
    rawInputs: [
      { material: 'fly_ash', kgPerTonne: 150, virginCostPerTonne: 2600, recoveredCostPerTonne: 900 },
      { material: 'bf_slag', kgPerTonne: 90, virginCostPerTonne: 3600, recoveredCostPerTonne: 1200 },
    ],
  },
  textile: {
    scrapOutputs: [
      { material: 'cloth_offcut', kgPerTonne: 90, internalReusePct: 35, internalReuseTargetPct: 85 },
      { material: 'plastic_scrap', kgPerTonne: 15, internalReusePct: 25, internalReuseTargetPct: 70 },
    ],
    rawInputs: [
      { material: 'cloth_offcut', kgPerTonne: 120, virginCostPerTonne: 18000, recoveredCostPerTonne: 8000 },
    ],
  },
  chemical: {
    scrapOutputs: [
      { material: 'plastic_scrap', kgPerTonne: 30, internalReusePct: 25, internalReuseTargetPct: 70 },
      { material: 'waste_oil', kgPerTonne: 20, internalReusePct: 30, internalReuseTargetPct: 75 },
      { material: 'spent_catalyst', kgPerTonne: 8, internalReusePct: 20, internalReuseTargetPct: 65 },
    ],
    rawInputs: [
      { material: 'plastic_scrap', kgPerTonne: 90, virginCostPerTonne: 22000, recoveredCostPerTonne: 15000 },
    ],
  },
  'auto-component': {
    scrapOutputs: [
      { material: 'steel_scrap', kgPerTonne: 150, internalReusePct: 60, internalReuseTargetPct: 92 },
      { material: 'plastic_scrap', kgPerTonne: 25, internalReusePct: 30, internalReuseTargetPct: 75 },
      { material: 'scrap_metal', kgPerTonne: 20, internalReusePct: 40, internalReuseTargetPct: 85 },
    ],
    rawInputs: [
      { material: 'steel_scrap', kgPerTonne: 220, virginCostPerTonne: 48000, recoveredCostPerTonne: 36000 },
    ],
  },
  foundry: {
    scrapOutputs: [
      { material: 'foundry_sand', kgPerTonne: 400, internalReusePct: 25, internalReuseTargetPct: 80 },
      { material: 'steel_scrap', kgPerTonne: 60, internalReusePct: 50, internalReuseTargetPct: 90 },
      { material: 'fly_ash', kgPerTonne: 20, internalReusePct: 10, internalReuseTargetPct: 60 },
    ],
    rawInputs: [
      { material: 'steel_scrap', kgPerTonne: 180, virginCostPerTonne: 48000, recoveredCostPerTonne: 36000 },
    ],
  },
  paper: {
    scrapOutputs: [
      { material: 'paper_scrap', kgPerTonne: 120, internalReusePct: 45, internalReuseTargetPct: 90 },
      { material: 'biomass_ash', kgPerTonne: 80, internalReusePct: 15, internalReuseTargetPct: 65 },
    ],
    rawInputs: [
      { material: 'paper_scrap', kgPerTonne: 200, virginCostPerTonne: 16000, recoveredCostPerTonne: 12000 },
    ],
  },
  other: {
    scrapOutputs: [
      { material: 'plastic_scrap', kgPerTonne: 30, internalReusePct: 25, internalReuseTargetPct: 70 },
      { material: 'scrap_metal', kgPerTonne: 25, internalReusePct: 40, internalReuseTargetPct: 80 },
    ],
    rawInputs: [
      { material: 'plastic_scrap', kgPerTonne: 80, virginCostPerTonne: 22000, recoveredCostPerTonne: 15000 },
    ],
  },
}

interface BuyerFactory {
  name: string
  sector: string
  state: string
  materials: string[]
}

/** Sample exchange network. Deterministic; stands in for a live marketplace. */
const BUYER_FACTORIES: BuyerFactory[] = [
  { name: 'Bharat Foundry Works', sector: 'foundry', state: 'Chhattisgarh', materials: ['steel_scrap', 'scrap_metal', 'foundry_sand'] },
  { name: 'Jindal Cement Blending', sector: 'cement', state: 'Madhya Pradesh', materials: ['fly_ash', 'bf_slag', 'kiln_dust'] },
  { name: 'Sunrise Auto Components', sector: 'auto-component', state: 'Maharashtra', materials: ['steel_scrap', 'plastic_scrap', 'scrap_metal'] },
  { name: 'Deccan Paper Mills', sector: 'paper', state: 'Tamil Nadu', materials: ['paper_scrap', 'biomass_ash'] },
  { name: 'Nova Textiles', sector: 'textile', state: 'Gujarat', materials: ['cloth_offcut', 'plastic_scrap'] },
  { name: 'Urja Bio Fuels', sector: 'other', state: 'Maharashtra', materials: ['biomass_ash', 'waste_oil'] },
  { name: 'Steel Recyclers India', sector: 'steel', state: 'Chhattisgarh', materials: ['steel_scrap', 'scrap_metal', 'mill_scale'] },
  { name: 'Polycycle Industries', sector: 'chemical', state: 'Gujarat', materials: ['plastic_scrap', 'waste_oil', 'spent_catalyst'] },
  { name: 'Green Build Materials', sector: 'cement', state: 'Rajasthan', materials: ['fly_ash', 'bf_slag'] },
  { name: 'Metal Cast Co', sector: 'foundry', state: 'Jharkhand', materials: ['steel_scrap', 'scrap_metal'] },
]

interface Supplier {
  name: string
  material: string
  state: string
  pricePerTonne: number
}

/** Sample recovered-material suppliers. */
const SUPPLIERS: Supplier[] = [
  { name: 'Raipur Scrap Traders', material: 'steel_scrap', state: 'Chhattisgarh', pricePerTonne: 30500 },
  { name: 'Shakti Metal Recycling', material: 'steel_scrap', state: 'Maharashtra', pricePerTonne: 32000 },
  { name: 'NTPC By-products', material: 'fly_ash', state: 'Chhattisgarh', pricePerTonne: 850 },
  { name: 'Adani Power Ash', material: 'fly_ash', state: 'Gujarat', pricePerTonne: 900 },
  { name: 'Tata Steel By-products', material: 'bf_slag', state: 'Jharkhand', pricePerTonne: 1150 },
  { name: 'Polycycle Industries', material: 'plastic_scrap', state: 'Gujarat', pricePerTonne: 14500 },
  { name: 'Deccan Waste Paper', material: 'paper_scrap', state: 'Tamil Nadu', pricePerTonne: 11500 },
  { name: 'Surat Textile Waste', material: 'cloth_offcut', state: 'Gujarat', pricePerTonne: 7800 },
  { name: 'Safe Oil Recyclers', material: 'waste_oil', state: 'Maharashtra', pricePerTonne: 8800 },
  { name: 'Metal Cast Co', material: 'scrap_metal', state: 'Jharkhand', pricePerTonne: 25000 },
]

export interface ReuseStream {
  material: string
  label: string
  tonnes: number
  currentPct: number
  targetPct: number
  gapTonnes: number
  surplusTonnes: number
  savings: number
  co2: number
  surplusValue: number
  surplusCo2: number
}

export interface BuyerRow {
  name: string
  sector: string
  state: string
  materials: string[]
  distanceTag: string
}

export interface BuyItem {
  material: string
  label: string
  tonnes: number
  virginCostPerTonne: number
  recoveredCostPerTonne: number
  savings: number
  co2: number
  bestSupplier: Supplier | null
}

export interface CircularAnalysis {
  sector: string
  hasData: boolean
  loop: {
    currentPct: number
    potentialPct: number
    totalScrapTonnes: number
    reusedTonnes: number
    targetReusedTonnes: number
    surplusTonnes: number
    lostTonnes: number
  }
  reuse: {
    streams: ReuseStream[]
    totalSavings: number
    totalCo2: number
    totalGapTonnes: number
  }
  sell: {
    surplus: ReuseStream[]
    buyers: BuyerRow[]
    totalValue: number
    totalCo2: number
    totalTonnes: number
  }
  buy: {
    items: BuyItem[]
    totalSavings: number
    totalCo2: number
    totalTonnes: number
  }
}

const r0 = (n: number) => Math.round(n)

function buyersFor(
  material: string,
  ownSector: string,
  ownState: string,
): BuyerRow[] {
  const all = BUYER_FACTORIES.filter(
    (f) => f.sector !== ownSector && f.materials.includes(material),
  )
  const ordered = [...all].sort(
    (a, b) =>
      Number(b.state === ownState) - Number(a.state === ownState) ||
      a.name.localeCompare(b.name),
  )
  return ordered.slice(0, 3).map((f) => ({
    name: f.name,
    sector: f.sector,
    state: f.state,
    materials: f.materials,
    distanceTag: f.state === ownState ? 'Same state' : 'Other state',
  }))
}

function bestSupplier(material: string, state: string): Supplier | null {
  const list = SUPPLIERS.filter((s) => s.material === material)
  if (list.length === 0) return null
  return (
    list.slice().sort((a, b) => {
      const aSame = a.state === state ? 0 : 1
      const bSame = b.state === state ? 0 : 1
      return aSame - bSame || a.pricePerTonne - b.pricePerTonne
    })[0] ?? null
  )
}

export function computeCircular(company: Company | null): CircularAnalysis {
  const sector = company?.sector ?? 'other'
  const def = SECTORS[sector] || SECTORS.other
  const production = company?.annualProduction ?? 0
  const ownState = company?.state ?? ''

  const streams: ReuseStream[] = def.scrapOutputs.map((o) => {
    const m = MATERIALS[o.material]
    const tonnes = (o.kgPerTonne / 1000) * production
    const reusePct = Math.min(100, Math.max(0, o.internalReusePct))
    const targetPct = Math.min(100, Math.max(reusePct, o.internalReuseTargetPct))
    const gapTonnes = Math.max(0, tonnes * ((targetPct - reusePct) / 100))
    // Only material left after the in-house reuse target can be exchanged, and
    // only if another factory in the network can actually use it. This keeps
    // the sell panel additive with the reuse panel instead of double-counting.
    const hasBuyer = buyersFor(o.material, sector, ownState).length > 0
    const exchangeableTonnes = hasBuyer
      ? Math.max(0, tonnes * ((100 - targetPct) / 100))
      : 0
    return {
      material: o.material,
      label: m.label,
      tonnes: r0(tonnes),
      currentPct: reusePct,
      targetPct,
      gapTonnes: r0(gapTonnes),
      surplusTonnes: r0(exchangeableTonnes),
      savings: r0(gapTonnes * m.valuePerTonne),
      co2: r0(gapTonnes * m.co2SavedPerTonne),
      surplusValue: r0(exchangeableTonnes * m.valuePerTonne),
      surplusCo2: r0(exchangeableTonnes * m.co2SavedPerTonne),
    }
  })

  const totalScrapTonnes = streams.reduce((s, x) => s + x.tonnes, 0)
  const reusedTonnes = streams.reduce(
    (s, x) => s + x.tonnes * (x.currentPct / 100),
    0,
  )
  const targetReusedTonnes = streams.reduce(
    (s, x) => s + x.tonnes * (x.targetPct / 100),
    0,
  )
  const surplusTonnes = streams.reduce((s, x) => s + x.surplusTonnes, 0)

  const surplusStreams = streams.filter((x) => x.surplusTonnes > 0)

  const currentPct =
    totalScrapTonnes > 0 ? Math.round((reusedTonnes / totalScrapTonnes) * 100) : 0
  const potentialPct =
    totalScrapTonnes > 0
      ? Math.min(
          100,
          Math.round(
            ((targetReusedTonnes + surplusTonnes) / totalScrapTonnes) * 100,
          ),
        )
      : 0

  const buyers: BuyerRow[] = []
  const seen = new Set<string>()
  for (const st of surplusStreams) {
    for (const b of buyersFor(st.material, sector, ownState)) {
      const key = `${b.name}`
      if (seen.has(key)) continue
      seen.add(key)
      buyers.push(b)
      if (buyers.length >= 4) break
    }
    if (buyers.length >= 4) break
  }

  const buyItems: BuyItem[] = def.rawInputs.map((ri) => {
    const m = MATERIALS[ri.material]
    const tonnes = (ri.kgPerTonne / 1000) * production
    const savings = Math.max(
      0,
      tonnes * (ri.virginCostPerTonne - ri.recoveredCostPerTonne),
    )
    return {
      material: ri.material,
      label: m.label,
      tonnes: r0(tonnes),
      virginCostPerTonne: ri.virginCostPerTonne,
      recoveredCostPerTonne: ri.recoveredCostPerTonne,
      savings: r0(savings),
      co2: r0(tonnes * m.co2SavedPerTonne),
      bestSupplier: bestSupplier(ri.material, company?.state ?? ''),
    }
  })

  return {
    sector,
    hasData: production > 0,
    loop: {
      currentPct,
      potentialPct,
      totalScrapTonnes: r0(totalScrapTonnes),
      reusedTonnes: r0(reusedTonnes),
      targetReusedTonnes: r0(targetReusedTonnes),
      surplusTonnes: r0(surplusTonnes),
      lostTonnes: r0(
        Math.max(0, totalScrapTonnes - targetReusedTonnes - surplusTonnes),
      ),
    },
    reuse: {
      streams,
      totalSavings: streams.reduce((s, x) => s + x.savings, 0),
      totalCo2: streams.reduce((s, x) => s + x.co2, 0),
      totalGapTonnes: streams.reduce((s, x) => s + x.gapTonnes, 0),
    },
    sell: {
      surplus: surplusStreams,
      buyers,
      totalValue: surplusStreams.reduce((s, x) => s + x.surplusValue, 0),
      totalCo2: surplusStreams.reduce((s, x) => s + x.surplusCo2, 0),
      totalTonnes: r0(surplusStreams.reduce((s, x) => s + x.surplusTonnes, 0)),
    },
    buy: {
      items: buyItems,
      totalSavings: buyItems.reduce((s, x) => s + x.savings, 0),
      totalCo2: buyItems.reduce((s, x) => s + x.co2, 0),
      totalTonnes: buyItems.reduce((s, x) => s + x.tonnes, 0),
    },
  }
}

export const SECTOR_LABEL_MAP: Record<string, string> = {
  steel: 'Steel',
  cement: 'Cement',
  textile: 'Textile',
  chemical: 'Chemicals',
  'auto-component': 'Auto components',
  foundry: 'Foundry',
  paper: 'Paper & pulp',
  other: 'Manufacturing',
}
