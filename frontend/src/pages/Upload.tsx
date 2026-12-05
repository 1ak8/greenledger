import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  FileSearch,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react'
import { PageHeader, Panel, Empty, Badge } from '../components/ui'
import { FileDropzone } from '../components/FileDropzone'
import {
  computeBaseline,
  deleteUpload,
  getUploads,
  updateUpload,
  uploadDocument,
} from '../lib/api'
import { useSession } from '../lib/session'
import type { ExtractedItem, UploadDoc } from '../lib/types'

type FileKind = 'electricity' | 'fuel' | 'production'

const KINDS: { key: FileKind; label: string; hint: string; short: string }[] = [
  {
    key: 'electricity',
    label: 'Electricity bills',
    hint: 'Monthly bill, PDF or photo',
    short: 'Power',
  },
  {
    key: 'fuel',
    label: 'Fuel invoices',
    hint: 'Coal, diesel, gas, LPG',
    short: 'Fuel',
  },
  {
    key: 'production',
    label: 'Production records',
    hint: 'Monthly output register',
    short: 'Output',
  },
]

const KIND_TONE: Record<FileKind, 'forge' | 'amber' | 'jade'> = {
  electricity: 'forge',
  fuel: 'amber',
  production: 'jade',
}

const KIND_DOT: Record<FileKind, string> = {
  electricity: 'bg-forge',
  fuel: 'bg-[#d97706]',
  production: 'bg-jade',
}

const FIELD_LABELS: Record<string, string> = {
  electricity_consumed: 'Electricity consumed',
  production: 'Production',
  coal: 'Coal',
  diesel: 'Diesel',
  furnace_oil: 'Furnace oil',
  natural_gas: 'Natural gas',
  pet_coke: 'Pet coke',
  lpg: 'LPG',
  biomass_briquette: 'Biomass briquette',
}

const labelFor = (field: string) =>
  FIELD_LABELS[field] ??
  field.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

const FIELD_OPTIONS: Record<
  FileKind,
  { value: string; label: string; unit: string }[]
> = {
  electricity: [
    { value: 'electricity_consumed', label: 'Electricity consumed', unit: 'kWh' },
  ],
  fuel: [
    { value: 'coal', label: 'Coal', unit: 'kg' },
    { value: 'diesel', label: 'Diesel', unit: 'litre' },
    { value: 'furnace_oil', label: 'Furnace oil', unit: 'litre' },
    { value: 'natural_gas', label: 'Natural gas', unit: 'm3' },
    { value: 'pet_coke', label: 'Pet coke', unit: 'kg' },
    { value: 'lpg', label: 'LPG', unit: 'kg' },
    { value: 'biomass_briquette', label: 'Biomass briquette', unit: 'kg' },
  ],
  production: [{ value: 'production', label: 'Production', unit: 'tonnes' }],
}

const EXPECTED_FIELDS: Record<FileKind, string[]> = {
  electricity: ['electricity_consumed'],
  fuel: FIELD_OPTIONS.fuel.map((f) => f.value),
  production: ['production'],
}

const REVIEW_LABEL: Record<string, string> = {
  unreadable: 'Value could not be read',
  mismatch: 'Wrong document',
  low_confidence: 'Not confident enough',
  out_of_range: 'Value out of range',
  wrong_unit: 'Wrong unit',
  missing_period: 'Billing period missing',
  duplicate_period: 'Duplicate period',
  name_mismatch: 'Name does not match',
  state_mismatch: 'State does not match',
  missing_field: 'Expected field missing',
  ai_unavailable: 'AI could not read this file',
}

type Draft = { field: string; value: string; unit: string; period: string }

const defaultDraft = (kind: FileKind): Draft => ({
  field: FIELD_OPTIONS[kind][0].value,
  value: '',
  unit: FIELD_OPTIONS[kind][0].unit,
  period: '',
})

