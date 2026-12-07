import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: purchase credit memo for 1 desk sent back, applied to the original invoice, exact cost reversal.

export const purchCreditMemo: Process = {
  id: 'purch-credit-memo-post',
  name: 'Post Purchase Credit Memo',
  area: 'Purchase',
  group: 'Invoices & Credits',
  summary:
    'The vendor credits you for an item you sent back. The item leaves stock against the exact receipt it came from, purchase and VAT are reversed, and the credit is applied to the original invoice.',
  scenario: 'Credit Memo 108001 from vendor 20000, Vendor Cr. Memo No. CM-4471: 1 × Desk @ 600, Appl.-to Item Entry 3310, Applies-to Doc. No. = invoice 108015. VAT 25%.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.2 },
    { obj: 'Item', lane: 0, row: 4.6 },
    { obj: 'InvPostingSetup', lane: 0, row: 5.6 },
    { obj: 'GenPostingSetup', lane: 0, row: 7 },
    { obj: 'VATPostingSetup', lane: 0, row: 8 },
    { obj: 'VendPostingGroup', lane: 0, row: 9 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },
    { obj: 'CU1313', lane: 1, row: 3 },
    { obj: 'InvPostingBuffer', lane: 1, row: 7.8 },

    { obj: 'CU91', lane: 2, row: 0 },
    { obj: 'CU90', lane: 2, row: 2 },
    { obj: 'NoSeriesCU', lane: 2, row: 3.2 },
    { obj: 'CU22', lane: 2, row: 4.8 },
    { obj: 'CU5802', lane: 2, row: 6.4 },
    { obj: 'CU816', lane: 2, row: 7.8 },
    { obj: 'CU12', lane: 2, row: 9.2 },

    { obj: 'ReturnShptHeader', lane: 3, row: 0 },
    { obj: 'ReturnShptLine', lane: 3, row: 1 },
    { obj: 'PurchCrMemoHeader', lane: 3, row: 2.3 },
    { obj: 'PurchCrMemoLine', lane: 3, row: 3.3 },
    { obj: 'ILE', lane: 3, row: 4.6 },
    { obj: 'ValueEntry', lane: 3, row: 5.6 },
    { obj: 'ItemAppEntry', lane: 3, row: 6.6 },
    { obj: 'ItemReg', lane: 3, row: 7.6 },

    { obj: 'GLItemRel', lane: 4, row: 6 },
    { obj: 'GLEntry', lane: 4, row: 7.4 },
    { obj: 'VATEntry', lane: 4, row: 8.4 },
    { obj: 'VLE', lane: 4, row: 9.4 },
    { obj: 'DVLE', lane: 4, row: 10.4 },
    { obj: 'GLReg', lane: 4, row: 11.4 },
  ],
  steps: [
    {
      title: 'Credit memo is ready',
      condition: 'Correct Posted Purch. Invoice only runs if the credit memo was created from the posted invoice',
      narrative:
        'A Purchase Header with Document Type = Credit Memo. Often created from the posted invoice with Create Corrective Credit Memo (Correct Posted Purch. Invoice, codeunit 1313), which fills in Applies-to Doc. No. and, on item lines, Appl.-to Item Entry: the receipt entry the goods go back against.',
      touches: [
        { obj: 'CU1313', op: 'C', detail: 'Create Corrective Credit Memo' },
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
      ],
      flows: [{ from: 'CU1313', to: 'PurchHeader', label: 'creates' }],
      records: [
        { obj: 'PurchHeader', op: 'R', rows: [{ 'Document Type': 'Credit Memo', 'No.': '108001', 'Vendor Cr. Memo No.': 'CM-4471', 'Applies-to Doc. Type': 'Invoice', 'Applies-to Doc. No.': '108015' }] },
        { obj: 'PurchLine', op: 'R', rows: [{ 'Line No.': 10000, Type: 'Item', 'No.': '1000', Quantity: 1, 'Direct Unit Cost': 600, 'Appl.-to Item Entry': 3310 }] },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'Purch.-Post (Yes/No) confirms and sets Ship (goods going back out) and Invoice on the header.',
      touches: [
        { obj: 'CU91', op: 'C' },
        { obj: 'PurchHeader', op: 'M', detail: 'Ship := true, Invoice := true' },
      ],
      flows: [
        { from: 'PurchHeader', to: 'CU91', label: 'Post' },
        { from: 'CU91', to: 'CU90' },
      ],
    },
    {
      title: 'Check & assign numbers',
      narrative: 'Standard checks run. Vendor Cr. Memo No. is required if Ext. Doc. No. Mandatory is enabled, and with Exact Cost Reversing Mandatory every item line needs an Appl.-to Item Entry. Numbers come from Posted Credit Memo Nos. (and Posted Return Shpt. Nos.).',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchSetup', op: 'R', detail: 'Ext. Doc. No. / Exact Cost Reversing Mandatory' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'PurchHeader', op: 'M', detail: 'Posting No., Return Shipment No.' },
      ],
      flows: [
        { from: 'CU90', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc'],
    },
    {
      title: 'Create a posted return shipment',
      condition: 'Only if "Return Shipment on Credit Memo" is enabled in Purchases & Payables Setup',
      narrative: 'A Return Shipment Header and lines record the goods physically going back to the vendor. A Return Order always creates one.',
      touches: [
        { obj: 'PurchSetup', op: 'R', detail: 'Return Shipment on Credit Memo' },
        { obj: 'ReturnShptHeader', op: 'I' },
        { obj: 'ReturnShptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'ReturnShptHeader' },
        { from: 'CU90', to: 'ReturnShptLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforeReturnShptHeaderInsert'],
    },
    {
      title: 'Send the item back out of stock',
      narrative:
        'Item Jnl.-Post Line creates a negative Item Ledger Entry. Its Entry Type is still Purchase, but the quantity is negative. Because of Appl.-to Item Entry it is applied to the original receipt 3310, so the desk leaves at exactly the cost it came in at, and receipt 3310\'s Remaining Quantity goes down by 1.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I', detail: 'negative Purchase entry' },
        { obj: 'ILE', op: 'M', detail: 'receipt 3310 Remaining Quantity' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'CU22', label: 'Item Jnl. Line' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3380, 'Item No.': '1000', 'Entry Type': 'Purchase', 'Document Type': 'Purchase Credit Memo', Quantity: -1, 'Applies-to Entry': 3310, Open: 'No' }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7890, 'Item Ledger Entry No.': 3380, 'Cost Amount (Actual)': -600, 'Purchase Amount (Actual)': -600 }] },
        { obj: 'ItemAppEntry', op: 'I', rows: [{ 'Item Ledger Entry No.': 3380, 'Inbound Item Entry No.': 3310, 'Outbound Item Entry No.': 3380, Quantity: -1 }] },
      ],
    },
    {
      title: 'Reverse inventory value in G/L',
      condition: 'Automatic Cost Posting on',
      narrative: 'The reverse of a receipt: Direct Cost Applied is debited and Inventory is credited.',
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
            { 'Entry No.': 9250, ...GL.directCostApplied, 'Document No.': '109501', Amount: 600 },
            { 'Entry No.': 9251, ...GL.inventory, 'Document No.': '109501', Amount: -600 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted credit memo',
      narrative: 'A Purch. Cr. Memo Hdr. and lines (tables 124/125) are inserted, carrying the Vendor Cr. Memo No. and Applies-to Doc. No.',
      touches: [
        { obj: 'PurchCrMemoHeader', op: 'I' },
        { obj: 'PurchCrMemoLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchCrMemoHeader' },
        { from: 'CU90', to: 'PurchCrMemoLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchCrMemoHeaderInsert', 'Codeunit 90 "Purch.-Post": OnBeforePurchCrMemoLineInsert'],
      records: [{ obj: 'PurchCrMemoHeader', op: 'I', rows: [{ 'No.': '109501', 'Pre-Assigned No.': '108001', 'Vendor Cr. Memo No.': 'CM-4471', 'Applies-to Doc. No.': '108015', 'Amount Including VAT': 750 }] }],
    },
    {
      title: 'Reverse purchase & VAT, apply to invoice',
      narrative:
        'Purch. Post Invoice posts the reversal: the Purch. Credit Memo Account and Purchase VAT are credited, and Payables is debited. A Credit Memo-type Vendor Ledger Entry for +750 is created and, because of Applies-to Doc. No., applied to invoice entry 1450 with a pair of Application detailed entries. The invoice now has 3,000 left to pay.',
      touches: [
        { obj: 'CU816', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Purch. Credit Memo Account' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'VendPostingGroup', op: 'R' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
        { obj: 'VLE', op: 'I', detail: 'credit memo entry' },
        { obj: 'VLE', op: 'M', detail: 'invoice remaining' },
        { obj: 'DVLE', op: 'I', detail: 'Initial Entry + 2 × Application' },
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
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
        'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert',
        'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeApplyVendLedgEntry',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9252, ...GL.purch, 'Document No.': '109501', Amount: -600 },
            { 'Entry No.': 9253, ...GL.purchVat, 'Document No.': '109501', Amount: -150 },
            { 'Entry No.': 9254, ...GL.payables, 'Document No.': '109501', Amount: 750 },
          ],
        },
        {
          obj: 'DVLE',
          op: 'I',
          rows: [
            { 'Vendor Ledger Entry No.': 1500, 'Entry Type': 'Initial Entry', Amount: 750 },
            { 'Vendor Ledger Entry No.': 1500, 'Entry Type': 'Application', Amount: -750 },
            { 'Vendor Ledger Entry No.': 1450, 'Entry Type': 'Application', Amount: 750 },
          ],
        },
      ],
    },
    {
      title: 'Delete the credit memo document',
      narrative: 'A credit memo document is always fully posted and deleted.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchLine', op: 'D' },
        { obj: 'PurchHeader', op: 'D' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc'],
    },
  ],
};
