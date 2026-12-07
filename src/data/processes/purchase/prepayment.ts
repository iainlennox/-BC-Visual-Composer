import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: 20% prepayment invoice on a purchase order.

export const purchPrepayment: Process = {
  id: 'purch-prepayment-invoice',
  name: 'Post Purchase Prepayment Invoice',
  area: 'Purchase',
  group: 'Orders',
  summary:
    'The vendor wants part of the money up front. The prepayment is posted to a Vendor Prepayments asset account (not to purchases or inventory), the vendor gets an invoice entry you can pay, and the order stays open.',
  scenario: 'Order 106012 from vendor 20000: 5 × Desk @ 600, Prepayment % = 20, Vendor Invoice No. PP-301. Post Prepayment Invoice. VAT 25%.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.2 },
    { obj: 'GenPostingSetup', lane: 0, row: 4.5 },
    { obj: 'VATPostingSetup', lane: 0, row: 5.5 },
    { obj: 'VendPostingGroup', lane: 0, row: 6.5 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },

    { obj: 'CU445', lane: 2, row: 0 },
    { obj: 'CU444', lane: 2, row: 2 },
    { obj: 'CU415', lane: 2, row: 3.2 },
    { obj: 'NoSeriesCU', lane: 2, row: 4.3 },
    { obj: 'CU12', lane: 2, row: 5.6 },

    { obj: 'PurchInvHeader', lane: 3, row: 1.5 },
    { obj: 'PurchInvLine', lane: 3, row: 2.5 },

    { obj: 'GLEntry', lane: 4, row: 3.8 },
    { obj: 'VATEntry', lane: 4, row: 4.8 },
    { obj: 'VLE', lane: 4, row: 5.8 },
    { obj: 'DVLE', lane: 4, row: 6.8 },
    { obj: 'GLReg', lane: 4, row: 7.8 },
  ],
  steps: [
    {
      title: 'Order with a prepayment %',
      narrative:
        'Prepayment % on the header (defaulted from the vendor, or from a Purchase Prepayment % set up for the item) is copied to the lines. The prepayment G/L account comes from General Posting Setup → Purch. Prepayments Account.',
      touches: [
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
      ],
      records: [
        { obj: 'PurchHeader', op: 'R', rows: [{ 'No.': '106012', 'Buy-from Vendor No.': '20000', 'Prepayment %': 20, 'Vendor Invoice No.': 'PP-301' }] },
        { obj: 'PurchLine', op: 'R', rows: [{ 'Line No.': 10000, 'No.': '1000', Quantity: 5, 'Line Amount': 3000, 'Prepayment %': 20, 'Prepmt. Line Amount': 600, 'Prepmt. Amt. Inv.': 0 }] },
      ],
    },
    {
      title: 'User presses Post Prepayment Invoice',
      narrative: 'Purch.-Post Prepmt. (Yes/No) confirms, then runs Purchase-Post Prepayments. This engine is separate from Purch.-Post (codeunit 90).',
      touches: [{ obj: 'CU445', op: 'C' }],
      flows: [
        { from: 'PurchHeader', to: 'CU445', label: 'Post Prepmt. Invoice' },
        { from: 'CU445', to: 'CU444', label: 'Invoice' },
      ],
      events: ['Codeunit 444 "Purchase-Post Prepayments": OnBeforePostPrepayments'],
    },
    {
      title: 'Check, release & number',
      narrative:
        'Checks that there is unbilled prepayment, the posting date is allowed and the vendor is not blocked. The order is released, and its Status becomes Pending Prepayment until the prepayment is paid. A number is drawn from Posted Prepmt. Inv. Nos.',
      touches: [
        { obj: 'CU444', op: 'C' },
        { obj: 'PurchSetup', op: 'R', detail: 'Posted Prepmt. Inv. Nos.' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'CU415', op: 'C', detail: 'Status → Pending Prepayment' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'PurchHeader', op: 'M', detail: 'Prepayment No., Status' },
      ],
      flows: [
        { from: 'CU444', to: 'CU415', label: 'release' },
        { from: 'CU444', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
    },
    {
      title: 'Create the posted prepayment invoice',
      narrative: 'Stored in the normal Purch. Inv. Header / Line tables with Prepayment Invoice = Yes and Prepayment Order No. set. The lines are grouped per prepayment G/L account.',
      touches: [
        { obj: 'PurchInvHeader', op: 'I' },
        { obj: 'PurchInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU444', to: 'PurchInvHeader' },
        { from: 'CU444', to: 'PurchInvLine' },
      ],
      events: ['Codeunit 444 "Purchase-Post Prepayments": OnBeforePurchInvHeaderInsert'],
      records: [{ obj: 'PurchInvHeader', op: 'I', rows: [{ 'No.': 'PPPI-0001', 'Prepayment Invoice': 'Yes', 'Prepayment Order No.': '106012', 'Vendor Invoice No.': 'PP-301', Amount: 600, 'Amount Including VAT': 750 }] }],
    },
    {
      title: 'Post prepayment, VAT and vendor',
      narrative:
        'Purch. Prepayments Account (an asset: money paid for goods not yet received) and Purchase VAT are debited. A Vendor Ledger Entry (Prepayment = Yes) for −750 is created, and Payables is credited. The G/L Register closes it.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Purch. Prepayments Account' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'VendPostingGroup', op: 'R', detail: 'Payables Account' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
        { obj: 'VLE', op: 'I' },
        { obj: 'DVLE', op: 'I' },
        { obj: 'GLReg', op: 'I' },
      ],
      flows: [
        { from: 'CU444', to: 'CU12', label: 'Gen. Jnl. Line' },
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'VATEntry' },
        { from: 'CU12', to: 'VLE' },
        { from: 'CU12', to: 'DVLE' },
        { from: 'CU12', to: 'GLReg' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert'],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9230, ...GL.prepayments, 'Document No.': 'PPPI-0001', Amount: 600 },
            { 'Entry No.': 9231, ...GL.purchVat, 'Document No.': 'PPPI-0001', Amount: 150 },
            { 'Entry No.': 9232, ...GL.payables, 'Document No.': 'PPPI-0001', Amount: -750 },
          ],
        },
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1480, 'Document Type': 'Invoice', 'Document No.': 'PPPI-0001', Prepayment: 'Yes', Amount: -750, Open: 'Yes' }] },
      ],
    },
    {
      title: 'Update the order (it stays open)',
      narrative:
        'Prepmt. Amt. Inv. is updated on the lines. When the final invoice is posted with Purch.-Post, the prepayment is deducted: Purch. Prepayments Account is credited and only the remainder goes to Payables.',
      touches: [
        { obj: 'PurchLine', op: 'M', detail: 'Prepmt. Amt. Inv.' },
        { obj: 'PurchHeader', op: 'M', detail: 'Last Prepayment No.' },
      ],
      events: ['Codeunit 444 "Purchase-Post Prepayments": OnAfterPostPrepayments'],
      records: [{ obj: 'PurchLine', op: 'M', rows: [{ 'Line No.': 10000, 'Prepmt. Line Amount': 600, 'Prepmt. Amt. Inv.': 600 }] }],
    },
  ],
};
