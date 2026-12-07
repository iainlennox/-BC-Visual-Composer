import type { Process } from '../../../model';
import { DATE, DOC_LANES } from './common';

// Scenario: sales order with two item lines, posted Ship & Invoice.
// 25% VAT, Automatic Cost Posting = Yes. Amounts are illustrative sample data.

export const salesPost: Process = {
  id: 'sales-order-post',
  name: 'Post Sales Order (Ship & Invoice)',
  area: 'Sales',
  group: 'Orders',
  summary:
    'What happens when you press Post → Ship and Invoice on a sales order: from Sales Header to posted documents, item, customer, VAT and G/L ledgers.',
  scenario:
    'Order 101005 for customer 10000, 2 × Desk (1000) @ 1,000 and 4 × Guest Chair (1100) @ 200. VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.3 },
    { obj: 'Item', lane: 0, row: 5 },
    { obj: 'InvSetup', lane: 0, row: 6 },
    { obj: 'InvPostingSetup', lane: 0, row: 7 },
    { obj: 'GenPostingSetup', lane: 0, row: 8.3 },
    { obj: 'VATPostingSetup', lane: 0, row: 9.3 },
    { obj: 'CustPostingGroup', lane: 0, row: 10.3 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },
    { obj: 'SalesHeaderArchive', lane: 1, row: 4.6 },

    { obj: 'CU81', lane: 2, row: 0 },
    { obj: 'CU80', lane: 2, row: 1.4 },
    { obj: 'CU414', lane: 2, row: 3.6 },
    { obj: 'CU22', lane: 2, row: 5.7 },
    { obj: 'CU5802', lane: 2, row: 6.9 },
    { obj: 'CU12', lane: 2, row: 9.3 },

    { obj: 'SalesShptHeader', lane: 3, row: 0 },
    { obj: 'SalesShptLine', lane: 3, row: 1 },
    { obj: 'SalesInvHeader', lane: 3, row: 2.3 },
    { obj: 'SalesInvLine', lane: 3, row: 3.3 },
    { obj: 'ILE', lane: 3, row: 4.8 },
    { obj: 'ValueEntry', lane: 3, row: 5.8 },
    { obj: 'ItemAppEntry', lane: 3, row: 6.8 },
    { obj: 'ItemReg', lane: 3, row: 7.8 },

    { obj: 'GLItemRel', lane: 4, row: 6.3 },
    { obj: 'GLEntry', lane: 4, row: 7.8 },
    { obj: 'VATEntry', lane: 4, row: 8.8 },
    { obj: 'CLE', lane: 4, row: 9.8 },
    { obj: 'DCLE', lane: 4, row: 10.8 },
    { obj: 'GLReg', lane: 4, row: 11.8 },
    { obj: 'NoSeriesCU', lane: 2, row: 2.6 },
    { obj: 'CU5063', lane: 2, row: 4.6 },
    { obj: 'CU60', lane: 1, row: 2.6 },
    { obj: 'CU815', lane: 2, row: 8.1 },
    { obj: 'InvPostingBuffer', lane: 1, row: 8.1 },
  ],
  steps: [
    {
      title: 'Sales order is ready',
      narrative:
        'You start from an open Sales Header (Document Type = Order) and its Sales Lines. Nothing has been posted yet. Qty. to Ship and Qty. to Invoice on each line decide how much gets posted.',
      touches: [
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
      ],
      records: [
        {
          obj: 'SalesHeader',
          op: 'R',
          rows: [{ 'Document Type': 'Order', 'No.': '101005', 'Sell-to Customer No.': '10000', 'Posting Date': DATE, Status: 'Released' }],
        },
        {
          obj: 'SalesLine',
          op: 'R',
          rows: [
            { 'Line No.': 10000, Type: 'Item', 'No.': '1000', Description: 'Desk', Quantity: 2, 'Qty. to Ship': 2, 'Unit Price': 1000, 'Line Amount': 2000 },
            { 'Line No.': 20000, Type: 'Item', 'No.': '1100', Description: 'Guest Chair', Quantity: 4, 'Qty. to Ship': 4, 'Unit Price': 200, 'Line Amount': 800 },
          ],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative:
        'The Post action runs Sales-Post (Yes/No). For an order it asks Ship, Invoice or Ship and Invoice, sets the Ship and Invoice flags on the header, and then runs Sales-Post (codeunit 80) with the header as its record.',
      touches: [
        { obj: 'CU81', op: 'C' },
        { obj: 'SalesHeader', op: 'M', detail: 'Ship := true, Invoice := true' },
      ],
      flows: [
        { from: 'SalesHeader', to: 'CU81', label: 'Post' },
        { from: 'CU81', to: 'CU80', label: 'Ship & Invoice' },
      ],
      events: ['Codeunit 81 "Sales-Post (Yes/No)": OnBeforeConfirmSalesPost'],
    },
    {
      title: 'Check the document',
      narrative:
        'Sales-Post checks the document before anything is written: is the posting date in the allowed range, is the customer blocked, are mandatory fields filled in, do dimensions follow the posting rules, is there anything to post at all? If the order is still Open it is released first. If Calc. Inv. Discount is enabled in Sales & Receivables Setup, Sales-Calc. Discount recalculates the invoice discount. Any error here stops posting before a single entry is created.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesSetup', op: 'R' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Customer', op: 'R', detail: 'Blocked check' },
        { obj: 'SalesLine', op: 'R' },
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
      title: 'Assign posted document numbers',
      narrative:
        'Numbers for the posted shipment (Shipping No.) and posted invoice (Posting No.) are drawn from the number series set in Sales & Receivables Setup and stored on the Sales Header.',
      touches: [
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M', detail: 'Last No. Used advanced' },
        { obj: 'SalesHeader', op: 'M', detail: 'Shipping No. / Posting No.' },
      ],
      flows: [
        { from: 'CU80', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      records: [
        {
          obj: 'SalesHeader',
          op: 'M',
          rows: [{ 'No.': '101005', 'Shipping No.': '102045', 'Posting No.': '103030' }],
        },
      ],
    },
    {
      title: 'Archive the order',
      condition: 'Only if Archive Orders is enabled in Sales & Receivables Setup',
      narrative: 'A copy of the order is kept as a new version in the archive tables before the order changes.',
      touches: [
        { obj: 'CU5063', op: 'C' },
        { obj: 'SalesHeaderArchive', op: 'I', detail: '+ Sales Line Archive (5108)' },
      ],
      flows: [
        { from: 'CU80', to: 'CU5063', label: 'archive' },
        { from: 'CU5063', to: 'SalesHeaderArchive' },
      ],
    },
    {
      title: 'Create the posted shipment',
      narrative:
        'Because Ship = true, Sales-Post inserts a Sales Shipment Header and one Sales Shipment Line for each line that has Qty. to Ship.',
      touches: [
        { obj: 'SalesShptHeader', op: 'I' },
        { obj: 'SalesShptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesShptHeader' },
        { from: 'CU80', to: 'SalesShptLine' },
      ],
      events: [
        'Codeunit 80 "Sales-Post": OnBeforeSalesShptHeaderInsert',
        'Codeunit 80 "Sales-Post": OnBeforeSalesShptLineInsert',
      ],
      records: [
        { obj: 'SalesShptHeader', op: 'I', rows: [{ 'No.': '102045', 'Order No.': '101005', 'Sell-to Customer No.': '10000', 'Posting Date': DATE }] },
        {
          obj: 'SalesShptLine',
          op: 'I',
          rows: [
            { 'Document No.': '102045', 'Line No.': 10000, 'No.': '1000', Quantity: 2 },
            { 'Document No.': '102045', 'Line No.': 20000, 'No.': '1100', Quantity: 4 },
          ],
        },
      ],
    },
    {
      title: 'Post the item movements',
      narrative:
        'For each item line Sales-Post builds an Item Journal Line in memory and hands it to Item Jnl.-Post Line. That creates a negative Item Ledger Entry (Entry Type = Sale), a Value Entry with the cost and sales amounts, and an Item Application Entry that links the outbound entry to the inbound stock it uses up. The Item Register groups the entries.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
        { obj: 'SalesShptLine', op: 'M', detail: 'Item Shpt. Entry No.' },
      ],
      flows: [
        { from: 'CU80', to: 'CU22', label: 'Item Jnl. Line' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      events: [
        'Codeunit 22 "Item Jnl.-Post Line": OnAfterInitItemLedgEntry',
        'Codeunit 22 "Item Jnl.-Post Line": OnBeforeInsertItemLedgEntry',
      ],
      records: [
        {
          obj: 'ILE',
          op: 'I',
          rows: [
            { 'Entry No.': 3301, 'Item No.': '1000', 'Entry Type': 'Sale', 'Document No.': '102045', Quantity: -2, 'Remaining Quantity': 0, Open: 'No' },
            { 'Entry No.': 3302, 'Item No.': '1100', 'Entry Type': 'Sale', 'Document No.': '102045', Quantity: -4, 'Remaining Quantity': 0, Open: 'No' },
          ],
        },
        {
          obj: 'ValueEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 7801, 'Item Ledger Entry No.': 3301, 'Sales Amount (Actual)': 2000, 'Cost Amount (Actual)': -1200 },
            { 'Entry No.': 7802, 'Item Ledger Entry No.': 3302, 'Sales Amount (Actual)': 800, 'Cost Amount (Actual)': -480 },
          ],
        },
      ],
    },
    {
      title: 'Post inventory cost to G/L',
      condition: 'Only if Automatic Cost Posting is on (Inventory Setup). Otherwise the value entries wait for the Post Inventory Cost to G/L batch job (report 1002).',
      narrative:
        'Inventory Posting To G/L turns each value entry into G/L postings: a debit to COGS and a credit to Inventory. Accounts come from General Posting Setup (COGS) and Inventory Posting Setup (Inventory). G/L - Item Ledger Relation records which value entry produced which G/L entry.',
      touches: [
        { obj: 'InvSetup', op: 'R', detail: 'Automatic Cost Posting' },
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'COGS Account' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'GLItemRel', op: 'I' },
        { obj: 'ValueEntry', op: 'M', detail: 'Cost Posted to G/L' },
      ],
      flows: [
        { from: 'CU22', to: 'CU5802', label: 'Value Entry' },
        { from: 'CU5802', to: 'CU12', label: 'Gen. Jnl. Line' },
        { from: 'CU5802', to: 'GLItemRel' },
        { from: 'CU12', to: 'GLEntry' },
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9101, 'G/L Account No.': '7290', Name: 'Cost of Goods Sold', 'Document No.': '103030', Amount: 1680 },
            { 'Entry No.': 9102, 'G/L Account No.': '2130', Name: 'Inventory', 'Document No.': '103030', Amount: -1680 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted invoice',
      narrative:
        'Because Invoice = true, a Sales Invoice Header and Sales Invoice Lines are inserted. They are copies of the order at this moment, including amounts, VAT and dimensions.',
      touches: [
        { obj: 'SalesInvHeader', op: 'I' },
        { obj: 'SalesInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesInvHeader' },
        { from: 'CU80', to: 'SalesInvLine' },
      ],
      events: [
        'Codeunit 80 "Sales-Post": OnBeforeSalesInvHeaderInsert',
        'Codeunit 80 "Sales-Post": OnBeforeSalesInvLineInsert',
      ],
      records: [
        { obj: 'SalesInvHeader', op: 'I', rows: [{ 'No.': '103030', 'Order No.': '101005', 'Bill-to Customer No.': '10000', Amount: 2800, 'Amount Including VAT': 3500 }] },
        {
          obj: 'SalesInvLine',
          op: 'I',
          rows: [
            { 'Document No.': '103030', 'Line No.': 10000, 'No.': '1000', Quantity: 2, Amount: 2000 },
            { 'Document No.': '103030', 'Line No.': 20000, 'No.': '1100', Quantity: 4, Amount: 800 },
          ],
        },
      ],
    },
    {
      title: 'Post revenue and VAT',
      narrative:
        'Sales-Post hands invoicing to Sales Post Invoice (codeunit 815, the "Invoice Posting" interface). It sums the invoice lines into the temporary Invoice Posting Buffer (table 55), one row per G/L account, posting groups and dimensions, so 50 lines can become 2 G/L entries. Each buffer row goes to Gen. Jnl.-Post Line as a Gen. Journal Line. That credits the Sales account from General Posting Setup and creates a VAT Entry plus a G/L entry on the Sales VAT account from VAT Posting Setup.',
      touches: [
        { obj: 'CU815', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Sales Account' },
        { obj: 'VATPostingSetup', op: 'R', detail: 'VAT %, Sales VAT Account' },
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
        'Codeunit 12 "Gen. Jnl.-Post Line": OnAfterInitGLEntry', 'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInsertVATEntry',
        'Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9103, 'G/L Account No.': '6110', Name: 'Sales, Retail', 'Document No.': '103030', Amount: -2800 },
            { 'Entry No.': 9104, 'G/L Account No.': '5610', Name: 'Sales VAT 25%', 'Document No.': '103030', Amount: -700 },
          ],
        },
        { obj: 'VATEntry', op: 'I', rows: [{ 'Entry No.': 4410, Type: 'Sale', 'Document No.': '103030', Base: -2800, Amount: -700 }] },
      ],
    },
    {
      title: 'Post the customer balance',
      narrative:
        'Last comes the customer side. Sales Post Invoice posts the balancing entry: Gen. Jnl.-Post Line creates a Cust. Ledger Entry for the invoice and a Detailed Cust. Ledg. Entry (Entry Type = Initial Entry) holding the amount, and debits the Receivables account from Customer Posting Group. The transaction now balances to zero. The G/L Register records the range of entries this posting created.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'CustPostingGroup', op: 'R', detail: 'Receivables Account' },
        { obj: 'CLE', op: 'I' },
        { obj: 'DCLE', op: 'I' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'GLReg', op: 'I' },
      ],
      flows: [
        { from: 'CU815', to: 'CU12', label: 'customer entry' },
        { from: 'CU12', to: 'CLE' },
        { from: 'CU12', to: 'DCLE' },
        { from: 'CU12', to: 'GLReg' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustLedgEntryInsert'],
      records: [
        { obj: 'CLE', op: 'I', rows: [{ 'Entry No.': 2210, 'Customer No.': '10000', 'Document Type': 'Invoice', 'Document No.': '103030', Amount: 3500, 'Remaining Amount': 3500, Open: 'Yes' }] },
        { obj: 'DCLE', op: 'I', rows: [{ 'Entry No.': 5520, 'Cust. Ledger Entry No.': 2210, 'Entry Type': 'Initial Entry', Amount: 3500 }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9105, 'G/L Account No.': '2310', Name: 'Customers Domestic', 'Document No.': '103030', Amount: 3500 }] },
        { obj: 'GLReg', op: 'I', rows: [{ 'No.': 412, 'From Entry No.': 9101, 'To Entry No.': 9105, 'Source Code': 'SALES' }] },
      ],
    },
    {
      title: 'Finish and clean up',
      narrative:
        'Sales-Post updates Quantity Shipped and Quantity Invoiced on the lines. The order is now fully shipped and invoiced, so the Sales Header, its Sales Lines and related records (comments, reservations) are deleted. A partly posted order would stay open with updated quantities. Everything is committed in one transaction, so if any step had failed, nothing would have been posted.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesLine', op: 'D' },
        { obj: 'SalesHeader', op: 'D' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnAfterPostSalesDoc'],
    },
  ],
};
