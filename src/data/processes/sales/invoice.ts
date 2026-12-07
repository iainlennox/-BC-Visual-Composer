import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: a direct Sales Invoice document (no order) with an item line and a G/L account line.

export const salesInvoice: Process = {
  id: 'sales-invoice-post',
  name: 'Post Sales Invoice',
  area: 'Sales',
  group: 'Invoices & Credits',
  summary:
    'Posting a Sales Invoice document directly, without an order. It ships and invoices in one go. Also shows how a G/L Account line posts straight to its own account.',
  scenario: 'Invoice 103101 for customer 10000: 1 × Desk @ 1,000 plus a G/L Account line 6810 Delivery Charges @ 100. VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3 },
    { obj: 'Item', lane: 0, row: 4.5 },
    { obj: 'InvPostingSetup', lane: 0, row: 5.5 },
    { obj: 'GLAccount', lane: 0, row: 6.8 },
    { obj: 'GenPostingSetup', lane: 0, row: 7.8 },
    { obj: 'VATPostingSetup', lane: 0, row: 8.8 },
    { obj: 'CustPostingGroup', lane: 0, row: 9.8 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },

    { obj: 'CU81', lane: 2, row: 0 },
    { obj: 'CU80', lane: 2, row: 1.4 },
    { obj: 'CU414', lane: 2, row: 3.6 },
    { obj: 'CU22', lane: 2, row: 5 },
    { obj: 'CU5802', lane: 2, row: 6.6 },
    { obj: 'CU12', lane: 2, row: 9.2 },

    { obj: 'SalesShptHeader', lane: 3, row: 0 },
    { obj: 'SalesShptLine', lane: 3, row: 1 },
    { obj: 'SalesInvHeader', lane: 3, row: 2.3 },
    { obj: 'SalesInvLine', lane: 3, row: 3.3 },
    { obj: 'ILE', lane: 3, row: 4.6 },
    { obj: 'ValueEntry', lane: 3, row: 5.6 },
    { obj: 'ItemAppEntry', lane: 3, row: 6.6 },
    { obj: 'ItemReg', lane: 3, row: 7.6 },

    { obj: 'GLItemRel', lane: 4, row: 6 },
    { obj: 'GLEntry', lane: 4, row: 7.4 },
    { obj: 'VATEntry', lane: 4, row: 8.4 },
    { obj: 'CLE', lane: 4, row: 9.4 },
    { obj: 'DCLE', lane: 4, row: 10.4 },
    { obj: 'GLReg', lane: 4, row: 11.4 },
    { obj: 'NoSeriesCU', lane: 2, row: 2.6 },
    { obj: 'CU60', lane: 1, row: 2.6 },
    { obj: 'CU815', lane: 2, row: 8 },
    { obj: 'InvPostingBuffer', lane: 1, row: 8 },
  ],
  steps: [
    {
      title: 'Sales invoice is ready',
      narrative: 'A Sales Header with Document Type = Invoice. Lines can be of type Item, G/L Account, Resource, Fixed Asset or Charge (Item). Each type takes a different route when posted.',
      touches: [
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
      ],
      records: [
        {
          obj: 'SalesLine',
          op: 'R',
          rows: [
            { 'Line No.': 10000, Type: 'Item', 'No.': '1000', Description: 'Desk', Quantity: 1, 'Unit Price': 1000, 'Line Amount': 1000 },
            { 'Line No.': 20000, Type: 'G/L Account', 'No.': '6810', Description: 'Delivery Charges', Quantity: 1, 'Unit Price': 100, 'Line Amount': 100 },
          ],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'For an invoice there is no Ship/Invoice choice. Sales-Post (Yes/No) only asks for confirmation and sets both Ship and Invoice to true.',
      touches: [
        { obj: 'CU81', op: 'C' },
        { obj: 'SalesHeader', op: 'M', detail: 'Ship := true, Invoice := true' },
      ],
      flows: [
        { from: 'SalesHeader', to: 'CU81', label: 'Post' },
        { from: 'CU81', to: 'CU80' },
      ],
    },
    {
      title: 'Check the document',
      narrative: 'Standard checks run (plus invoice discount recalculation if Calc. Inv. Discount is enabled). The G/L account on the G/L line must be a Posting account, not blocked, and (for most setups) allow Direct Posting.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesSetup', op: 'R' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Customer', op: 'R' },
        { obj: 'GLAccount', op: 'R', detail: 'Account Type, Blocked, Direct Posting' },
        { obj: 'CU414', op: 'C', detail: 'only if Status = Open' },
        { obj: 'CU60', op: 'C', detail: 'only if Calc. Inv. Discount is enabled' },
      ],
      flows: [
        { from: 'CU80', to: 'CU414', label: 'release if open' },
        { from: 'CU80', to: 'CU60', label: 'invoice discount' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforePostSalesDoc'],
    },
    {
      title: 'Assign posted numbers',
      narrative:
        'The unposted invoice number (103101) is not reused. A Posting No. is drawn from Posted Invoice Nos., and the posted invoice keeps the original number in Pre-Assigned No.',
      touches: [
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'SalesHeader', op: 'M', detail: 'Posting No., Shipping No.' },
      ],
      flows: [
        { from: 'CU80', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
    },
    {
      title: 'Create a posted shipment',
      condition: 'Only if "Shipment on Invoice" is enabled in Sales & Receivables Setup',
      narrative: 'With Shipment on Invoice, a posted shipment is created for the item line, so you still have a delivery document. Without it, the item ledger entry refers to the invoice instead.',
      touches: [
        { obj: 'SalesSetup', op: 'R', detail: 'Shipment on Invoice' },
        { obj: 'SalesShptHeader', op: 'I' },
        { obj: 'SalesShptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesShptHeader' },
        { from: 'CU80', to: 'SalesShptLine' },
      ],
    },
    {
      title: 'Post the item line',
      narrative: 'Only the Item line goes through Item Jnl.-Post Line, and it is shipped and invoiced at once. The Value Entry holds actual cost straight away. The G/L Account line skips this step completely.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU22', label: 'Item line only' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3320, 'Item No.': '1000', 'Entry Type': 'Sale', Quantity: -1, 'Invoiced Quantity': -1 }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7830, 'Item Ledger Entry No.': 3320, 'Sales Amount (Actual)': 1000, 'Cost Amount (Actual)': -600 }] },
      ],
    },
    {
      title: 'Post inventory cost to G/L',
      condition: 'Automatic Cost Posting on',
      narrative: 'COGS is debited and Inventory is credited for the desk\'s cost.',
      touches: [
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
            { 'Entry No.': 9170, ...GL.cogs, 'Document No.': '103032', Amount: 600 },
            { 'Entry No.': 9171, ...GL.inventory, 'Document No.': '103032', Amount: -600 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted invoice',
      narrative: 'A Sales Invoice Header and lines are inserted. Order No. is blank because there was no order.',
      touches: [
        { obj: 'SalesInvHeader', op: 'I' },
        { obj: 'SalesInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesInvHeader' },
        { from: 'CU80', to: 'SalesInvLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforeSalesInvHeaderInsert'],
      records: [{ obj: 'SalesInvHeader', op: 'I', rows: [{ 'No.': '103032', 'Pre-Assigned No.': '103101', 'Order No.': '', Amount: 1100, 'Amount Including VAT': 1375 }] }],
    },
    {
      title: 'Post revenue and VAT',
      narrative:
        'The item line credits the Sales Account from General Posting Setup. The G/L Account line credits its own account (6810), without looking up a sales account. Both lines carry VAT, so VAT is calculated on 1,100.',
      touches: [
        { obj: 'CU815', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Sales Account (item line)' },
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
            { 'Entry No.': 9172, ...GL.sales, 'Document No.': '103032', Amount: -1000 },
            { 'Entry No.': 9173, ...GL.delivery, 'Document No.': '103032', Amount: -100 },
            { 'Entry No.': 9174, ...GL.salesVat, 'Document No.': '103032', Amount: -275 },
          ],
        },
      ],
    },
    {
      title: 'Post the customer balance',
      narrative: 'The Cust. Ledger Entry, Detailed Cust. Ledg. Entry and Receivables debit are created, followed by the G/L Register.',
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
        { obj: 'CLE', op: 'I', rows: [{ 'Entry No.': 2213, 'Document Type': 'Invoice', 'Document No.': '103032', Amount: 1375, Open: 'Yes' }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9175, ...GL.receivables, 'Document No.': '103032', Amount: 1375 }] },
      ],
    },
    {
      title: 'Delete the invoice document',
      narrative: 'A sales invoice document is always fully posted (there is no partial posting), so the header and lines are always deleted.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesLine', op: 'D' },
        { obj: 'SalesHeader', op: 'D' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnAfterPostSalesDoc'],
    },
  ],
};
