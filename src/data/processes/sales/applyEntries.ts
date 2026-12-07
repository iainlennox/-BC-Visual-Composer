import type { Process } from '../../../model';
import { JNL_LANES } from './common';

// Scenario: an unapplied payment of 1,000 is applied afterwards to an open invoice (partial).

export const salesApplyEntries: Process = {
  id: 'sales-apply-entries',
  name: 'Apply Posted Customer Entries',
  area: 'Sales',
  group: 'Customer Payments',
  summary:
    'Matching a payment that was posted without an application to an open invoice afterwards. Only the customer sub-ledger changes, through detailed entries. The G/L is only touched for discounts, tolerance, rounding or currency gains and losses.',
  scenario: 'Customer 10000 has open invoice 103031 (3,500) and an unapplied payment G02002 (−1,000). Apply 1,000 of the payment to the invoice.',
  lanes: JNL_LANES,
  layout: [
    { obj: 'GLSetup', lane: 0, row: 0.5 },
    { obj: 'Customer', lane: 0, row: 1.5 },
    { obj: 'CustPostingGroup', lane: 0, row: 4 },

    { obj: 'PageApplyCustEntries', lane: 1, row: 1 },
    { obj: 'GenJnlLine', lane: 1, row: 3 },

    { obj: 'CU226', lane: 2, row: 1 },
    { obj: 'CU12', lane: 2, row: 3 },

    { obj: 'CLE', lane: 3, row: 1 },
    { obj: 'DCLE', lane: 3, row: 2.3 },
    { obj: 'GLEntry', lane: 3, row: 3.6 },
  ],
  steps: [
    {
      title: 'Two open entries',
      narrative: 'The invoice and the payment are both open Cust. Ledger Entries. Their Remaining Amount is a FlowField that sums the Detailed Cust. Ledg. Entries.',
      touches: [
        { obj: 'CLE', op: 'R' },
        { obj: 'DCLE', op: 'R' },
      ],
      records: [
        {
          obj: 'CLE',
          op: 'R',
          rows: [
            { 'Entry No.': 2211, 'Document Type': 'Invoice', 'Document No.': '103031', Amount: 3500, 'Remaining Amount': 3500, Open: 'Yes' },
            { 'Entry No.': 2240, 'Document Type': 'Payment', 'Document No.': 'G02002', Amount: -1000, 'Remaining Amount': -1000, Open: 'Yes' },
          ],
        },
      ],
    },
    {
      title: 'Select entries on Apply Customer Entries',
      narrative:
        'From the payment entry the user opens Apply Entries and marks the invoice with Set Applies-to ID. This writes Applies-to ID (the user ID) and Amount to Apply onto the Cust. Ledger Entries themselves. Nothing is posted yet. This is also why two users applying the same entry at the same time get in each other\'s way.',
      touches: [
        { obj: 'PageApplyCustEntries', op: 'C' },
        { obj: 'CLE', op: 'M', detail: 'Applies-to ID, Amount to Apply' },
      ],
      flows: [{ from: 'PageApplyCustEntries', to: 'CLE', label: 'Set Applies-to ID' }],
      records: [
        {
          obj: 'CLE',
          op: 'M',
          rows: [
            { 'Entry No.': 2240, 'Applies-to ID': 'ADMIN', 'Amount to Apply': -1000 },
            { 'Entry No.': 2211, 'Applies-to ID': 'ADMIN', 'Amount to Apply': 1000 },
          ],
        },
      ],
    },
    {
      title: 'Post Application',
      narrative: 'Post Application asks for a posting date and document no., then runs CustEntry-Apply Posted Entries. It checks the entries (same customer, posting date allowed) and builds a Gen. Journal Line in memory for Gen. Jnl.-Post Line.',
      touches: [
        { obj: 'CU226', op: 'C' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Customer', op: 'R' },
        { obj: 'GenJnlLine', op: 'R', detail: 'in-memory, not stored' },
      ],
      flows: [
        { from: 'PageApplyCustEntries', to: 'CU226', label: 'Post Application' },
        { from: 'CU226', to: 'CU12', label: 'Gen. Jnl. Line' },
      ],
      events: ['Codeunit 226 "CustEntry-Apply Posted Entries": OnBeforePostApplyCustLedgEntry'],
    },
    {
      title: 'Create application detailed entries',
      narrative:
        'Gen. Jnl.-Post Line creates a pair of Application-type Detailed Cust. Ledg. Entries for 1,000 that cancel each other out. The payment closes (Open = No). The invoice stays open with 2,500 remaining. Applies-to ID and Amount to Apply are cleared.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'DCLE', op: 'I', detail: '2 × Application' },
        { obj: 'CLE', op: 'M', detail: 'Open, Closed by, Applies-to ID cleared' },
      ],
      flows: [
        { from: 'CU12', to: 'DCLE' },
        { from: 'CU12', to: 'CLE' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustPostApplyCustLedgEntry', 'Codeunit 226 "CustEntry-Apply Posted Entries": OnAfterPostApplyCustLedgEntry'],
      records: [
        {
          obj: 'DCLE',
          op: 'I',
          rows: [
            { 'Entry No.': 5560, 'Cust. Ledger Entry No.': 2240, 'Entry Type': 'Application', Amount: 1000, 'Applied Cust. Ledger Entry No.': 2240 },
            { 'Entry No.': 5561, 'Cust. Ledger Entry No.': 2211, 'Entry Type': 'Application', Amount: -1000, 'Applied Cust. Ledger Entry No.': 2240 },
          ],
        },
        {
          obj: 'CLE',
          op: 'M',
          rows: [
            { 'Entry No.': 2211, 'Remaining Amount': 2500, Open: 'Yes' },
            { 'Entry No.': 2240, 'Remaining Amount': 0, Open: 'No', 'Closed by Entry No.': 2211 },
          ],
        },
      ],
    },
    {
      title: 'G/L impact (only in special cases)',
      condition: 'Only when the application involves payment discount, payment tolerance, rounding, or FCY realized gains/losses. None of these apply in this sample.',
      narrative:
        'In a plain LCY application both entries already sit on the same Receivables account, so nothing changes in the G/L. The application is still recorded under a transaction number, which is what Unapply Entries uses later to reverse it.',
      touches: [
        { obj: 'CustPostingGroup', op: 'R', detail: 'Pmt. Disc. / Tolerance accounts' },
        { obj: 'GLEntry', op: 'I', detail: 'discount / tolerance / gains' },
      ],
    },
  ],
};
