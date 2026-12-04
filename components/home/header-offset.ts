/**
 * Height of the floating site header. A page's first section adds this so its
 * background slides up behind the header (kept outside site-header.tsx, which
 * is a client component and can't export plain values to server pages).
 */
export const HEADER_OFFSET = "-mt-[76px] pt-[76px] sm:-mt-[84px] sm:pt-[84px]"
