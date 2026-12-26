"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  createLicense,
  revokeLicense,
  unrevokeLicense,
  resetLicenseActivation,
  deleteLicense,
} from "@/app/actions/licenses"
import type { LicenseRecord } from "@/lib/license/authority"

const input =
  "w-full rounded-[10px] border border-white/[0.09] bg-white/[0.03] px-3.5 py-2.5 text-[14px] text-[#ECEBF5] placeholder:text-[#8A889C] outline-none focus:border-[#8B6CFF]/70"
const label = "mb-1.5 block text-[13px] font-medium text-[#A3A1B5]"

function statusOf(l: LicenseRecord): { text: string; cls: string } {
  if (l.status === "revoked") return { text: "Revoked", cls: "bg-[#FF8A80]/15 text-[#FF8A80]" }
  if (l.expiresAt && Date.now() > Date.parse(l.expiresAt)) return { text: "Expired", cls: "bg-[#FFC857]/15 text-[#FFC857]" }
  if (l.activatedAt) return { text: `Used · ${l.activatedDomain || "activated"}`, cls: "bg-[#8B6CFF]/15 text-[#B9A9FF]" }
  return { text: "Unused", cls: "bg-[#4BE3B0]/15 text-[#4BE3B0]" }
}

export function LicensesManager({ initial }: { initial: LicenseRecord[] }) {
  const router = useRouter()
  const [buyer, setBuyer] = useState("")
  const [domains, setDomains] = useState("")
  const [plan, setPlan] = useState("pro")
  const [expiresAt, setExpiresAt] = useState("")
  const [busy, setBusy] = useState(false)
  const [newKey, setNewKey] = useState<LicenseRecord | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  async function create() {
    setBusy(true); setErr(null); setNewKey(null)
    try {
      const res = await createLicense({ buyer, domains, plan, expiresAt: expiresAt || null })
      if (res.ok) {
        setNewKey(res.license); setBuyer(""); setDomains(""); setExpiresAt("")
        router.refresh()
      } else {
        setErr(res.error)
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't create the license.")
    }
    setBusy(false)
  }

  async function copy(key: string, id: string) {
    try { await navigator.clipboard.writeText(key); setCopied(id); setTimeout(() => setCopied(null), 1500) } catch {}
  }

  async function act(fn: () => Promise<unknown>) {
    setBusy(true)
    try { await fn(); router.refresh() } catch {}
    setBusy(false)
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#0C0C12] p-5 ring-1 ring-white/[0.09]">
        <h2 className="text-[15px] font-semibold text-[#ECEBF5]">Issue a new license</h2>
        <p className="mb-4 mt-0.5 text-[13px] text-[#A3A1B5]">Each key can be activated on one install. Leave domains blank for any domain.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>Buyer</label>
            <input className={input} value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="Acme Media" />
          </div>
          <div>
            <label className={label}>Allowed domains <span className="text-[#8A889C]">(comma-separated, blank = any)</span></label>
            <input className={input} value={domains} onChange={(e) => setDomains(e.target.value)} placeholder="acme.com, www.acme.com" />
          </div>
          <div>
            <label className={label}>Plan</label>
            <input className={input} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="pro" />
          </div>
          <div>
            <label className={label}>Expires <span className="text-[#8A889C]">(optional)</span></label>
            <input className={input} type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        </div>
        {err && <p className="mt-3 text-[13px] text-[#FF8A80]">{err}</p>}
        <button onClick={create} disabled={busy || !buyer.trim()} className="mt-4 rounded-[10px] bg-[#8B6CFF] px-5 py-2.5 text-[14px] font-medium text-white enabled:hover:bg-[#9C82FF] disabled:opacity-50">
          {busy ? "Working…" : "Create license key"}
        </button>

        {newKey && (
          <div className="mt-4 rounded-[12px] border border-[#4BE3B0]/25 bg-[#4BE3B0]/[0.06] p-4">
            <p className="text-[13px] font-medium text-[#4BE3B0]">New key for {newKey.buyer} — copy it now:</p>
            <div className="mt-2 break-all rounded-[8px] bg-[#060609] p-3 font-mono text-[12px] text-[#ECEBF5]">{newKey.key}</div>
            <button onClick={() => copy(newKey.key, "new")} className="mt-2 rounded-[8px] border border-white/[0.12] px-3 py-1.5 text-[12.5px] text-[#ECEBF5] hover:bg-white/[0.04]">
              {copied === "new" ? "Copied!" : "Copy key"}
            </button>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#0C0C12] ring-1 ring-white/[0.09]">
        <div className="px-5 py-4"><h2 className="text-[15px] font-semibold text-[#ECEBF5]">Issued licenses</h2></div>
        {initial.length === 0 ? (
          <p className="px-5 pb-5 text-[13.5px] text-[#A3A1B5]">No licenses yet. Create one above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="text-[#A3A1B5]">
                  <th className="border-t border-white/[0.08] px-5 py-2 font-medium">Buyer</th>
                  <th className="border-t border-white/[0.08] px-3 py-2 font-medium">Plan</th>
                  <th className="border-t border-white/[0.08] px-3 py-2 font-medium">Domains</th>
                  <th className="border-t border-white/[0.08] px-3 py-2 font-medium">Status</th>
                  <th className="border-t border-white/[0.08] px-3 py-2 font-medium">Expires</th>
                  <th className="border-t border-white/[0.08] px-5 py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="text-[#CFCDE0]">
                {initial.map((l) => {
                  const s = statusOf(l)
                  return (
                    <tr key={l.id} className="align-top">
                      <td className="border-t border-white/[0.06] px-5 py-3"><div className="font-medium text-[#ECEBF5]">{l.buyer}</div><div className="text-[11.5px] text-[#8A889C]">{l.id}</div></td>
                      <td className="border-t border-white/[0.06] px-3 py-3">{l.plan}</td>
                      <td className="border-t border-white/[0.06] px-3 py-3">{l.domains.includes("*") || l.domains.length === 0 ? "Any" : l.domains.join(", ")}</td>
                      <td className="border-t border-white/[0.06] px-3 py-3"><span className={`rounded-full px-2.5 py-1 text-[11.5px] font-medium ${s.cls}`}>{s.text}</span></td>
                      <td className="border-t border-white/[0.06] px-3 py-3">{l.expiresAt ? l.expiresAt.slice(0, 10) : "Never"}</td>
                      <td className="border-t border-white/[0.06] px-5 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button onClick={() => copy(l.key, l.id)} className="rounded-[7px] border border-white/[0.12] px-2.5 py-1 text-[12px] hover:bg-white/[0.04]">{copied === l.id ? "Copied!" : "Copy key"}</button>
                          {l.activatedAt && <button onClick={() => act(() => resetLicenseActivation(l.id))} className="rounded-[7px] border border-white/[0.12] px-2.5 py-1 text-[12px] hover:bg-white/[0.04]">Reset</button>}
                          {l.status === "revoked"
                            ? <button onClick={() => act(() => unrevokeLicense(l.id))} className="rounded-[7px] border border-white/[0.12] px-2.5 py-1 text-[12px] hover:bg-white/[0.04]">Un-revoke</button>
                            : <button onClick={() => act(() => revokeLicense(l.id))} className="rounded-[7px] border border-[#FF8A80]/25 px-2.5 py-1 text-[12px] text-[#FF8A80] hover:bg-[#FF8A80]/[0.08]">Revoke</button>}
                          <button onClick={() => { if (confirm(`Delete the license for ${l.buyer}? This cannot be undone.`)) act(() => deleteLicense(l.id)) }} className="rounded-[7px] border border-white/[0.12] px-2.5 py-1 text-[12px] text-[#A3A1B5] hover:bg-white/[0.04]">Delete</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
