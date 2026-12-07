// Shared values for the sales processes so sample data stays consistent across scenarios.

export const DATE = '2026-12-07';

export const DOC_LANES = ['Setup & Master Data', 'Open Document', 'Posting Logic', 'Posted Docs & Item Ledgers', 'Financial Ledgers'];
export const JNL_LANES = ['Setup & Master Data', 'Journal / UI', 'Posting Logic', 'Ledgers'];

/** Sample G/L accounts, used consistently across all sales scenarios. */
export const GL = {
  receivables: { 'G/L Account No.': '2310', Name: 'Customers Domestic' },
  sales: { 'G/L Account No.': '6110', Name: 'Sales, Retail' },
  salesVat: { 'G/L Account No.': '5610', Name: 'Sales VAT 25%' },
  cogs: { 'G/L Account No.': '7290', Name: 'Cost of Goods Sold' },
  cogsInterim: { 'G/L Account No.': '7291', Name: 'COGS (Interim)' },
  inventory: { 'G/L Account No.': '2130', Name: 'Inventory' },
  inventoryInterim: { 'G/L Account No.': '2131', Name: 'Inventory (Interim)' },
  prepayments: { 'G/L Account No.': '2430', Name: 'Customer Prepayments' },
  bank: { 'G/L Account No.': '2920', Name: 'Bank, Checking' },
  delivery: { 'G/L Account No.': '6810', Name: 'Delivery Charges' },
  pmtDisc: { 'G/L Account No.': '9250', Name: 'Discount Granted' },
} as const;