export function Upload() {
  const navigate = useNavigate()
  const { company, setBaseline, loadDemo } = useSession()

  const [uploads, setUploads] = useState<UploadDoc[]>([])
  const [files, setFiles] = useState<Record<string, File | null>>({})
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [calculating, setCalculating] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [saving, setSaving] = useState<Record<string, boolean>>({})
  const [removing, setRemoving] = useState<Record<string, boolean>>({})

  const draftOf = (u: UploadDoc): Draft =>
    drafts[u._id] ?? defaultDraft(u.fileType)

  const editDraft = (id: string, patch: Partial<Draft>, fallback: Draft) =>
    setDrafts((d) => ({ ...d, [id]: { ...(d[id] ?? fallback), ...patch } }))

  useEffect(() => {
    if (!company) {
      loadDemo()
      return
    }
    getUploads(company._id)
      .then((docs) => {
        if (docs && docs.length > 0) setUploads(docs)
      })
      .catch(() => {})
  }, [company, loadDemo])

  const rows = useMemo(
    () =>
      uploads
        .flatMap((u) =>
          u.extractedData.map((d, idx) => ({
            uploadId: u._id,
            idx,
            kind: u.fileType,
            createdAt: u.createdAt,
            doc: d.sourceDoc,
            field: d.field,
            value: d.value,
            unit: d.unit,
            period: d.period,
          })),
        )
        .sort((a, b) => {
          const ta = Date.parse(a.createdAt) || 0
          const tb = Date.parse(b.createdAt) || 0
          return tb - ta || a.idx - b.idx
        }),
    [uploads],
  )

  async function handleFile(kind: FileKind, file: File) {
    if (!company) return
    setFiles((f) => ({ ...f, [kind]: file }))
    setBusy((b) => ({ ...b, [kind]: true }))
    setError(null)
    try {
      const doc = await uploadDocument(company._id, kind, file)
      setUploads((prev) => [doc, ...prev])
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } }).response?.data
          ?.error || 'Upload failed. Is the API running?'
      setError(msg)
    } finally {
      setBusy((b) => ({ ...b, [kind]: false }))
    }
  }

  function editValue(uploadId: string, idx: number, value: string) {
    setUploads((prev) =>
      prev.map((u) => {
        if (u._id !== uploadId) return u
        const data = u.extractedData.map((d, i) =>
          i === idx
            ? { ...d, value: Number(value) || 0, manualOverride: true }
            : d,
        )
        return { ...u, extractedData: data }
      }),
    )
  }

  async function onCalculate() {
    if (!company) return
    setCalculating(true)
    setError(null)
    try {
      // Documents flagged for review are held back until they are fixed, so a
      // mis-read value never reaches the baseline silently.
      const ready = uploads.filter(
        (u) => u.validation?.status !== 'needs_review',
      )
      await Promise.all(
        ready.map((u) => updateUpload(u._id, u.extractedData, u.validation)),
      )
      const baseline = await computeBaseline(company._id)
      setBaseline(baseline)
      navigate('/baseline')
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } }).response?.data
          ?.error || 'Could not compute the baseline.'
      setError(msg)
    } finally {
      setCalculating(false)
    }
  }

  async function saveManual(u: UploadDoc) {
    const d = draftOf(u)
    const value = Number(d.value)
    if (!d.field || !(value > 0)) {
      setError(`Enter a value greater than zero for ${u.originalName}.`)
      return
    }
    setSaving((s) => ({ ...s, [u._id]: true }))
    setError(null)
    try {
      const manual: ExtractedItem = {
        field: d.field,
        value,
        unit: d.unit,
        period: d.period || '',
        sourceDoc: u.originalName,
        confidence: 1,
        manualOverride: true,
      }
      // Keep only the rows that genuinely belong to this slot, drop the ones
      // the detector flagged, and add the manually entered correction.
      const kept = u.extractedData.filter(
        (item) =>
          EXPECTED_FIELDS[u.fileType].includes(item.field) &&
          !(item.field === manual.field && item.period === manual.period),
      )
      const updated = await updateUpload(u._id, [...kept, manual], {
        status: 'ok',
        code: null,
        reason: '',
        issues: ['Manually entered after automatic review.'],
        detectedType: u.fileType,
        engine: u.validation?.engine,
      })
      setUploads((prev) => prev.map((x) => (x._id === u._id ? updated : x)))
      setDrafts((dd) => {
        const next = { ...dd }
        delete next[u._id]
        return next
      })
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } }).response?.data
          ?.error || 'Could not save the manual value.'
      setError(msg)
    } finally {
      setSaving((s) => ({ ...s, [u._id]: false }))
    }
  }

  async function removeUpload(u: UploadDoc) {
    setRemoving((r) => ({ ...r, [u._id]: true }))
    setError(null)
    try {
      await deleteUpload(u._id)
      setUploads((prev) => prev.filter((x) => x._id !== u._id))
      setDrafts((d) => {
        const next = { ...d }
        delete next[u._id]
        return next
      })
    } catch (err) {
      const msg =
        (err as { response?: { data?: { error?: string } } }).response?.data
          ?.error || 'Could not remove this document.'
      setError(msg)
    } finally {
      setRemoving((r) => ({ ...r, [u._id]: false }))
    }
  }

  const hasData = rows.length > 0
  const covered = new Set(uploads.map((u) => u.fileType)).size
  const flagged = uploads.filter((u) => u.validation?.status === 'needs_review')

  return (
    <>
      <PageHeader
        title="Documents"
        description="Three document types. Every extracted line keeps a link back to the file it came from — that link is what makes the report defensible."
        action={
          <div className="text-right">
            <div className="eyebrow">Document types covered</div>
            <div className="num mt-1 text-[26px] font-semibold leading-none text-fg">
              {covered}
              <span className="text-[15px] font-medium text-[#64748b]">/3</span>
            </div>
          </div>
        }
      />

      <div className="space-y-5">
        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="min-w-[150px]">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#5b6b82]">
                Document coverage
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="figure text-[28px] leading-none text-fg">
                  {covered}
                </span>
                <span className="text-[12.5px] font-semibold text-fg-faint">
                  of 3 types
                </span>
              </div>
            </div>

            <div className="min-w-[220px] flex-1">
              <div className="flex gap-1">
                {KINDS.map((k) => (
                  <span
                    key={k.key}
                    className={`h-1.5 flex-1 rounded-full ${
                      uploads.some((u) => u.fileType === k.key)
                        ? 'bg-jade'
                        : 'bg-[#e8edf4]'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1 text-[10px] font-bold uppercase tracking-[0.04em]">
                {KINDS.map((k) => {
                  const done = uploads.some((u) => u.fileType === k.key)
                  return (
                    <span
                      key={k.key}
                      className={done ? 'text-jade' : 'text-[#64748b]'}
                    >
                      {k.short}
                    </span>
                  )
                })}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#64748b]">
                {covered === 3
                  ? 'All three source types are linked. The baseline can be computed.'
                  : 'Add the missing document types to close the coverage gap.'}
              </p>
            </div>

            <span
              className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border sm:flex ${
                covered === 3
                  ? 'border-[#cfe8d9] bg-[#f1fbf4] text-jade'
                  : 'border-line bg-elevated text-[#64748b]'
              }`}
            >
              {covered === 3 ? (
                <ShieldCheck size={16} />
              ) : (
                <FileSearch size={16} />
              )}
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {KINDS.map((k) => {
              const done = uploads.some((u) => u.fileType === k.key)
              return (
                <FileDropzone
                  key={k.key}
                  label={k.label}
                  hint={k.hint}
                  file={files[k.key] ?? null}
                  busy={busy[k.key]}
                  done={done}
                  onSelect={(f) => handleFile(k.key, f)}
                />
              )
            })}
          </div>

          <p className="mt-3 border-t border-line pt-3 text-[11.5px] leading-relaxed text-[#64748b]">
            <span className="mr-1.5 inline-flex items-center gap-1.5 align-baseline text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#52627a]">
              <span className="h-1 w-1 rounded-full bg-forge" />
              Coverage rule
            </span>
            One electricity bill and one fuel invoice give a complete Scope 1 and
            2 picture. Partial uploads produce a coverage gap, not a silent
            assumption.
          </p>
        </div>

        <Panel
          title="Extracted data"
          meta={`${rows.length} line items · editable`}
          className="min-w-0"
          flush
          footer={
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-[11.5px] text-[#5b6b82]">
                Correct any figure before it enters the calculation.
              </p>
              <button
                onClick={onCalculate}
                disabled={!hasData || calculating}
                className="btn btn-primary ml-auto"
              >
                {calculating ? 'Calculating…' : 'Calculate baseline'}
                {!calculating && <ArrowRight size={15} />}
              </button>
            </div>
          }
        >
          {flagged.length > 0 && (
            <div className="space-y-3 border-b border-[#f3d6d6] bg-[#fef7f7] px-5 py-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#f0c9c9] bg-white text-[#b91c1c]">
                  <AlertTriangle size={13} strokeWidth={2.2} />
                </span>
                <p className="text-[12.5px] font-bold text-[#991b1b]">
                  {flagged.length} document{flagged.length > 1 ? 's' : ''} need
                  review
                </p>
                <span className="ml-auto rounded-full border border-[#f0c9c9] bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.05em] text-[#b91c1c]">
                  Held back from the baseline
                </span>
              </div>

              {flagged.map((u) => {
                const d = draftOf(u)
                const fallback = defaultDraft(u.fileType)
                return (
                  <div
                    key={u._id}
                    className="rounded-[10px] border border-[#f3d6d6] bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          KIND_DOT[u.fileType] ?? 'bg-[#94a3b8]'
                        }`}
                      />
                      <span className="text-[12.5px] font-bold text-fg">
                        {u.originalName || `${u.fileType} document`}
                      </span>
                      <Badge>{REVIEW_LABEL[u.validation?.code ?? ''] ?? 'Needs review'}</Badge>
                      {u.validation?.engine && (
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.05em] text-[#94a3b8]">
                          {u.validation.engine === 'ai'
                            ? 'checked by AI'
                            : u.validation.engine === 'config'
                              ? 'AI not configured'
                              : 'checked by rules'}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeUpload(u)}
                        disabled={removing[u._id]}
                        aria-label={`Remove ${u.originalName || 'this document'}`}
                        title="Remove this document"
                        className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#b91c1c]/70 transition-colors hover:bg-[#fdecec] hover:text-[#b91c1c] disabled:opacity-50"
                      >
                        <X size={15} strokeWidth={2.4} />
                      </button>
                    </div>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[#7f1d1d]">
                      {u.validation?.reason ||
                        'This document could not be read as a valid record.'}
                    </p>
                    {(u.validation?.issues?.length ?? 0) > 1 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11.5px] text-[#9a3412]">
                        {u.validation!.issues!.slice(1, 4).map((it) => (
                          <li key={it}>{it}</li>
                        ))}
                      </ul>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        saveManual(u)
                      }}
                      className="mt-3 grid gap-2 sm:grid-cols-[1.5fr_1fr_4.5rem_1fr_auto] sm:items-end"
                    >
                      <div>
                        <label className="label">Field</label>
                        <select
                          className="field"
                          value={d.field}
                          onChange={(e) => {
                            const opt = FIELD_OPTIONS[u.fileType].find(
                              (o) => o.value === e.target.value,
                            )
                            editDraft(
                              u._id,
                              { field: e.target.value, unit: opt?.unit ?? d.unit },
                              fallback,
                            )
                          }}
                        >
                          {FIELD_OPTIONS[u.fileType].map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="label">Value</label>
                        <input
                          type="number"
                          min="0"
                          className="field num"
                          placeholder="0"
                          value={d.value}
                          onChange={(e) =>
                            editDraft(u._id, { value: e.target.value }, fallback)
                          }
                        />
                      </div>
                      <div>
                        <label className="label">Unit</label>
                        <input
                          className="field"
                          value={d.unit}
                          onChange={(e) =>
                            editDraft(u._id, { unit: e.target.value }, fallback)
                          }
                        />
                      </div>
                      <div>
                        <label className="label">Period</label>
                        <input
                          className="field"
                          placeholder="2026-01"
                          value={d.period}
                          onChange={(e) =>
                            editDraft(u._id, { period: e.target.value }, fallback)
                          }
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={saving[u._id]}
                        className="btn btn-primary"
                      >
                        <Plus size={14} />
                        {saving[u._id] ? 'Saving...' : 'Add value'}
                      </button>
                    </form>
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#9a3412]">
                      <Check size={11} />
                      Adding a value marks this document reviewed and lets it
                      enter the baseline.
                    </p>
                  </div>
                )
              })}
            </div>
          )}

          {!hasData ? (
            <Empty
              title="No line items yet"
              body="Upload a bill on the left. The parser returns each figure with its source file, period and unit attached."
              icon={<FileSearch size={19} strokeWidth={1.8} />}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line bg-[#fbfcfe] px-5 py-2.5 text-[11px]">
                <span className="flex items-center gap-1.5 font-semibold text-fg-dim">
                  <span className="h-1.5 w-1.5 rounded-full bg-jade" />
                  {rows.length} extracted lines
                </span>
                <span className="text-[#5b6b82]">
                  {uploads.length} source document
                  {uploads.length === 1 ? '' : 's'}
                </span>
                <span className="ml-auto font-medium text-[#5b6b82]">
                  Values are editable
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Field</th>
                      <th className="text-right">Value</th>
                      <th>Unit</th>
                      <th>Period</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={`${r.uploadId}-${r.idx}`}>
                        <td className="whitespace-nowrap">
                          <Badge tone={KIND_TONE[r.kind]}>
                            {r.kind.charAt(0).toUpperCase() + r.kind.slice(1)}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap font-semibold">
                          {labelFor(r.field)}
                        </td>
                        <td className="text-right">
                          <input
                            className="num w-28 rounded-[5px] border border-transparent border-b-[#cbd5e1] bg-transparent px-1.5 py-1 text-right text-[12.5px] font-semibold text-fg transition-colors hover:border-[#cbd5e1] hover:bg-white focus:border-forge focus:bg-white focus:outline-none sm:w-32"
                            value={r.value}
                            onChange={(e) =>
                              editValue(r.uploadId, r.idx, e.target.value)
                            }
                            aria-label={`${r.field} value`}
                          />
                        </td>
                        <td className="whitespace-nowrap text-[11.5px] font-medium text-[#5b6b82]">
                          {r.unit}
                        </td>
                        <td className="num whitespace-nowrap text-[11.5px] text-[#64748b]">
                          {r.period}
                        </td>
                        <td className="max-w-[180px] overflow-hidden text-ellipsis whitespace-nowrap">
                          <span className="flex items-center gap-1.5 text-[11.5px] text-[#64748b]">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                KIND_DOT[r.kind] ?? 'bg-[#94a3b8]'
                              }`}
                            />
                            {r.doc}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="mx-5 my-3 rounded-[7px] border border-[#f3d6d6] bg-[#fef5f5] px-3 py-2 text-[12px] font-medium text-[#b91c1c]"
            >
              {error}
            </div>
          )}
        </Panel>
      </div>
    </>
  )
}
