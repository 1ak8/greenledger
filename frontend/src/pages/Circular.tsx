import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowRightLeft,
  Factory,
  Leaf,
  MapPin,
  Recycle,
  RotateCw,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react'
import { PageHeader, Panel, Stat, Bar, Badge, Empty } from '../components/ui'
import { inr, tonnes } from '../lib/format'
import {
  computeCircular,
  SECTOR_LABEL_MAP,
  type BuyerRow,
} from '../lib/circular'
import { useSession } from '../lib/session'

const sectorLabel = (s: string) => SECTOR_LABEL_MAP[s] ?? s

export function Circular() {
  const { company, loadDemo } = useSession()
  const analysis = computeCircular(company)

  if (!company) {
    return (
      <>
        <PageHeader title="Circular economy" />
        <Panel>
          <Empty
            title="No workspace loaded"
            body="Load a factory profile to see circular-loop opportunities."
            icon={<Recycle size={19} strokeWidth={1.8} />}
            action={
              <button onClick={() => loadDemo()} className="btn btn-primary">
                Load demo workspace
              </button>
            }
          />
        </Panel>
      </>
    )
  }

  const { loop, reuse, sell, buy } = analysis
  const totalOpportunity =
    reuse.totalSavings + buy.totalSavings + sell.totalValue

  return (
    <>
      <PageHeader
        title="Circular economy"
        description="Keep material in the loop before it becomes waste. Reuse your own scrap first, sell what you cannot use, and buy recovered material instead of new material."
        meta={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pill">
              <Factory size={12} className="text-[#64748b]" />
              {sectorLabel(analysis.sector)}
            </span>
            <span className="pill">
              <Recycle size={12} className="text-[#64748b]" />
              Derived from output · {tonnes(company.annualProduction)} t/yr
            </span>
            <span className="pill">Indicative values</span>
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-3.5 min-[440px]:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Circular loop"
          value={`${loop.currentPct}%`}
          unit={`→ ${loop.potentialPct}%`}
          hint={`${tonnes(loop.reusedTonnes)} of ${tonnes(loop.totalScrapTonnes)} t scrap already reused`}
          tone="accent"
          bar={loop.currentPct}
          barTone="jade"
          icon={<RotateCw size={14} />}
        />
        <Stat
          label="Material in the loop"
          value={tonnes(loop.totalScrapTonnes)}
          unit="t / yr"
          hint={`${tonnes(loop.surplusTonnes)} t exchangeable after in-house reuse`}
          tone="muted"
          icon={<Recycle size={14} />}
        />
        <Stat
          label="Savings unlocked"
          value={inr(reuse.totalSavings + buy.totalSavings)}
          unit="/ yr"
          hint="Reusing own scrap + buying recovered inputs"
          tone="positive"
          icon={<TrendingUp size={14} />}
        />
        <Stat
          label="CO2 avoided"
          value={tonnes(reuse.totalCo2 + buy.totalCo2)}
          unit="tCO2e"
          hint="In your own operations, before any exchange"
          tone="positive"
          icon={<Leaf size={14} />}
        />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(330px,1fr)]">
        <div className="min-w-0 space-y-5">
          <Panel
            title="Reuse in your own factory"
            meta={`${tonnes(reuse.totalGapTonnes)} t recoverable`}
            accent
            flush
            footer={
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5b6b82]">
                    Extra savings
                  </div>
                  <div className="num mt-0.5 text-[15px] font-semibold text-jade">
                    {inr(reuse.totalSavings)} / yr
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5b6b82]">
                    CO2 avoided
                  </div>
                  <div className="num mt-0.5 text-[15px] font-semibold text-fg">
                    {tonnes(reuse.totalCo2)} tCO2e
                  </div>
                </div>
                <p className="ml-auto max-w-[42ch] text-[11.5px] leading-relaxed text-[#64748b]">
                  Closing the gap between today&apos;s reuse and the achievable
                  target, using the same scrap you already generate.
                </p>
              </div>
            }
          >
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Scrap stream</th>
                    <th className="text-right">Generated</th>
                    <th className="text-right">Reused now</th>
                    <th className="text-right">Target</th>
                    <th className="text-right">Recoverable</th>
                    <th className="text-right">Savings</th>
                  </tr>
                </thead>
                <tbody>
                  {reuse.streams.map((s) => (
                    <tr key={s.material}>
                      <td className="whitespace-nowrap font-semibold">
                        <span className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-jade" />
                          {s.label}
                        </span>
                      </td>
                      <td className="num whitespace-nowrap text-right text-fg-dim">
                        {tonnes(s.tonnes)} t
                      </td>
                      <td className="num whitespace-nowrap text-right text-fg-dim">
                        {s.currentPct}%
                      </td>
                      <td className="num whitespace-nowrap text-right font-semibold text-fg">
                        {s.targetPct}%
                      </td>
                      <td className="num whitespace-nowrap text-right font-semibold text-fg">
                        {tonnes(s.gapTonnes)} t
                      </td>
                      <td className="num whitespace-nowrap text-right font-semibold text-jade">
                        {inr(s.savings)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="font-semibold">Total</td>
                    <td className="num text-right font-semibold text-fg">
                      {tonnes(loop.totalScrapTonnes)} t
                    </td>
                    <td className="num text-right text-fg-dim">—</td>
                    <td className="num text-right text-fg-dim">—</td>
                    <td className="num text-right font-semibold text-fg">
                      {tonnes(reuse.totalGapTonnes)} t
                    </td>
                    <td className="num text-right font-semibold text-jade">
                      {inr(reuse.totalSavings)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Panel>

          <Panel
            title="Sell your surplus"
            meta={`${tonnes(sell.totalTonnes)} t after in-house reuse`}
            action={
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5b6b82]">
                <ArrowRightLeft size={12} />
                Matched to other factories
              </span>
            }
            flush
          >
            {sell.surplus.length === 0 ? (
              <Empty
                title="No surplus to sell"
                body="All generated scrap is already reused in-house."
                icon={<Recycle size={19} strokeWidth={1.8} />}
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Surplus stream</th>
                        <th className="text-right">Tonnes</th>
                        <th className="text-right">Indicative value</th>
                        <th className="text-right">CO2 avoided</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sell.surplus.map((s) => (
                        <tr key={s.material}>
                          <td className="whitespace-nowrap font-semibold">
                            {s.label}
                          </td>
                          <td className="num whitespace-nowrap text-right text-fg-dim">
                            {tonnes(s.surplusTonnes)} t
                          </td>
                          <td className="num whitespace-nowrap text-right font-semibold text-fg">
                            {inr(s.surplusValue)}
                          </td>
                          <td className="num whitespace-nowrap text-right font-semibold text-jade">
                            {tonnes(s.surplusCo2)} t
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td className="font-semibold">Total</td>
                        <td className="num text-right font-semibold text-fg">
                          {tonnes(sell.totalTonnes)} t
                        </td>
                        <td className="num text-right font-semibold text-fg">
                          {inr(sell.totalValue)}
                        </td>
                        <td className="num text-right font-semibold text-jade">
                          {tonnes(sell.totalCo2)} t
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <div className="border-t border-line bg-[#fbfcfe] px-5 py-4">
                  <p className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#5b6b82]">
                    Factories that can use it
                  </p>
                  <ul className="mt-2.5 divide-y divide-[#eff2f7]">
                    {sell.buyers.map((b: BuyerRow) => (
                      <li
                        key={b.name}
                        className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 first:pt-0 last:pb-0"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-line bg-white text-[#64748b]">
                          <Factory size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-semibold text-fg">
                            {b.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#64748b]">
                            <MapPin size={10} />
                            {b.state} · {sectorLabel(b.sector)} buyer
                          </p>
                        </div>
                        <Badge tone={b.distanceTag === 'Same state' ? 'jade' : 'neutral'}>
                          {b.distanceTag}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          <Panel title="Loop measure" meta="Current vs potential">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5b6b82]">
                Material kept in the loop
              </span>
              <span className="num text-[12px] font-semibold text-fg">
                {loop.currentPct}%
              </span>
            </div>
            <div className="mt-2">
              <Bar value={loop.currentPct} max={100} tone="jade" height={8} />
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5b6b82]">
                Achievable with reuse + exchange
              </span>
              <span className="num text-[12px] font-semibold text-jade">
                {loop.potentialPct}%
              </span>
            </div>
            <div className="mt-2">
              <Bar value={loop.potentialPct} max={100} tone="forge" height={8} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-[8px] border border-line bg-[#fbfcfe] px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#5b6b82]">
                  In-house reuse target
                </dt>
                <dd className="num mt-1 text-[14px] font-semibold text-fg">
                  {tonnes(loop.targetReusedTonnes)} t
                </dd>
              </div>
              <div className="rounded-[8px] border border-line bg-[#fbfcfe] px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.05em] text-[#5b6b82]">
                  Exchangeable surplus
                </dt>
                <dd className="num mt-1 text-[14px] font-semibold text-fg">
                  {tonnes(loop.surplusTonnes)} t
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[11.5px] leading-relaxed text-[#64748b]">
              {tonnes(loop.targetReusedTonnes)} t reused in-house plus{' '}
              {tonnes(loop.surplusTonnes)} t exchanged with other factories ={' '}
              {tonnes(loop.targetReusedTonnes + loop.surplusTonnes)} t of{' '}
              {tonnes(loop.totalScrapTonnes)} t in the loop. Today{' '}
              {tonnes(loop.reusedTonnes)} t is reused;{' '}
              {tonnes(loop.lostTonnes)} t has no local buyer.
            </p>
          </Panel>

          <Panel
            title="Buy recovered material"
            meta={`${tonnes(buy.totalTonnes)} t / yr input`}
            action={<ShoppingCart size={13} className="text-[#64748b]" />}
          >
            {buy.items.length === 0 ? (
              <p className="text-[12.5px] text-[#64748b]">
                No recoverable inputs identified for this sector.
              </p>
            ) : (
              <ul className="space-y-3">
                {buy.items.map((b) => (
                  <li
                    key={b.material}
                    className="rounded-[9px] border border-line bg-[#fbfcfe] px-3.5 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold text-fg">
                        {b.label}
                      </span>
                      <span className="num text-[11.5px] font-semibold text-jade">
                        save {inr(b.savings)}
                      </span>
                    </div>
                    <div className="num mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[#5b6b82]">
                      <span>{tonnes(b.tonnes)} t</span>
                      <span className="text-[#cbd5e1]">·</span>
                      <span className="line-through">
                        new ₹{b.virginCostPerTonne.toLocaleString('en-IN')}/t
                      </span>
                      <ArrowRight size={10} />
                      <span className="font-semibold text-fg">
                        recovered ₹{b.recoveredCostPerTonne.toLocaleString('en-IN')}/t
                      </span>
                    </div>
                    {b.bestSupplier && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#64748b]">
                        <MapPin size={10} />
                        {b.bestSupplier.name}, {b.bestSupplier.state} · ₹
                        {b.bestSupplier.pricePerTonne.toLocaleString('en-IN')}/t
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
              <span className="text-[11.5px] font-semibold text-[#5b6b82]">
                Total input savings
              </span>
              <span className="num text-[14px] font-semibold text-jade">
                {inr(buy.totalSavings)} / yr
              </span>
            </div>
          </Panel>

          <div className="rounded-[12px] border border-[#d9e5fe] bg-[#f4f8ff] p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-[#1e40af]">
              <Leaf size={12} />
              How this is measured
            </p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[#3f5f9e]">
              Scrap volumes are derived from your sector and annual output.
              Values and CO2 factors are indicative benchmarks, not audited
              figures. Circular savings are tracked separately and never change
              your carbon baseline or optimiser portfolio.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#cfe0fd] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1d4ed8]">
                Total opportunity {inr(totalOpportunity)} / yr
              </span>
              <Link
                to="/simulate"
                className="flex items-center gap-1 text-[11px] font-bold text-[#1d4ed8] hover:underline"
              >
                Compare with carbon plan
                <ArrowRight size={11} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}