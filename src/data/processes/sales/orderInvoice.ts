import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: the order shipped in "Ship only" is now invoiced.

export const salesOrderInvoice: Process = {
  id: 'sales-order-invoice',
  name: 'Invoice a Shipped Order',
  area: 'Sales',
  group: 'Orders',
  summary:
    'Invoicing an order that has already been shipped. No new item movement: the existing item ledger entries get actual-cost value entries, and the invoice, VAT, customer and G/L entries are created.',
  scenario: 'Order 101006 was shipped on shipment 102046 (2 × Desk, 4 × Guest Chair). Post → Invoice. VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3 },
    { obj: 'InvSetup', lane: 0, row: 5 },
    { obj: 'InvPostingSetup', lane: 0, row: 6 },
    { obj: 'GenPostingSetup', lane: 0, row: 7.3 },
    { obj: 'VATPostingSetup', lane: 0, row: 8.3 },
    { obj: 'CustPostingGroup', lane: 0, row: 9.3 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },

    { obj: 'CU81', lane: 2, row: 0 },
    { obj: 'CU80', lane: 2, row: 2 },
    { obj: 'CU22', lane: 2, row: 4.4 },
    { obj: 'CU5802', lane: 2, row: 5.8 },
    { obj: 'CU12', lane: 2, row: 8.5 },

    { obj: 'SalesInvHeader', lane: 3, row: 0.5 },
    { obj: 'SalesInvLine', lane: 3, row: 1.5 },
    { obj: 'SalesShptLine', lane: 3, row: 3 },
    { obj: 'ILE', lane: 3, row: 4.2 },
    { obj: 'ValueEntry', lane: 3, row: 5.2 },

    { obj: 'GLItemRel', lane: 4, row: 5.5 },
    { obj: 'GLEntry', lane: 4, row: 6.8 },
    { obj: 'VATEntry', lane: 4, row: 7.8 },
    { obj: 'CLE', lane: 4, row: 8.8 },
    { obj: 'DCLE', lane: 4, row: 9.8 },
    { obj: 'GLReg', lane: 4, row: 10.8 },
    { obj: 'NoSeriesCU', lane: 2, row: 3.1 },
    { obj: 'CU815', lane: 2, row: 7.3 },
    { obj: 'InvPostingBuffer', lane: 1, row: 7.3 },
  ],
  steps: [
    {
      title: 'Shipped order is ready to invoice',
      narrative: 'Every line has Quantity Shipped = Quantity, and Qty. to Invoice is filled in. The posted shipment already exists. Its item ledger entries hold expected cost only.',
      touches: [
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
        { obj: 'SalesShptLine', op: 'R' },
      ],
      records: [
        {
          obj: 'SalesLine',
          op: 'R',
          rows: [
            { 'Line No.': 10000, 'No.': '1000', Quantity: 2, 'Quantity Shipped': 2, 'Qty. to Invoice': 2, 'Quantity Invoiced': 0, 'Line Amount': 2000 },
            { 'Line No.': 20000, 'No.': '1100', Quantity: 4, 'Quantity Shipped': 4, 'Qty. to Invoice': 4, 'Quantity Invoiced': 0, 'Line Amount': 800 },
          ],
        },
      ],
    },
    {
      title: 'User presses Post → Invoice',
      narrative: 'Sales-Post (Yes/No) sets Ship = false and Invoice = true. Because nothing is left to ship, only the invoice part runs.',
      touches: [
        { obj: 'CU81', op: 'C' },
        { obj: 'SalesHeader', op: 'M', detail: 'Ship := false, Invoice := true' },
      ],
      flows: [
        { from: 'SalesHeader', to: 'CU81', label: 'Post' },
        { from: 'CU81', to: 'CU80', label: 'Invoice' },
      ],
    },
    {
      title: 'Check & assign invoice number',
      narrative: 'Standard checks run, plus a check that there is shipped-not-invoiced quantity to invoice. A Posting No. is drawn from Posted Invoice Nos.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesSetup', op: 'R' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Customer', op: 'R', detail: 'Blocked = Invoice / All' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'SalesHeader', op: 'M', detail: 'Posting No.' },
      ],
      flows: [
        { from: 'CU80', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforePostSalesDoc'],
    },
    {
      title: 'Create the posted invoice',
      narrative: 'A Sales Invoice Header and lines are inserted. Each invoice line remembers which shipment line it invoiced.',
      touches: [
        { obj: 'SalesInvHeader', op: 'I' },
        { obj: 'SalesInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesInvHeader' },
        { from: 'CU80', to: 'SalesInvLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforeSalesInvHeaderInsert'],
      records: [{ obj: 'SalesInvHeader', op: 'I', rows: [{ 'No.': '103031', 'Order No.': '101006', Amount: 2800, 'Amount Including VAT': 3500 }] }],
    },
    {
      title: 'Invoice the existing item entries',
      narrative:
        'For each line an Item Journal Line with Quantity 0 and Invoiced Quantity > 0 is posted against the shipment\'s item ledger entry. No new Item Ledger Entry is created. A new Value Entry moves the value from expected to actual: it reverses Cost/Sales Amount (Expected) and adds Cost/Sales Amount (Actual). The ILE\'s Invoiced Quantity is updated, and so is Quantity Invoiced on the shipment line.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'ILE', op: 'M', detail: 'Invoiced Quantity, Completely Invoiced' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'SalesShptLine', op: 'M', detail: 'Quantity Invoiced' },
      ],
      flows: [
        { from: 'CU80', to: 'CU22', label: 'Item Jnl. Line (Qty 0)' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
      ],
      records: [
        {
          obj: 'ValueEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 7821, 'Item Ledger Entry No.': 3311, 'Cost Amount (Expected)': 1200, 'Cost Amount (Actual)': -1200, 'Sales Amount (Expected)': -2000, 'Sales Amount (Actual)': 2000 },
            { 'Entry No.': 7822, 'Item Ledger Entry No.': 3312, 'Cost Amount (Expected)': 480, 'Cost Amount (Actual)': -480, 'Sales Amount (Expected)': -800, 'Sales Amount (Actual)': 800 },
          ],
        },
        {
          obj: 'ILE',
          op: 'M',
          rows: [
            { 'Entry No.': 3311, Quantity: -2, 'Invoiced Quantity': -2, 'Completely Invoiced': 'Yes' },
            { 'Entry No.': 3312, Quantity: -4, 'Invoiced Quantity': -4, 'Completely Invoiced': 'Yes' },
          ],
        },
      ],
    },
    {
      title: 'Post actual cost to G/L',
      condition: 'Automatic Cost Posting on. If expected cost was posted at shipment, the interim entries are reversed here as well.',
      narrative: 'The actual cost is now posted: COGS is debited and Inventory is credited.',
      touches: [
        { obj: 'InvSetup', op: 'R' },
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'COGS Account' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'GLItemRel', op: 'I' },
      ],
      flows: [
        { from: 'CU22', to: 'CU5802', label: 'Value Entry' },
        { from: 'CU5802', to: 'CU12' },
        { from: 'CU5802', to: 'GLItemRel' },
        { from: 'CU12', to: 'GLEntry' },
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9150, ...GL.cogs, 'Document No.': '103031', Amount: 1680 },
            { 'Entry No.': 9151, ...GL.inventory, 'Document No.': '103031', Amount: -1680 },
          ],
        },
      ],
    },
    {
      title: 'Post revenue and VAT',
      narrative: 'The invoice posting buffer credits the Sales account and posts VAT, exactly as in a Ship & Invoice posting.',
      touches: [
        { obj: 'CU815', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Sales Account' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU815', label: 'Invoice Posting' },
        { from: 'CU815', to: 'InvPostingBuffer', label: 'prepare lines' },
        { from: 'CU815', to: 'CU12', label: 'per buffer line' },
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'VATEntry' },
      ],
      events: [
        'Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9152, ...GL.sales, 'Document No.': '103031', Amount: -2800 },
            { 'Entry No.': 9153, ...GL.salesVat, 'Document No.': '103031', Amount: -700 },
          ],
        },
        { obj: 'VATEntry', op: 'I', rows: [{ 'Entry No.': 4411, Type: 'Sale', 'Document No.': '103031', Base: -2800, Amount: -700 }] },
      ],
    },
    {
      title: 'Post the customer balance',
      narrative: 'A Cust. Ledger Entry and a Detailed Cust. Ledg. Entry are created, and Receivables is debited. The G/L Register closes the transaction.',
      touches: [
        { obj: 'CU815', op: 'C', detail: 'balancing entry' },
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
        { from: 'CU815', to: 'CU12', label: 'customer entry' },
      ],
      events: [
        'Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
      ],
      records: [
        { obj: 'CLE', op: 'I', rows: [{ 'Entry No.': 2211, 'Customer No.': '10000', 'Document Type': 'Invoice', 'Document No.': '103031', Amount: 3500, Open: 'Yes' }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9154, ...GL.receivables, 'Document No.': '103031', Amount: 3500 }] },
      ],
    },
    {
      title: 'Order is complete: delete it',
      narrative: 'Every line is now fully shipped and fully invoiced, so the order is deleted. The posted shipment and posted invoice are its full history.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesLine', op: 'D' },
        { obj: 'SalesHeader', op: 'D' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnAfterPostSalesDoc'],
    },
  ],
};
