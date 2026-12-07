import type { Process } from '../../../model';
import { JNL_LANES } from './common';

// Scenario: an unapplied vendor payment of 500 is applied afterwards to an open invoice (partial).

export const purchApplyEntries: Process = {
  id: 'purch-apply-entries',
  name: 'Apply Posted Vendor Entries',
  area: 'Purchase',
  group: 'Vendor Payments',
  summary:
    'Matching a vendor payment posted without an application to the invoice it pays. Only the vendor sub-ledger changes. The G/L is only touched for discounts, tolerance, rounding or currency gains and losses.',
  scenario: 'Vendor 20000 has open invoice 108016 (−1,500) and an unapplied payment G03002 (+500). Apply the payment to the invoice.',
  lanes: JNL_LANES,
  layout: [
    { obj: 'GLSetup', lane: 0, row: 0.5 },
    { obj: 'Vendor', lane: 0, row: 1.5 },
    { obj: 'VendPostingGroup', lane: 0, row: 4 },

    { obj: 'PageApplyVendEntries', lane: 1, row: 1 },
    { obj: 'GenJnlLine', lane: 1, row: 3 },

    { obj: 'CU227', lane: 2, row: 1 },
    { obj: 'CU12', lane: 2, row: 3 },

    { obj: 'VLE', lane: 3, row: 1 },
    { obj: 'DVLE', lane: 3, row: 2.3 },
    { obj: 'GLEntry', lane: 3, row: 3.6 },
  ],
  steps: [
    {
      title: 'Two open entries',
      narrative: 'The invoice (negative: you owe it) and the payment (positive) are both open Vendor Ledger Entries. Remaining Amount is a FlowField that sums the Detailed Vendor Ledg. Entries.',
      touches: [
        { obj: 'VLE', op: 'R' },
        { obj: 'DVLE', op: 'R' },
      ],
      records: [
        {
          obj: 'VLE',
          op: 'R',
          rows: [
            { 'Entry No.': 1470, 'Document Type': 'Invoice', 'External Document No.': 'INV-5120', Amount: -1500, 'Remaining Amount': -1500, Open: 'Yes' },
            { 'Entry No.': 1540, 'Document Type': 'Payment', 'Document No.': 'G03002', Amount: 500, 'Remaining Amount': 500, Open: 'Yes' },
          ],
        },
      ],
    },
    {
      title: 'Select entries on Apply Vendor Entries',
      narrative: 'From the payment, Apply Entries opens. Set Applies-to ID on the invoice writes Applies-to ID and Amount to Apply onto the Vendor Ledger Entries. Nothing is posted yet.',
      touches: [
        { obj: 'PageApplyVendEntries', op: 'C' },
        { obj: 'VLE', op: 'M', detail: 'Applies-to ID, Amount to Apply' },
      ],
      flows: [{ from: 'PageApplyVendEntries', to: 'VLE', label: 'Set Applies-to ID' }],
      records: [
        {
          obj: 'VLE',
          op: 'M',
          rows: [
            { 'Entry No.': 1540, 'Applies-to ID': 'ADMIN', 'Amount to Apply': 500 },
            { 'Entry No.': 1470, 'Applies-to ID': 'ADMIN', 'Amount to Apply': -500 },
          ],
        },
      ],
    },
    {
      title: 'Post Application',
      narrative: 'Post Application asks for a posting date and document no., then runs VendEntry-Apply Posted Entries. It checks the entries and builds an in-memory Gen. Journal Line for Gen. Jnl.-Post Line.',
      touches: [
        { obj: 'CU227', op: 'C' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'GenJnlLine', op: 'R', detail: 'in-memory, not stored' },
      ],
      flows: [
        { from: 'PageApplyVendEntries', to: 'CU227', label: 'Post Application' },
        { from: 'CU227', to: 'CU12', label: 'Gen. Jnl. Line' },
      ],
      events: ['Codeunit 227 "VendEntry-Apply Posted Entries": OnBeforePostApplyVendLedgEntry'],
    },
    {
      title: 'Create application detailed entries',
      narrative: 'A pair of Application Detailed Vendor Ledg. Entries for 500 is created. The payment closes, and the invoice stays open with −1,000 remaining. Applies-to ID is cleared.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'DVLE', op: 'I', detail: '2 × Application' },
        { obj: 'VLE', op: 'M', detail: 'Open, Closed by, Applies-to ID cleared' },
      ],
      flows: [
        { from: 'CU12', to: 'DVLE' },
        { from: 'CU12', to: 'VLE' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendPostApplyVendLedgEntry', 'Codeunit 227 "VendEntry-Apply Posted Entries": OnAfterPostApplyVendLedgEntry'],
      records: [
        {
          obj: 'DVLE',
          op: 'I',
          rows: [
            { 'Vendor Ledger Entry No.': 1540, 'Entry Type': 'Application', Amount: -500, 'Applied Vend. Ledger Entry No.': 1540 },
            { 'Vendor Ledger Entry No.': 1470, 'Entry Type': 'Application', Amount: 500, 'Applied Vend. Ledger Entry No.': 1540 },
          ],
        },
        {
          obj: 'VLE',
          op: 'M',
          rows: [
            { 'Entry No.': 1470, 'Remaining Amount': -1000, Open: 'Yes' },
            { 'Entry No.': 1540, 'Remaining Amount': 0, Open: 'No', 'Closed by Entry No.': 1470 },
          ],
        },
      ],
    },
    {
      title: 'G/L impact (only in special cases)',
      condition: 'Only for payment discount, payment tolerance, rounding, or FCY realized gains/losses. None of these apply here.',
      narrative: 'In a plain LCY application both entries sit on the same Payables account, so the G/L does not change. Unapply Entries can reverse the application later using its transaction number.',
      touches: [
        { obj: 'VendPostingGroup', op: 'R', detail: 'Pmt. Disc. / Tolerance accounts' },
        { obj: 'GLEntry', op: 'I', detail: 'discount / tolerance / gains' },
      ],
    },
  ],
};
