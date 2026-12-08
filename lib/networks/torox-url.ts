/**
 * The postback URL to paste into Torox. Torox fills in the {macros}; if it
 * appends its own parameters instead, those are read too.
 */
export function toroxPostbackUrl(site: string, token: string): string {
  const macros = ["id={id}", "oid={oid}", "user_id={user_id}", "amount={amount}", "payout={payout}", "currency_name={currency_name}", "o_name={o_name}", "sig={sig}"]
  return `${site}/api/networks/torox/postback?token=${encodeURIComponent(token)}&${macros.join("&")}`
}
