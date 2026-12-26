"use server"

import { isAdmin } from "@/lib/auth-utils"
import {
  isAuthority,
  createLicense as createLicenseLib,
  listLicenses as listLicensesLib,
  setStatus,
  resetActivation,
  deleteLicense as deleteLicenseLib,
  type LicenseRecord,
} from "@/lib/license/authority"

// Seller-only license control. These work only on the authority instance (the
// one with the private key) and only for admins.

async function guard() {
  if (!(await isAdmin())) throw new Error("Unauthorized")
  if (!isAuthority()) throw new Error("This instance is not a license authority.")
}

export async function authorityEnabled(): Promise<boolean> {
  if (!(await isAdmin())) return false
  return isAuthority()
}

export async function listLicenses(): Promise<LicenseRecord[]> {
  await guard()
  return listLicensesLib()
}

export async function createLicense(input: {
  buyer: string
  domains?: string
  plan?: string
  expiresAt?: string | null
}): Promise<LicenseRecord> {
  await guard()
  if (!input.buyer?.trim()) throw new Error("Enter the buyer's name.")
  const domains = (input.domains ?? "")
    .split(/[\s,]+/)
    .map((d) => d.trim())
    .filter(Boolean)
  return createLicenseLib({
    buyer: input.buyer.trim(),
    domains,
    plan: input.plan?.trim() || "standard",
    expiresAt: input.expiresAt || null,
  })
}

export async function revokeLicense(id: string): Promise<{ ok: true }> {
  await guard()
  await setStatus(id, "revoked")
  return { ok: true }
}

export async function unrevokeLicense(id: string): Promise<{ ok: true }> {
  await guard()
  await setStatus(id, "active")
  return { ok: true }
}

export async function resetLicenseActivation(id: string): Promise<{ ok: true }> {
  await guard()
  await resetActivation(id)
  return { ok: true }
}

export async function deleteLicense(id: string): Promise<{ ok: true }> {
  await guard()
  await deleteLicenseLib(id)
  return { ok: true }
}
