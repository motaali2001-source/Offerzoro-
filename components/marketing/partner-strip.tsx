/**
 * Logos of companies that have agreed to be shown as OfferZoro partners.
 *
 * Add a company here only with its permission (and use the logo file it gives
 * you, saved under public/partners). While the list is empty the strip stays
 * hidden, so the site never shows a partnership that doesn't exist.
 */
export const PARTNERS: { name: string; logo: string; href?: string }[] = []

export function PartnerStrip({ title = "Working with OfferZoro" }: { title?: string }) {
  if (PARTNERS.length === 0) return null
  return (
    <section aria-label="Partners" className="pt-16">
      <p className="text-center text-[13px] font-medium text-[#8A8FA3]">{title}</p>
      <ul className="mx-auto mt-6 flex max-w-[1100px] flex-wrap items-center justify-center gap-x-12 gap-y-6 px-5">
        {PARTNERS.map((partner) => {
          const logo = (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={partner.logo}
              alt={partner.name}
              loading="lazy"
              className="h-8 w-auto max-w-[150px] object-contain opacity-70 grayscale transition hover:opacity-100 hover:grayscale-0"
            />
          )
          return (
            <li key={partner.name}>
              {partner.href ? (
                <a href={partner.href} target="_blank" rel="noopener noreferrer">
                  {logo}
                </a>
              ) : (
                logo
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
