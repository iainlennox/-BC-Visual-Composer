import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: credit memo for 1 returned chair, applied to the original invoice, with exact cost reversal.

export const salesCreditMemo: Process = {
  id: 'sales-credit-memo-post',
  name: 'Post Sales Credit Memo',
  area: 'Sales',
  group: 'Invoices & Credits',
  summary:
    'Crediting a customer for a returned item. The item comes back into stock at its original cost (exact cost reversal), revenue and VAT are reversed, and the credit is applied to the original invoice.',
  scenario:
    'Credit Memo 104001 for customer 10000: 1 × Guest Chair @ 200, Appl.-from Item Entry 3302, Applies-to Doc. No. = invoice 103030. VAT 25%.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3 },
    { obj: 'Item', lane: 0, row: 4.6 },
    { obj: 'InvPostingSetup', lane: 0, row: 5.6 },
    { obj: 'GenPostingSetup', lane: 0, row: 7 },
    { obj: 'VATPostingSetup', lane: 0, row: 8 },
    { obj: 'CustPostingGroup', lane: 0, row: 9 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },

    { obj: 'CU81', lane: 2, row: 0 },
    { obj: 'CU80', lane: 2, row: 2 },
    { obj: 'CU22', lane: 2, row: 4.8 },
    { obj: 'CU5802', lane: 2, row: 6.4 },
    { obj: 'CU12', lane: 2, row: 9.2 },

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
    { obj: 'NoSeriesCU', lane: 2, row: 3.2 },
    { obj: 'CU1303', lane: 1, row: 3 },
    { obj: 'CU815', lane: 2, row: 7.8 },
    { obj: 'InvPostingBuffer', lane: 1, row: 7.8 },
  ],
  steps: [
    {
      title: 'Credit memo is ready',
      narrative:
        'A Sales Header with Document Type = Credit Memo. It is often created from the posted invoice with Create Corrective Credit Memo (Correct Posted Sales Invoice, codeunit 1303). That action copies the invoice and fills in Applies-to Doc. No. on the header and Appl.-from Item Entry on the item line. The Cancel action goes further and also posts it.',
      condition: 'Correct Posted Sales Invoice only runs if the credit memo was created from the posted invoice',
      touches: [
        { obj: 'CU1303', op: 'C', detail: 'Create Corrective Credit Memo' },
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
      ],
      flows: [{ from: 'CU1303', to: 'SalesHeader', label: 'creates' }],
      records: [
        { obj: 'SalesHeader', op: 'R', rows: [{ 'Document Type': 'Credit Memo', 'No.': '104001', 'Sell-to Customer No.': '10000', 'Applies-to Doc. Type': 'Invoice', 'Applies-to Doc. No.': '103030' }] },
        { obj: 'SalesLine', op: 'R', rows: [{ 'Line No.': 10000, Type: 'Item', 'No.': '1100', Quantity: 1, 'Unit Price': 200, 'Appl.-from Item Entry': 3302 }] },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'Sales-Post (Yes/No) asks for confirmation. For a credit memo, the Ship flag stands for "Receive".',
      touches: [
        { obj: 'CU81', op: 'C' },
        { obj: 'SalesHeader', op: 'M', detail: 'Receive := true, Invoice := true' },
      ],
      flows: [
        { from: 'SalesHeader', to: 'CU81', label: 'Post' },
        { from: 'CU81', to: 'CU80' },
      ],
    },
    {
      title: 'Check the document',
      narrative: 'Standard checks run. If "Exact Cost Reversing Mandatory" is enabled in Sales & Receivables Setup, every item line must have an Appl.-from Item Entry.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesSetup', op: 'R', detail: 'Exact Cost Reversing Mandatory' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Customer', op: 'R' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M', detail: 'Posted Credit Memo Nos.' },
        { obj: 'SalesHeader', op: 'M', detail: 'Posting No., Return Receipt No.' },
      ],
      flows: [
        { from: 'CU80', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforePostSalesDoc'],
    },
    {
      title: 'Create a posted return receipt',
      condition: 'Only if "Return Receipt on Credit Memo" is enabled in Sales & Receivables Setup',
      narrative: 'A Return Receipt Header and lines are created as the physical "goods came back" document. A Return Order always creates one.',
      touches: [
        { obj: 'SalesSetup', op: 'R', detail: 'Return Receipt on Credit Memo' },
        { obj: 'ReturnRcptHeader', op: 'I' },
        { obj: 'ReturnRcptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'ReturnRcptHeader' },
        { from: 'CU80', to: 'ReturnRcptLine' },
      ],
    },
    {
      title: 'Bring the item back into stock',
      narrative:
        'Item Jnl.-Post Line creates a positive Item Ledger Entry. Its Entry Type is still Sale, but the quantity is positive. Because of Appl.-from Item Entry, a fixed cost application to the original outbound entry 3302 is recorded in Item Application Entry. That makes the return come back at exactly the original cost (120), not today\'s cost. The new entry stays Open, so the chair can be sold again.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I', detail: 'cost application from entry 3302' },
        { obj: 'ItemReg', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU22', label: 'Item Jnl. Line' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3330, 'Item No.': '1100', 'Entry Type': 'Sale', Quantity: 1, 'Remaining Quantity': 1, Open: 'Yes', 'Applies-from Entry': 3302 }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7840, 'Item Ledger Entry No.': 3330, 'Sales Amount (Actual)': -200, 'Cost Amount (Actual)': 120 }] },
        { obj: 'ItemAppEntry', op: 'I', rows: [{ 'Item Ledger Entry No.': 3330, 'Inbound Item Entry No.': 3330, 'Outbound Item Entry No.': 3302, 'Cost Application': 'Yes', Quantity: 1 }] },
      ],
    },
    {
      title: 'Reverse inventory cost in G/L',
      condition: 'Automatic Cost Posting on',
      narrative: 'The reverse of a sale: Inventory is debited and COGS is credited.',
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
            { 'Entry No.': 9180, ...GL.inventory, 'Document No.': '104501', Amount: 120 },
            { 'Entry No.': 9181, ...GL.cogs, 'Document No.': '104501', Amount: -120 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted credit memo',
      narrative: 'A Sales Cr.Memo Header and lines are inserted (tables 114/115). They keep the Applies-to Doc. No.',
      touches: [
        { obj: 'SalesCrMemoHeader', op: 'I' },
        { obj: 'SalesCrMemoLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesCrMemoHeader' },
        { from: 'CU80', to: 'SalesCrMemoLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforeSalesCrMemoHeaderInsert'],
      records: [{ obj: 'SalesCrMemoHeader', op: 'I', rows: [{ 'No.': '104501', 'Pre-Assigned No.': '104001', 'Applies-to Doc. No.': '103030', Amount: 200, 'Amount Including VAT': 250 }] }],
    },
    {
      title: 'Reverse revenue and VAT',
      narrative: 'The Sales account is debited and the Sales VAT account is debited. The VAT Entry has a positive base and amount, which reduces the VAT you owe.',
      touches: [
        { obj: 'CU815', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Sales Credit Memo Account' },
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
            { 'Entry No.': 9182, ...GL.sales, 'Document No.': '104501', Amount: 200 },
            { 'Entry No.': 9183, ...GL.salesVat, 'Document No.': '104501', Amount: 50 },
          ],
        },
        { obj: 'VATEntry', op: 'I', rows: [{ 'Entry No.': 4413, Type: 'Sale', 'Document Type': 'Credit Memo', Base: 200, Amount: 50 }] },
      ],
    },
    {
      title: 'Post customer credit & apply to invoice',
      narrative:
        'A Credit Memo-type Cust. Ledger Entry for −250 is created and Receivables is credited. Because Applies-to Doc. No. is set, Gen. Jnl.-Post Line also applies it to invoice 103030. Two Detailed Cust. Ledg. Entries of type Application are created, one on each entry. The credit memo closes, and the invoice\'s Remaining Amount drops to 3,250.',
      touches: [
        { obj: 'CU815', op: 'C', detail: 'balancing entry' },
        { obj: 'CU12', op: 'C' },
        { obj: 'CustPostingGroup', op: 'R' },
        { obj: 'CLE', op: 'I', detail: 'credit memo entry' },
        { obj: 'CLE', op: 'M', detail: 'invoice remaining / closed' },
        { obj: 'DCLE', op: 'I', detail: 'Initial Entry + 2 × Application' },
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
        'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustLedgEntryInsert',
        'Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
      ],
      records: [
        {
          obj: 'CLE',
          op: 'I',
          rows: [{ 'Entry No.': 2214, 'Document Type': 'Credit Memo', 'Document No.': '104501', Amount: -250, 'Remaining Amount': 0, Open: 'No', 'Closed by Entry No.': 2210 }],
        },
        {
          obj: 'DCLE',
          op: 'I',
          rows: [
            { 'Cust. Ledger Entry No.': 2214, 'Entry Type': 'Initial Entry', Amount: -250 },
            { 'Cust. Ledger Entry No.': 2214, 'Entry Type': 'Application', Amount: 250 },
            { 'Cust. Ledger Entry No.': 2210, 'Entry Type': 'Application', Amount: -250 },
          ],
        },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9184, ...GL.receivables, 'Document No.': '104501', Amount: -250 }] },
      ],
    },
    {
      title: 'Delete the credit memo document',
      narrative: 'Like an invoice, a credit memo document is always deleted after posting.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesLine', op: 'D' },
        { obj: 'SalesHeader', op: 'D' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnAfterPostSalesDoc'],
    },
  ],
};
