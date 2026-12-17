'use client'

import { useState } from 'react'
import type { ReviewLang } from '@/lib/review-langs'
import { LANG_META } from '@/lib/review-langs'
import { RV_COPY } from '@/lib/review-copy'

export type PacketRow = {
  no: number
  entries: number
  hl: number
  est: number
  sec: number | null
  done: string | null
}

/** Shown when no packet is open: coverage, past packets, and "next packet". */
export default function WeeklyHome({
  lang,
  reviewKey,
  reviewed,
  total,
  remaining,
  packets,
}: {
  lang: ReviewLang
  reviewKey: string
  reviewed: number
  total: number
  remaining: number
  packets: PacketRow[]
}) {
  const c = RV_COPY[lang]
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const pct = total ? Math.round((reviewed / total) * 100) : 0

  async function start() {
    setBusy(true)
    setErr('')
    try {
      const res = await fetch('/api/review/packets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-review-key': reviewKey },
        body: JSON.stringify({ action: 'new', lang }),
      })
      if (!res.ok) throw new Error()
      window.location.reload()
    } catch {
      setErr(c.w.failed)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-2">
      <p className="rv-eyebrow">{c.eyebrow}</p>
      <h1 className="mt-2 text-3xl" style={{ fontFamily: 'var(--b-display)', fontWeight: 600, color: 'var(--b-text)' }}>
        {c.w.title} · {LANG_META[lang].label}
      </h1>
      <p className="mt-3 max-w-[64ch]" style={{ color: 'var(--b-dim)' }}>
        {c.w.intro}
      </p>

      <div className="rv-bar mt-6 flex flex-wrap items-center gap-3 py-3">
        <span className="font-semibold">{c.w.coverage}</span>
        <span className="rv-prog">
          {reviewed.toLocaleString()} / {total.toLocaleString()}
          <span className="rv-track">
            <span className="rv-fill" style={{ width: `${pct}%` }} />
          </span>
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {remaining > 0 ? (
          <button type="button" className="b-btn b-focus px-5 py-2.5" disabled={busy} onClick={start}>
            {busy ? c.w.creating : packets.length ? c.w.moreBtn : c.w.startBtn}
          </button>
        ) : (
          <p className="font-semibold">{c.w.allDone}</p>
        )}
        <span role="status" aria-live="polite" style={{ color: 'var(--b-primary)', fontWeight: 600 }}>
          {err}
        </span>
      </div>

      {packets.length > 0 && (
        <section className="b-card mt-8 px-5 py-4">
          <h2 className="text-xl" style={{ fontFamily: 'var(--b-display)', fontWeight: 600 }}>
            {c.w.pastTitle}
          </h2>
          <table className="rv-table mt-3">
            <thead>
              <tr>
                <th>{c.w.cols.no}</th>
                <th>{c.w.cols.entries}</th>
                <th>{c.w.cols.hl}</th>
                <th>{c.w.cols.est}</th>
                <th>{c.w.cols.real}</th>
                <th>{c.w.cols.done}</th>
              </tr>
            </thead>
            <tbody>
              {packets
                .slice()
                .reverse()
                .map((p) => (
                  <tr key={p.no}>
                    <td>{p.no}</td>
                    <td>{p.entries}</td>
                    <td>{p.hl}</td>
                    <td>
                      {Math.round(p.est)} {c.w.minutes}
                    </td>
                    <td>{p.sec != null ? `${Math.round(p.sec / 60)} ${c.w.minutes}` : '·'}</td>
                    <td>{p.done ?? c.w.open}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
