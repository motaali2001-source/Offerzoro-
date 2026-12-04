export interface Bank {
  id: string
  name: string
  country: string
  countryCode: string
  region: string
  logo: string
  swift?: string
  type: "major" | "regional" | "local"
}

export const WORLD_BANKS: Bank[] = [
  // NORTH AMERICA - USA
  { id: "chase", name: "Chase Bank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/chase/default.svg", swift: "CHASUS33", type: "major" },
  { id: "bofa", name: "Bank of America", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bank-of-america/default.svg", swift: "BOFAUS3N", type: "major" },
  { id: "wellsfargo", name: "Wells Fargo", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/wells-fargo/default.svg", swift: "WFFAUS6S", type: "major" },
  { id: "citibank", name: "Citibank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/citibank/default.svg", swift: "CITIUS33", type: "major" },
  { id: "usbank", name: "U.S. Bank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/us-bank/default.svg", type: "major" },
  { id: "pnc", name: "PNC Bank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/pnc-bank/default.svg", type: "regional" },
  { id: "capitalone", name: "Capital One", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/capital-one/default.svg", type: "major" },
  { id: "truist", name: "Truist Bank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/truist/default.svg", type: "regional" },
  { id: "tdbank", name: "TD Bank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/td-bank/default.svg", type: "regional" },
  { id: "boynton", name: "Boynton Bank", country: "USA", countryCode: "US", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/boynton-bank/default.svg", type: "local" },

  // NORTH AMERICA - CANADA
  { id: "rbc", name: "Royal Bank of Canada", country: "Canada", countryCode: "CA", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/royal-bank-of-canada/default.svg", swift: "ROYCCA2X", type: "major" },
  { id: "td_canada", name: "TD Bank (Canada)", country: "Canada", countryCode: "CA", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/td-bank/default.svg", swift: "TDOMCATT", type: "major" },
  { id: "bmo", name: "Bank of Montreal", country: "Canada", countryCode: "CA", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bmo/default.svg", swift: "BMOCCA2T", type: "major" },
  { id: "scotiabank", name: "Scotiabank", country: "Canada", countryCode: "CA", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/scotiabank/default.svg", swift: "SCBLCA2S", type: "major" },
  { id: "cibc", name: "CIBC", country: "Canada", countryCode: "CA", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/cibc/default.svg", swift: "CIBCCATT", type: "major" },

  // NORTH AMERICA - MEXICO
  { id: "banamex", name: "Banamex", country: "Mexico", countryCode: "MX", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/banamex/default.svg", swift: "BNMXMXMM", type: "major" },
  { id: "bancomer", name: "Bancomer", country: "Mexico", countryCode: "MX", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bbva/default.svg", type: "major" },
  { id: "hsbc_mexico", name: "HSBC Mexico", country: "Mexico", countryCode: "MX", region: "North America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/hsbc/default.svg", type: "major" },

  // EUROPE - UK
  { id: "hsbc", name: "HSBC", country: "UK", countryCode: "GB", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/hsbc/default.svg", swift: "HSBCGB2L", type: "major" },
  { id: "barclays", name: "Barclays", country: "UK", countryCode: "GB", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/barclays/default.svg", swift: "BARCGB22", type: "major" },
  { id: "lloyds", name: "Lloyds Bank", country: "UK", countryCode: "GB", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/lloyds/default.svg", swift: "LOYDGB2L", type: "major" },
  { id: "natwest", name: "NatWest", country: "UK", countryCode: "GB", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/natwest/default.svg", type: "major" },
  { id: "santander_uk", name: "Santander UK", country: "UK", countryCode: "GB", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/santander/default.svg", type: "major" },
  { id: "standard_chartered", name: "Standard Chartered", country: "UK", countryCode: "GB", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/standard-chartered/default.svg", type: "major" },

  // EUROPE - GERMANY
  { id: "deutsche", name: "Deutsche Bank", country: "Germany", countryCode: "DE", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/deutsche-bank/default.svg", swift: "DEUTDEDD", type: "major" },
  { id: "commerzbank", name: "Commerzbank", country: "Germany", countryCode: "DE", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/commerzbank/default.svg", type: "major" },
  { id: "dresdner", name: "Dresdner Bank", country: "Germany", countryCode: "DE", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/dresdner-bank/default.svg", type: "regional" },

  // EUROPE - FRANCE
  { id: "bnp", name: "BNP Paribas", country: "France", countryCode: "FR", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bnp-paribas/default.svg", swift: "BNPAFRPP", type: "major" },
  { id: "societe_generale", name: "Société Générale", country: "France", countryCode: "FR", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/societe-generale/default.svg", swift: "SOGEFRPP", type: "major" },
  { id: "credit_agricole", name: "Crédit Agricole", country: "France", countryCode: "FR", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/credit-agricole/default.svg", type: "major" },

  // EUROPE - SPAIN
  { id: "santander_es", name: "Santander", country: "Spain", countryCode: "ES", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/santander/default.svg", swift: "BSABESBB", type: "major" },
  { id: "bbva_es", name: "BBVA", country: "Spain", countryCode: "ES", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bbva/default.svg", swift: "BBVAESBB", type: "major" },
  { id: "caixabank", name: "CaixaBank", country: "Spain", countryCode: "ES", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/caixabank/default.svg", type: "major" },

  // EUROPE - ITALY
  { id: "intesa", name: "Intesa Sanpaolo", country: "Italy", countryCode: "IT", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/intesa-sanpaolo/default.svg", swift: "BCITITMM", type: "major" },
  { id: "unicredit", name: "UniCredit", country: "Italy", countryCode: "IT", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/unicredit/default.svg", type: "major" },

  // EUROPE - SWITZERLAND
  { id: "ubs", name: "UBS", country: "Switzerland", countryCode: "CH", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/ubs/default.svg", swift: "UBSWCHZH", type: "major" },
  { id: "credit_suisse", name: "Credit Suisse", country: "Switzerland", countryCode: "CH", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/credit-suisse/default.svg", swift: "CRASUS33", type: "major" },

  // EUROPE - NETHERLANDS
  { id: "ing", name: "ING", country: "Netherlands", countryCode: "NL", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/ing/default.svg", swift: "INGDNL2G", type: "major" },
  { id: "rabobank", name: "Rabobank", country: "Netherlands", countryCode: "NL", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/rabobank/default.svg", type: "major" },

  // EUROPE - BELGIUM
  { id: "kbc", name: "KBC Bank", country: "Belgium", countryCode: "BE", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/kbc/default.svg", swift: "KREABEBB", type: "major" },

  // EUROPE - SCANDINAVIA
  { id: "danskebank", name: "Danske Bank", country: "Denmark", countryCode: "DK", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/danske-bank/default.svg", type: "major" },
  { id: "nordea", name: "Nordea", country: "Sweden", countryCode: "SE", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/nordea/default.svg", swift: "NDEASESS", type: "major" },
  { id: "dnb", name: "DNB", country: "Norway", countryCode: "NO", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/dnb/default.svg", type: "major" },

  // EUROPE - EASTERN
  { id: "pkobp", name: "PKO BP", country: "Poland", countryCode: "PL", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/pkobp/default.svg", type: "major" },
  { id: "raiffeisen", name: "Raiffeisen Bank", country: "Austria", countryCode: "AT", region: "Europe", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/raiffeisen/default.svg", type: "major" },

  // ASIA - CHINA
  { id: "icbc", name: "ICBC", country: "China", countryCode: "CN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/icbc/default.svg", swift: "ICBKCNBJ", type: "major" },
  { id: "ccb", name: "China Construction Bank", country: "China", countryCode: "CN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/ccb/default.svg", type: "major" },
  { id: "abc", name: "Agricultural Bank of China", country: "China", countryCode: "CN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/abc/default.svg", type: "major" },
  { id: "bofc", name: "Bank of China", country: "China", countryCode: "CN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/boc/default.svg", swift: "BKCHUS33", type: "major" },

  // ASIA - JAPAN
  { id: "mitsubishi", name: "MUFG Bank", country: "Japan", countryCode: "JP", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/mufg/default.svg", swift: "BOTKJPJT", type: "major" },
  { id: "sumitomo", name: "Sumitomo Mitsui Banking", country: "Japan", countryCode: "JP", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/smbc/default.svg", type: "major" },
  { id: "mizuho", name: "Mizuho Bank", country: "Japan", countryCode: "JP", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/mizuho/default.svg", type: "major" },

  // ASIA - SINGAPORE
  { id: "dbs", name: "DBS Bank", country: "Singapore", countryCode: "SG", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/dbs/default.svg", swift: "DBSSSGSG", type: "major" },
  { id: "ocbc", name: "OCBC Bank", country: "Singapore", countryCode: "SG", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/ocbc/default.svg", type: "major" },
  { id: "uob", name: "United Overseas Bank", country: "Singapore", countryCode: "SG", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/uob/default.svg", type: "major" },

  // ASIA - HONG KONG
  { id: "hsbc_hk", name: "HSBC Hong Kong", country: "Hong Kong", countryCode: "HK", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/hsbc/default.svg", type: "major" },
  { id: "hang_seng", name: "Hang Seng Bank", country: "Hong Kong", countryCode: "HK", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/hang-seng/default.svg", type: "major" },
  { id: "boc_hk", name: "Bank of China (HK)", country: "Hong Kong", countryCode: "HK", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/boc/default.svg", type: "major" },

  // ASIA - SOUTH KOREA
  { id: "kb_kookmin", name: "KB Kookmin Bank", country: "South Korea", countryCode: "KR", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/kb/default.svg", type: "major" },
  { id: "shinhan", name: "Shinhan Bank", country: "South Korea", countryCode: "KR", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/shinhan/default.svg", type: "major" },
  { id: "woori", name: "Woori Bank", country: "South Korea", countryCode: "KR", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/woori/default.svg", type: "major" },

  // ASIA - INDIA
  { id: "sbi", name: "State Bank of India", country: "India", countryCode: "IN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/sbi/default.svg", swift: "SBININBB", type: "major" },
  { id: "hdfc", name: "HDFC Bank", country: "India", countryCode: "IN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/hdfc/default.svg", type: "major" },
  { id: "icici", name: "ICICI Bank", country: "India", countryCode: "IN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/icici/default.svg", type: "major" },
  { id: "axis", name: "Axis Bank", country: "India", countryCode: "IN", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/axis/default.svg", type: "major" },

  // ASIA - THAILAND
  { id: "krung_thai", name: "Krung Thai Bank", country: "Thailand", countryCode: "TH", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/krung-thai/default.svg", type: "major" },
  { id: "bangkok_bank", name: "Bangkok Bank", country: "Thailand", countryCode: "TH", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bangkok-bank/default.svg", type: "major" },

  // ASIA - PHILIPPINES
  { id: "bpi", name: "Bank of the Philippine Islands", country: "Philippines", countryCode: "PH", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bpi/default.svg", type: "major" },
  { id: "metrobank", name: "Metrobank", country: "Philippines", countryCode: "PH", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/metrobank/default.svg", type: "major" },

  // ASIA - INDONESIA
  { id: "bca", name: "Bank Central Asia", country: "Indonesia", countryCode: "ID", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bca/default.svg", type: "major" },
  { id: "mandiri", name: "Bank Mandiri", country: "Indonesia", countryCode: "ID", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/mandiri/default.svg", type: "major" },

  // ASIA - PAKISTAN
  { id: "habib", name: "Habib Bank Limited", country: "Pakistan", countryCode: "PK", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/hbl/default.svg", type: "major" },

  // ASIA - SAUDI ARABIA
  { id: "sab", name: "Saudi National Bank", country: "Saudi Arabia", countryCode: "SA", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/snb/default.svg", type: "major" },

  // ASIA - UAE
  { id: "enbd", name: "Emirates NBD", country: "UAE", countryCode: "AE", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/enbd/default.svg", type: "major" },
  { id: "adib", name: "Abu Dhabi Islamic Bank", country: "UAE", countryCode: "AE", region: "Asia", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/adib/default.svg", type: "major" },

  // AFRICA - SOUTH AFRICA
  { id: "fnb", name: "FirstRand Bank", country: "South Africa", countryCode: "ZA", region: "Africa", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/fnb/default.svg", type: "major" },
  { id: "absa", name: "ABSA Bank", country: "South Africa", countryCode: "ZA", region: "Africa", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/absa/default.svg", type: "major" },
  { id: "std_bank", name: "Standard Bank", country: "South Africa", countryCode: "ZA", region: "Africa", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/std-bank/default.svg", type: "major" },

  // AFRICA - EGYPT
  { id: "cbe", name: "Central Bank of Egypt", country: "Egypt", countryCode: "EG", region: "Africa", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/cbe/default.svg", type: "major" },

  // AFRICA - NIGERIA
  { id: "gtbank", name: "Guaranty Trust Bank", country: "Nigeria", countryCode: "NG", region: "Africa", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/gtbank/default.svg", type: "major" },
  { id: "access_bank", name: "Access Bank", country: "Nigeria", countryCode: "NG", region: "Africa", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/access-bank/default.svg", type: "major" },

  // OCEANIA - AUSTRALIA
  { id: "anz", name: "ANZ Bank", country: "Australia", countryCode: "AU", region: "Oceania", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/anz/default.svg", swift: "ANZUAU3M", type: "major" },
  { id: "commonwealth", name: "Commonwealth Bank", country: "Australia", countryCode: "AU", region: "Oceania", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/commbank/default.svg", type: "major" },
  { id: "westpac", name: "Westpac", country: "Australia", countryCode: "AU", region: "Oceania", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/westpac/default.svg", type: "major" },
  { id: "nab", name: "NAB", country: "Australia", countryCode: "AU", region: "Oceania", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/nab/default.svg", type: "major" },

  // OCEANIA - NEW ZEALAND
  { id: "bnz", name: "Bank of New Zealand", country: "New Zealand", countryCode: "NZ", region: "Oceania", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bnz/default.svg", type: "major" },
  { id: "westpac_nz", name: "Westpac NZ", country: "New Zealand", countryCode: "NZ", region: "Oceania", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/westpac/default.svg", type: "major" },

  // SOUTH AMERICA - BRAZIL
  { id: "itau", name: "Itaú Unibanco", country: "Brazil", countryCode: "BR", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/itau/default.svg", swift: "ITAUBRSP", type: "major" },
  { id: "bradesco", name: "Bradesco", country: "Brazil", countryCode: "BR", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bradesco/default.svg", type: "major" },
  { id: "banco_do_brasil", name: "Banco do Brasil", country: "Brazil", countryCode: "BR", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/banco-do-brasil/default.svg", type: "major" },

  // SOUTH AMERICA - ARGENTINA
  { id: "bbva_argentina", name: "BBVA Argentina", country: "Argentina", countryCode: "AR", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bbva/default.svg", type: "major" },

  // SOUTH AMERICA - CHILE
  { id: "banco_chile", name: "Banco de Chile", country: "Chile", countryCode: "CL", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/banco-chile/default.svg", type: "major" },

  // SOUTH AMERICA - COLOMBIA
  { id: "bancolombia", name: "Bancolombia", country: "Colombia", countryCode: "CO", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bancolombia/default.svg", type: "major" },

  // SOUTH AMERICA - PERU
  { id: "bbva_peru", name: "BBVA Perú", country: "Peru", countryCode: "PE", region: "South America", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bbva/default.svg", type: "major" },
]

export const CRYPTO_CURRENCIES: { id: string; name: string; logo: string; symbol: string }[] = [
  { id: "bitcoin", name: "Bitcoin", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/bitcoin/default.svg", symbol: "BTC" },
  { id: "ethereum", name: "Ethereum", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/ethereum/default.svg", symbol: "ETH" },
  { id: "binance", name: "Binance Coin", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/binance/default.svg", symbol: "BNB" },
  { id: "usdc", name: "USD Coin", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/usdcoin/default.svg", symbol: "USDC" },
  { id: "usdt", name: "Tether", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/tether/default.svg", symbol: "USDT" },
  { id: "ripple", name: "XRP", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/ripple/default.svg", symbol: "XRP" },
  { id: "cardano", name: "Cardano", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/cardano/default.svg", symbol: "ADA" },
  { id: "solana", name: "Solana", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/solana/default.svg", symbol: "SOL" },
  { id: "polkadot", name: "Polkadot", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/polkadot/default.svg", symbol: "DOT" },
  { id: "litecoin", name: "Litecoin", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/litecoin/default.svg", symbol: "LTC" },
  { id: "dogecoin", name: "Dogecoin", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/dogecoin/default.svg", symbol: "DOGE" },
  { id: "monero", name: "Monero", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/monero/default.svg", symbol: "XMR" },
  { id: "zcash", name: "Zcash", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/zcash/default.svg", symbol: "ZEC" },
  { id: "cosmos", name: "Cosmos", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/cosmos/default.svg", symbol: "ATOM" },
  { id: "chainlink", name: "Chainlink", logo: "https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/chainlink/default.svg", symbol: "LINK" },
]

export const getRegionBanks = (region: string): Bank[] => {
  return WORLD_BANKS.filter((bank) => bank.region === region)
}

export const getCountryBanks = (country: string): Bank[] => {
  return WORLD_BANKS.filter((bank) => bank.country === country)
}

export const searchBanks = (query: string): Bank[] => {
  const lowercaseQuery = query.toLowerCase()
  return WORLD_BANKS.filter((bank) => bank.name.toLowerCase().includes(lowercaseQuery) || bank.country.toLowerCase().includes(lowercaseQuery))
}

export const getAllRegions = (): string[] => {
  return Array.from(new Set(WORLD_BANKS.map((bank) => bank.region)))
}

export const getAllCountries = (): string[] => {
  return Array.from(new Set(WORLD_BANKS.map((bank) => bank.country))).sort()
}
