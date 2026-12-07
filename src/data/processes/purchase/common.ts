// Shared values for the purchase processes so sample data stays consistent across scenarios.
export { DOC_LANES, JNL_LANES } from '../sales/common';

export const GL = {
  payables: { 'G/L Account No.': '5410', Name: 'Vendors, Domestic' },
  purch: { 'G/L Account No.': '7110', Name: 'Purch., Retail' },
  purchCharges: { 'G/L Account No.': '7130', Name: 'Purch. Charges (Freight)' },
  purchVat: { 'G/L Account No.': '5630', Name: 'Purchase VAT 25%' },
  inventory: { 'G/L Account No.': '2130', Name: 'Inventory' },
  inventoryInterim: { 'G/L Account No.': '2131', Name: 'Inventory (Interim)' },
  accrualInterim: { 'G/L Account No.': '5440', Name: 'Invt. Accrual (Interim)' },
  directCostApplied: { 'G/L Account No.': '7191', Name: 'Direct Cost Applied' },
  prepayments: { 'G/L Account No.': '2440', Name: 'Vendor Prepayments' },
  officeSupplies: { 'G/L Account No.': '8410', Name: 'Office Supplies' },
  bank: { 'G/L Account No.': '2920', Name: 'Bank, Checking' },
  pmtDiscRcvd: { 'G/L Account No.': '9255', Name: 'Discount Received' },
} as const;
