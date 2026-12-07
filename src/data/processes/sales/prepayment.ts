import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: 30% prepayment invoice on a sales order.

export const salesPrepayment: Process = {
  id: 'sales-prepayment-invoice',
  name: 'Post Prepayment Invoice',
  area: 'Sales',
  group: 'Orders',
  summary:
    'Invoicing the customer for a percentage up front, before anything ships. The amount goes to a prepayment (liability) account instead of revenue, and the order stays open.',
  scenario: 'Order 101007 for customer 10000: 2 × Desk @ 1,000, Prepayment % = 30. Post Prepayment Invoice. VAT 25%.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3 },
    { obj: 'GenPostingSetup', lane: 0, row: 4.5 },
    { obj: 'VATPostingSetup', lane: 0, row: 5.5 },
    { obj: 'CustPostingGroup', lane: 0, row: 6.5 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },

    { obj: 'CU443', lane: 2, row: 0 },
    { obj: 'CU442', lane: 2, row: 2 },
    { obj: 'CU414', lane: 2, row: 3.3 },
    { obj: 'CU12', lane: 2, row: 5.6 },

    { obj: 'SalesInvHeader', lane: 3, row: 1.5 },
    { obj: 'SalesInvLine', lane: 3, row: 2.5 },

    { obj: 'GLEntry', lane: 4, row: 3.8 },
    { obj: 'VATEntry', lane: 4, row: 4.8 },
    { obj: 'CLE', lane: 4, row: 5.8 },
    { obj: 'DCLE', lane: 4, row: 6.8 },
    { obj: 'GLReg', lane: 4, row: 7.8 },
    { obj: 'NoSeriesCU', lane: 2, row: 4.4 },
  ],
  steps: [
    {
      title: 'Order with a prepayment %',
      narrative:
        'Prepayment % on the header (defaulted from the customer, or from a Sales Prepayment % set up for the item) is copied to the lines. Each line gets a Prepmt. Line Amount. The prepayment G/L account comes from General Posting Setup → Sales Prepayments Account, using the line\'s posting groups.',
      touches: [
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
      ],
      records: [
        { obj: 'SalesHeader', op: 'R', rows: [{ 'No.': '101007', 'Sell-to Customer No.': '10000', 'Prepayment %': 30, 'Prepmt. Due Date': '2026-12-14' }] },
        { obj: 'SalesLine', op: 'R', rows: [{ 'Line No.': 10000, 'No.': '1000', Quantity: 2, 'Line Amount': 2000, 'Prepayment %': 30, 'Prepmt. Line Amount': 600, 'Prepmt. Amt. Inv.': 0 }] },
      ],
    },
    {
      title: 'User presses Post Prepayment Invoice',
      narrative: 'Sales-Post Prepayment (Yes/No) confirms, then runs Sales-Post Prepayments. This is a separate engine from Sales-Post (codeunit 80).',
      touches: [{ obj: 'CU443', op: 'C' }],
      flows: [
        { from: 'SalesHeader', to: 'CU443', label: 'Post Prepmt. Invoice' },
        { from: 'CU443', to: 'CU442', label: 'Invoice' },
      ],
    },
    {
      title: 'Check, release & number',
      narrative:
        'Checks that there is unbilled prepayment, that the posting date is allowed and that the customer is not blocked. The order is released, and its Status becomes Pending Prepayment until the prepayment invoices are paid. A Prepayment No. is drawn from Posted Prepmt. Inv. Nos.',
      touches: [
        { obj: 'CU442', op: 'C' },
        { obj: 'SalesSetup', op: 'R', detail: 'Posted Prepmt. Inv. Nos.' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Customer', op: 'R' },
        { obj: 'CU414', op: 'C', detail: 'Status → Pending Prepayment' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'SalesHeader', op: 'M', detail: 'Prepayment No., Status' },
      ],
      flows: [
        { from: 'CU442', to: 'CU414', label: 'release' },
        { from: 'CU442', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
    },
    {
      title: 'Create the posted prepayment invoice',
      narrative:
        'A prepayment invoice is stored in the normal Sales Invoice Header and Line tables, with Prepayment Invoice = Yes and Prepayment Order No. set. Its lines are grouped per prepayment G/L account, not per item.',
      touches: [
        { obj: 'SalesInvHeader', op: 'I' },
        { obj: 'SalesInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU442', to: 'SalesInvHeader' },
        { from: 'CU442', to: 'SalesInvLine' },
      ],
      records: [
        { obj: 'SalesInvHeader', op: 'I', rows: [{ 'No.': 'PPI-0001', 'Prepayment Invoice': 'Yes', 'Prepayment Order No.': '101007', Amount: 600, 'Amount Including VAT': 750 }] },
        { obj: 'SalesInvLine', op: 'I', rows: [{ 'Document No.': 'PPI-0001', Type: 'G/L Account', 'No.': '2430', Description: 'Customer Prepayments', Amount: 600 }] },
      ],
    },
    {
      title: 'Post prepayment and VAT to G/L',
      narrative: 'The prepayment amount is credited to the Sales Prepayments Account. This is a liability, because nothing has been delivered yet. VAT is posted the same way as on a normal invoice.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Sales Prepayments Account' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
      ],
      flows: [
        { from: 'CU442', to: 'CU12', label: 'Gen. Jnl. Line' },
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'VATEntry' },
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9160, ...GL.prepayments, 'Document No.': 'PPI-0001', Amount: -600 },
            { 'Entry No.': 9161, ...GL.salesVat, 'Document No.': 'PPI-0001', Amount: -150 },
          ],
        },
        { obj: 'VATEntry', op: 'I', rows: [{ 'Entry No.': 4412, Type: 'Sale', 'Document No.': 'PPI-0001', Base: -600, Amount: -150 }] },
      ],
    },
    {
      title: 'Post the customer entry',
      narrative: 'A normal invoice-type Cust. Ledger Entry (Prepayment = Yes) is created for the amount including VAT, and Receivables is debited. The customer can now pay it like any other invoice.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'CustPostingGroup', op: 'R' },
        { obj: 'CLE', op: 'I' },
        { obj: 'DCLE', op: 'I' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'GLReg', op: 'I' },
      ],
      flows: [
        { from: 'CU12', to: 'CLE' },
        { from: 'CU12', to: 'DCLE' },
        { from: 'CU12', to: 'GLReg' },
      ],
      records: [
        { obj: 'CLE', op: 'I', rows: [{ 'Entry No.': 2212, 'Document Type': 'Invoice', 'Document No.': 'PPI-0001', Prepayment: 'Yes', Amount: 750, Open: 'Yes' }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9162, ...GL.receivables, 'Document No.': 'PPI-0001', Amount: 750 }] },
      ],
    },
    {
      title: 'Update the order (it stays open)',
      narrative:
        'Prepmt. Amt. Inv. is updated on the lines. Later, when the order is invoiced with Sales-Post, the final invoice deducts the prepayment: Sales Prepayments Account is debited and the remaining amount goes to Receivables. If "Check Prepmt. when Posting" is enabled, shipping is blocked until the prepayment is paid.',
      touches: [
        { obj: 'SalesLine', op: 'M', detail: 'Prepmt. Amt. Inv., Prepmt. Amount Inv. Incl. VAT' },
        { obj: 'SalesHeader', op: 'M', detail: 'Last Prepayment No.' },
      ],
      records: [{ obj: 'SalesLine', op: 'M', rows: [{ 'Line No.': 10000, 'Prepmt. Line Amount': 600, 'Prepmt. Amt. Inv.': 600, 'Prepmt. Amount Inv. Incl. VAT': 750 }] }],
    },
  ],
};
