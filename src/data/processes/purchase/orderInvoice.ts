import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: the order received in "Receive only" is now invoiced when the vendor invoice arrives.

export const purchOrderInvoice: Process = {
  id: 'purch-order-invoice',
  name: 'Invoice a Received Order',
  area: 'Purchase',
  group: 'Orders',
  summary:
    'Posting the vendor invoice for goods already received. No new item movement: the receipt\'s item ledger entry gets its actual cost, and the payable, VAT and vendor entry are created.',
  scenario: 'Order 106011 was received on receipt 107021 (10 × Guest Chair @ 120). Vendor invoice INV-5120 arrives. Post → Invoice. VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.1 },
    { obj: 'InvSetup', lane: 0, row: 4.4 },
    { obj: 'InvPostingSetup', lane: 0, row: 5.4 },
    { obj: 'GenPostingSetup', lane: 0, row: 6.7 },
    { obj: 'VATPostingSetup', lane: 0, row: 7.7 },
    { obj: 'VendPostingGroup', lane: 0, row: 8.7 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },
    { obj: 'InvPostingBuffer', lane: 1, row: 7.3 },

    { obj: 'CU91', lane: 2, row: 0 },
    { obj: 'CU90', lane: 2, row: 1.5 },
    { obj: 'NoSeriesCU', lane: 2, row: 3.1 },
    { obj: 'CU22', lane: 2, row: 4.4 },
    { obj: 'CU5802', lane: 2, row: 5.8 },
    { obj: 'CU816', lane: 2, row: 7.3 },
    { obj: 'CU12', lane: 2, row: 8.5 },

    { obj: 'PurchInvHeader', lane: 3, row: 0.5 },
    { obj: 'PurchInvLine', lane: 3, row: 1.5 },
    { obj: 'PurchRcptLine', lane: 3, row: 3 },
    { obj: 'ILE', lane: 3, row: 4.2 },
    { obj: 'ValueEntry', lane: 3, row: 5.2 },

    { obj: 'GLItemRel', lane: 4, row: 5.5 },
    { obj: 'GLEntry', lane: 4, row: 6.8 },
    { obj: 'VATEntry', lane: 4, row: 7.8 },
    { obj: 'VLE', lane: 4, row: 8.8 },
    { obj: 'DVLE', lane: 4, row: 9.8 },
    { obj: 'GLReg', lane: 4, row: 10.8 },
  ],
  steps: [
    {
      title: 'Received order is ready to invoice',
      narrative: 'Quantity Received = Quantity on the line, and the user has entered the Vendor Invoice No. from the paper or PDF invoice. If the vendor\'s price differs, Direct Unit Cost is corrected on the line before posting.',
      touches: [
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
        { obj: 'PurchRcptLine', op: 'R' },
      ],
      records: [
        { obj: 'PurchHeader', op: 'R', rows: [{ 'No.': '106011', 'Buy-from Vendor No.': '20000', 'Vendor Invoice No.': 'INV-5120' }] },
        { obj: 'PurchLine', op: 'R', rows: [{ 'Line No.': 10000, 'No.': '1100', Quantity: 10, 'Quantity Received': 10, 'Qty. to Invoice': 10, 'Direct Unit Cost': 120 }] },
      ],
    },
    {
      title: 'User presses Post → Invoice',
      narrative: 'Purch.-Post (Yes/No) sets Receive = false and Invoice = true.',
      touches: [
        { obj: 'CU91', op: 'C' },
        { obj: 'PurchHeader', op: 'M', detail: 'Receive := false, Invoice := true' },
      ],
      flows: [
        { from: 'PurchHeader', to: 'CU91', label: 'Post' },
        { from: 'CU91', to: 'CU90', label: 'Invoice' },
      ],
    },
    {
      title: 'Check & assign invoice number',
      narrative: 'Standard checks run. With Ext. Doc. No. Mandatory, the Vendor Invoice No. must be filled in, and BC also rejects an invoice number already used for this vendor. A Posting No. is drawn from Posted Invoice Nos.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchSetup', op: 'R', detail: 'Ext. Doc. No. Mandatory' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'PurchHeader', op: 'M', detail: 'Posting No.' },
      ],
      flows: [
        { from: 'CU90', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc'],
    },
    {
      title: 'Create the posted invoice',
      narrative: 'A Purch. Inv. Header and lines are inserted, carrying the Vendor Invoice No.',
      touches: [
        { obj: 'PurchInvHeader', op: 'I' },
        { obj: 'PurchInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchInvHeader' },
        { from: 'CU90', to: 'PurchInvLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert', 'Codeunit 90 "Purch.-Post": OnBeforePurchInvLineInsert'],
      records: [{ obj: 'PurchInvHeader', op: 'I', rows: [{ 'No.': '108016', 'Order No.': '106011', 'Vendor Invoice No.': 'INV-5120', Amount: 1200, 'Amount Including VAT': 1500 }] }],
    },
    {
      title: 'Invoice the existing item entry',
      narrative:
        'An Item Journal Line with Quantity 0 and Invoiced Quantity 10 is posted against the receipt\'s item ledger entry 3360. No new ILE is created. A new Value Entry reverses the expected cost and adds the actual cost. If the invoice price had differed from the order price, the difference would show up here, and Adjust Cost – Item Entries would later pass it on to any sales of those chairs.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'ILE', op: 'M', detail: 'Invoiced Quantity, Completely Invoiced' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'PurchRcptLine', op: 'M', detail: 'Quantity Invoiced' },
      ],
      flows: [
        { from: 'CU90', to: 'CU22', label: 'Item Jnl. Line (Qty 0)' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
      ],
      records: [
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7870, 'Item Ledger Entry No.': 3360, 'Cost Amount (Expected)': -1200, 'Cost Amount (Actual)': 1200, 'Purchase Amount (Actual)': 1200 }] },
        { obj: 'ILE', op: 'M', rows: [{ 'Entry No.': 3360, Quantity: 10, 'Invoiced Quantity': 10, 'Completely Invoiced': 'Yes' }] },
      ],
    },
    {
      title: 'Post actual cost to G/L',
      condition: 'Automatic Cost Posting on. If expected cost was posted at receipt, the interim entries are reversed here as well.',
      narrative: 'Inventory is debited and Direct Cost Applied is credited. The Direct Cost Applied credit cancels out the Purch. Account debit in the next step.',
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
        { from: 'CU5802', to: 'CU12' },
        { from: 'CU5802', to: 'GLItemRel' },
        { from: 'CU12', to: 'GLEntry' },
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9220, ...GL.inventory, 'Document No.': '108016', Amount: 1200 },
            { 'Entry No.': 9221, ...GL.directCostApplied, 'Document No.': '108016', Amount: -1200 },
          ],
        },
      ],
    },
    {
      title: 'Post purchase, VAT and vendor',
      narrative:
        'Purch. Post Invoice (codeunit 816) sums the lines into the Invoice Posting Buffer and posts through Gen. Jnl.-Post Line. Purch. Account and Purchase VAT are debited. The Vendor Ledger Entry for −1,500 and its Initial Entry detailed entry are created, and Payables is credited.',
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
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost',
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
        'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9222, ...GL.purch, 'Document No.': '108016', Amount: 1200 },
            { 'Entry No.': 9223, ...GL.purchVat, 'Document No.': '108016', Amount: 300 },
            { 'Entry No.': 9224, ...GL.payables, 'Document No.': '108016', Amount: -1500 },
          ],
        },
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1470, 'Vendor No.': '20000', 'Document Type': 'Invoice', 'External Document No.': 'INV-5120', Amount: -1500, Open: 'Yes' }] },
      ],
    },
    {
      title: 'Order is complete: delete it',
      narrative: 'Fully received and fully invoiced, so the Purchase Header and lines are deleted. The posted receipt and posted invoice are the history.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchLine', op: 'D' },
        { obj: 'PurchHeader', op: 'D' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc'],
    },
  ],
};
