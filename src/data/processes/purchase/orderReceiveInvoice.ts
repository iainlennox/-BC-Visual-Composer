import type { Process } from '../../../model';
import { DOC_LANES } from './common';

// Scenario: purchase order, one item line, posted Receive & Invoice.
// 25% VAT, Automatic Cost Posting = Yes. Amounts are illustrative sample data.

export const purchPost: Process = {
  id: 'purch-order-post',
  name: 'Post Purchase Order (Receive & Invoice)',
  area: 'Purchase',
  group: 'Orders',
  summary: 'Post → Receive and Invoice on a purchase order: posted receipt and invoice, a positive item ledger entry, and the vendor, VAT and G/L entries.',
  scenario: 'Order 106010 from vendor 20000, 5 × Desk (1000) @ 600, Vendor Invoice No. INV-4471. VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.3 },
    { obj: 'Item', lane: 0, row: 5 },
    { obj: 'InvSetup', lane: 0, row: 6 },
    { obj: 'InvPostingSetup', lane: 0, row: 7 },
    { obj: 'GenPostingSetup', lane: 0, row: 8.3 },
    { obj: 'VATPostingSetup', lane: 0, row: 9.3 },
    { obj: 'VendPostingGroup', lane: 0, row: 10.3 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },
    { obj: 'PurchHeaderArchive', lane: 1, row: 4.6 },

    { obj: 'CU91', lane: 2, row: 0 },
    { obj: 'CU90', lane: 2, row: 1.4 },
    { obj: 'CU415', lane: 2, row: 3.6 },
    { obj: 'CU22', lane: 2, row: 5.7 },
    { obj: 'CU5802', lane: 2, row: 6.9 },
    { obj: 'CU12', lane: 2, row: 9.3 },

    { obj: 'PurchRcptHeader', lane: 3, row: 0 },
    { obj: 'PurchRcptLine', lane: 3, row: 1 },
    { obj: 'PurchInvHeader', lane: 3, row: 2.3 },
    { obj: 'PurchInvLine', lane: 3, row: 3.3 },
    { obj: 'ILE', lane: 3, row: 4.8 },
    { obj: 'ValueEntry', lane: 3, row: 5.8 },
    { obj: 'ItemAppEntry', lane: 3, row: 6.8 },
    { obj: 'ItemReg', lane: 3, row: 7.8 },

    { obj: 'GLItemRel', lane: 4, row: 6.3 },
    { obj: 'GLEntry', lane: 4, row: 7.8 },
    { obj: 'VATEntry', lane: 4, row: 8.8 },
    { obj: 'VLE', lane: 4, row: 9.8 },
    { obj: 'DVLE', lane: 4, row: 10.8 },
    { obj: 'GLReg', lane: 4, row: 11.8 },
    { obj: 'NoSeriesCU', lane: 2, row: 2.6 },
    { obj: 'CU5063', lane: 2, row: 4.6 },
    { obj: 'CU816', lane: 2, row: 8.1 },
    { obj: 'InvPostingBuffer', lane: 1, row: 8.1 },
  ],
  steps: [
    {
      title: 'Purchase order is ready',
      narrative: 'An open Purchase Header (Order) with its lines. Qty. to Receive and Qty. to Invoice decide what gets posted. Vendor Invoice No. is required if Ext. Doc. No. Mandatory is enabled.',
      touches: [
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
      ],
      records: [
        { obj: 'PurchHeader', op: 'R', rows: [{ 'Document Type': 'Order', 'No.': '106010', 'Buy-from Vendor No.': '20000', 'Vendor Invoice No.': 'INV-4471', Status: 'Released' }] },
        { obj: 'PurchLine', op: 'R', rows: [{ 'Line No.': 10000, Type: 'Item', 'No.': '1000', Quantity: 5, 'Qty. to Receive': 5, 'Direct Unit Cost': 600, 'Line Amount': 3000 }] },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'Purch.-Post (Yes/No) asks Receive, Invoice or Receive and Invoice, sets the flags on the header and runs Purch.-Post (codeunit 90).',
      touches: [
        { obj: 'CU91', op: 'C' },
        { obj: 'PurchHeader', op: 'M', detail: 'Receive := true, Invoice := true' },
      ],
      flows: [
        { from: 'PurchHeader', to: 'CU91', label: 'Post' },
        { from: 'CU91', to: 'CU90', label: 'Receive & Invoice' },
      ],
      events: ['Codeunit 91 "Purch.-Post (Yes/No)": OnBeforeConfirmPost'],
    },
    {
      title: 'Check the document',
      narrative: 'Checks before posting: posting date allowed, vendor not blocked, Vendor Invoice No. filled in when mandatory, dimensions valid, something to post. Releases the order if it is still Open.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchSetup', op: 'R', detail: 'Ext. Doc. No. Mandatory' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Vendor', op: 'R', detail: 'Blocked check' },
        { obj: 'PurchLine', op: 'R' },
        { obj: 'CU415', op: 'C', detail: 'only if Status = Open' },
      ],
      flows: [{ from: 'CU90', to: 'CU415', label: 'release if open' }],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc'],
    },
    {
      title: 'Assign numbers & archive',
      condition: 'Archiving only if Archive Orders is enabled in Purchases & Payables Setup',
      narrative: 'Receiving No. and Posting No. are drawn from their number series and stored on the header. The order is archived if archiving is enabled.',
      touches: [
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'PurchHeader', op: 'M', detail: 'Receiving No. / Posting No.' },
        { obj: 'CU5063', op: 'C' },
        { obj: 'PurchHeaderArchive', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'CU5063', label: 'archive' }, { from: 'CU5063', to: 'PurchHeaderArchive' },
        { from: 'CU90', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
    },
    {
      title: 'Create the posted receipt',
      narrative: 'A Purch. Rcpt. Header and lines are inserted for everything with Qty. to Receive.',
      touches: [
        { obj: 'PurchRcptHeader', op: 'I' },
        { obj: 'PurchRcptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchRcptHeader' },
        { from: 'CU90', to: 'PurchRcptLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchRcptHeaderInsert'],
      records: [{ obj: 'PurchRcptHeader', op: 'I', rows: [{ 'No.': '107020', 'Order No.': '106010', 'Buy-from Vendor No.': '20000' }] }],
    },
    {
      title: 'Post the item receipt',
      narrative: 'Item Jnl.-Post Line creates a positive Item Ledger Entry (Entry Type = Purchase) that stays Open with Remaining Quantity = 5, ready to be used by later sales. The Value Entry holds the cost. An Item Application Entry is created for the inbound entry. The item\'s Unit Cost can be updated depending on the costing method.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R', detail: 'Costing Method' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
        { obj: 'Item', op: 'M', detail: 'Unit Cost / Last Direct Cost' },
      ],
      flows: [
        { from: 'CU90', to: 'CU22', label: 'Item Jnl. Line' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      events: ['Codeunit 22 "Item Jnl.-Post Line": OnBeforeInsertItemLedgEntry'],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3310, 'Item No.': '1000', 'Entry Type': 'Purchase', 'Document No.': '107020', Quantity: 5, 'Remaining Quantity': 5, Open: 'Yes' }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7810, 'Item Ledger Entry No.': 3310, 'Cost Amount (Actual)': 3000, 'Purchase Amount (Actual)': 3000 }] },
      ],
    },
    {
      title: 'Post inventory value to G/L',
      condition: 'Only if Automatic Cost Posting is on. Otherwise this waits for Post Inventory Cost to G/L.',
      narrative: 'The value entry is posted to G/L: Inventory is debited and Direct Cost Applied is credited. The Direct Cost Applied credit cancels out the Purch. Account debit that comes in the next step.',
      touches: [
        { obj: 'InvSetup', op: 'R' },
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R', detail: 'Inventory Account' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Direct Cost Applied Account' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'GLItemRel', op: 'I' },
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
            { 'Entry No.': 9120, 'G/L Account No.': '2130', Name: 'Inventory', Amount: 3000 },
            { 'Entry No.': 9121, 'G/L Account No.': '7191', Name: 'Direct Cost Applied', Amount: -3000 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted invoice',
      narrative: 'Purch. Inv. Header and lines are inserted, including the Vendor Invoice No.',
      touches: [
        { obj: 'PurchInvHeader', op: 'I' },
        { obj: 'PurchInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchInvHeader' },
        { from: 'CU90', to: 'PurchInvLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert'],
      records: [{ obj: 'PurchInvHeader', op: 'I', rows: [{ 'No.': '108015', 'Order No.': '106010', 'Vendor Invoice No.': 'INV-4471', Amount: 3000, 'Amount Including VAT': 3750 }] }],
    },
    {
      title: 'Post purchase, VAT and vendor',
      narrative: 'Purch.-Post hands invoicing to Purch. Post Invoice (codeunit 816), which sums the lines into the temporary Invoice Posting Buffer and posts each row through Gen. Jnl.-Post Line. This debits the Purch. Account and the Purchase VAT account, creates the VAT Entry, the Vendor Ledger Entry and its Detailed Vendor Ledg. Entry, and credits Payables. The G/L Register closes the transaction.',
      touches: [
        { obj: 'CU816', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Purch. Account' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'VendPostingGroup', op: 'R', detail: 'Payables Account' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
        { obj: 'VLE', op: 'I' },
        { obj: 'DVLE', op: 'I' },
        { obj: 'GLReg', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'CU816', label: 'Invoice Posting' },
        { from: 'CU816', to: 'InvPostingBuffer', label: 'prepare lines' },
        { from: 'CU816', to: 'CU12', label: 'per buffer line' },
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'VATEntry' },
        { from: 'CU12', to: 'VLE' },
        { from: 'CU12', to: 'DVLE' },
        { from: 'CU12', to: 'GLReg' },
      ],
      events: [
        'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert',
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost',
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9122, 'G/L Account No.': '7110', Name: 'Purch., Retail', Amount: 3000 },
            { 'Entry No.': 9123, 'G/L Account No.': '5630', Name: 'Purchase VAT 25%', Amount: 750 },
            { 'Entry No.': 9124, 'G/L Account No.': '5410', Name: 'Vendors, Domestic', Amount: -3750 },
          ],
        },
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1450, 'Vendor No.': '20000', 'Document Type': 'Invoice', 'External Document No.': 'INV-4471', Amount: -3750, Open: 'Yes' }] },
      ],
    },
    {
      title: 'Finish and clean up',
      narrative: 'Quantity Received and Quantity Invoiced are updated. The order is fully posted, so the Purchase Header and lines are deleted. Everything is committed as one transaction.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchLine', op: 'D' },
        { obj: 'PurchHeader', op: 'D' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc'],
    },
  ],
};
