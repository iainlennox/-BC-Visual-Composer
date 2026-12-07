import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: return order, posted Receive & Invoice, credit left open on the customer.

export const salesReturnOrder: Process = {
  id: 'sales-return-order-post',
  name: 'Post Sales Return Order (Receive & Credit)',
  area: 'Sales',
  group: 'Invoices & Credits',
  summary:
    'The order-style version of a credit memo. Goods can be received and credited separately (like Ship / Invoice). A Return Receipt is always created, and a Return Reason can steer where the goods go and what they are worth.',
  scenario: 'Return Order 105001 for customer 10000: 1 × Desk @ 1,000, Return Reason DAMAGED, Appl.-from Item Entry 3301. Post → Receive and Invoice. Credit is left unapplied.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3 },
    { obj: 'ReturnReason', lane: 0, row: 4.3 },
    { obj: 'Item', lane: 0, row: 5.3 },
    { obj: 'InvPostingSetup', lane: 0, row: 6.3 },
    { obj: 'GenPostingSetup', lane: 0, row: 7.6 },
    { obj: 'VATPostingSetup', lane: 0, row: 8.6 },
    { obj: 'CustPostingGroup', lane: 0, row: 9.6 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },
    { obj: 'SalesHeaderArchive', lane: 1, row: 4.6 },

    { obj: 'CU81', lane: 2, row: 0 },
    { obj: 'CU80', lane: 2, row: 1.4 },
    { obj: 'CU414', lane: 2, row: 3.6 },
    { obj: 'CU22', lane: 2, row: 5.7 },
    { obj: 'CU5802', lane: 2, row: 6.9 },
    { obj: 'CU12', lane: 2, row: 9.3 },

    { obj: 'ReturnRcptHeader', lane: 3, row: 0 },
    { obj: 'ReturnRcptLine', lane: 3, row: 1 },
    { obj: 'SalesCrMemoHeader', lane: 3, row: 2.3 },
    { obj: 'SalesCrMemoLine', lane: 3, row: 3.3 },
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
    { obj: 'CU5063', lane: 2, row: 4.6 },
    { obj: 'CU815', lane: 2, row: 8.1 },
    { obj: 'InvPostingBuffer', lane: 1, row: 8.1 },
  ],
  steps: [
    {
      title: 'Return order is ready',
      narrative:
        'A Sales Header with Document Type = Return Order. Return Qty. to Receive and Qty. to Invoice drive posting. A Return Reason Code on the line can set a default location (e.g. a quarantine bin) or mark the goods as having zero inventory value.',
      touches: [
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
        { obj: 'ReturnReason', op: 'R', detail: 'Default Location, Inventory Value Zero' },
      ],
      records: [
        { obj: 'SalesLine', op: 'R', rows: [{ 'Line No.': 10000, 'No.': '1000', Quantity: 1, 'Return Qty. to Receive': 1, 'Unit Price': 1000, 'Return Reason Code': 'DAMAGED', 'Appl.-from Item Entry': 3301 }] },
      ],
    },
    {
      title: 'User presses Post → Receive and Invoice',
      narrative: 'Sales-Post (Yes/No) asks Receive, Invoice or Receive and Invoice. As with orders, you can receive now and credit later.',
      touches: [
        { obj: 'CU81', op: 'C' },
        { obj: 'SalesHeader', op: 'M', detail: 'Receive := true, Invoice := true' },
      ],
      flows: [
        { from: 'SalesHeader', to: 'CU81', label: 'Post' },
        { from: 'CU81', to: 'CU80', label: 'Receive & Invoice' },
      ],
    },
    {
      title: 'Check, number & archive',
      condition: 'Archiving only if Archive Return Orders is enabled',
      narrative: 'Standard checks run, including exact cost reversal if it is mandatory. A Return Receipt No. and Posting No. are assigned, and the order is released if it is Open.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesSetup', op: 'R', detail: 'Return Receipt Nos., Archive Return Orders' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Customer', op: 'R' },
        { obj: 'CU414', op: 'C', detail: 'only if Status = Open' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'SalesHeader', op: 'M', detail: 'Return Receipt No., Posting No.' },
        { obj: 'CU5063', op: 'C' },
        { obj: 'SalesHeaderArchive', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU414', label: 'release if open' },
        { from: 'CU80', to: 'CU5063', label: 'archive' }, { from: 'CU5063', to: 'SalesHeaderArchive' },
        { from: 'CU80', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforePostSalesDoc'],
    },
    {
      title: 'Create the posted return receipt',
      narrative: 'For a return order a Return Receipt is always created. It is the sales equivalent of a shipment, in the opposite direction.',
      touches: [
        { obj: 'ReturnRcptHeader', op: 'I' },
        { obj: 'ReturnRcptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'ReturnRcptHeader' },
        { from: 'CU80', to: 'ReturnRcptLine' },
      ],
      records: [{ obj: 'ReturnRcptHeader', op: 'I', rows: [{ 'No.': '106001', 'Return Order No.': '105001', 'Sell-to Customer No.': '10000' }] }],
    },
    {
      title: 'Receive the item back',
      narrative: 'A positive Item Ledger Entry is created and applied (as a cost application) to the original sale entry 3301, so the desk comes back at its original cost of 600. Return Reason with Inventory Value Zero would instead bring it back at zero value.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
        { obj: 'ReturnRcptLine', op: 'M', detail: 'Item Rcpt. Entry No.' },
      ],
      flows: [
        { from: 'CU80', to: 'CU22', label: 'Item Jnl. Line' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3340, 'Item No.': '1000', 'Entry Type': 'Sale', 'Document Type': 'Sales Return Receipt', Quantity: 1, Open: 'Yes', 'Return Reason Code': 'DAMAGED' }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7850, 'Item Ledger Entry No.': 3340, 'Sales Amount (Actual)': -1000, 'Cost Amount (Actual)': 600 }] },
      ],
    },
    {
      title: 'Reverse inventory cost in G/L',
      condition: 'Automatic Cost Posting on',
      narrative: 'Inventory is debited and COGS is credited.',
      touches: [
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R' },
        { obj: 'GenPostingSetup', op: 'R' },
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
            { 'Entry No.': 9190, ...GL.inventory, 'Document No.': '104502', Amount: 600 },
            { 'Entry No.': 9191, ...GL.cogs, 'Document No.': '104502', Amount: -600 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted credit memo',
      narrative: 'A Sales Cr.Memo Header is created with Return Order No. = 105001.',
      touches: [
        { obj: 'SalesCrMemoHeader', op: 'I' },
        { obj: 'SalesCrMemoLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesCrMemoHeader' },
        { from: 'CU80', to: 'SalesCrMemoLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforeSalesCrMemoHeaderInsert'],
      records: [{ obj: 'SalesCrMemoHeader', op: 'I', rows: [{ 'No.': '104502', 'Return Order No.': '105001', Amount: 1000, 'Amount Including VAT': 1250 }] }],
    },
    {
      title: 'Reverse revenue & VAT, credit the customer',
      narrative:
        'Sales and Sales VAT are debited, a VAT Entry is created, and an open Credit Memo-type Cust. Ledger Entry for −1,250 is created against Receivables. No Applies-to Doc. No. was set, so the credit stays open until it is applied or refunded.',
      touches: [
        { obj: 'CU815', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'CustPostingGroup', op: 'R' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
        { obj: 'CLE', op: 'I' },
        { obj: 'DCLE', op: 'I' },
        { obj: 'GLReg', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU815', label: 'Invoice Posting' },
        { from: 'CU815', to: 'InvPostingBuffer', label: 'prepare lines' },
        { from: 'CU815', to: 'CU12', label: 'per buffer line' },
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'VATEntry' },
        { from: 'CU12', to: 'CLE' },
        { from: 'CU12', to: 'DCLE' },
        { from: 'CU12', to: 'GLReg' },
      ],
      events: [
        'Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost',
        'Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9192, ...GL.sales, 'Document No.': '104502', Amount: 1000 },
            { 'Entry No.': 9193, ...GL.salesVat, 'Document No.': '104502', Amount: 250 },
            { 'Entry No.': 9194, ...GL.receivables, 'Document No.': '104502', Amount: -1250 },
          ],
        },
        { obj: 'CLE', op: 'I', rows: [{ 'Entry No.': 2215, 'Document Type': 'Credit Memo', 'Document No.': '104502', Amount: -1250, 'Remaining Amount': -1250, Open: 'Yes' }] },
      ],
    },
    {
      title: 'Finish and clean up',
      narrative: 'The return order is fully received and credited, so it is deleted.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesLine', op: 'D' },
        { obj: 'SalesHeader', op: 'D' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnAfterPostSalesDoc'],
    },
  ],
};
