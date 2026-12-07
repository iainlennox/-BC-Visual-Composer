import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: purchase order posted Receive only. Stock goes up at expected cost; no vendor entry yet.

export const purchOrderReceive: Process = {
  id: 'purch-order-receive',
  name: 'Post Purchase Order (Receive only)',
  area: 'Purchase',
  group: 'Orders',
  summary:
    'Receiving goods before the vendor invoice arrives. Stock goes up and can be sold immediately, valued at expected cost. There is no vendor entry, no VAT and no payable yet.',
  scenario: 'Order 106011 from vendor 20000: 10 × Guest Chair (1100) @ 120. Post → Receive. Expected Cost Posting to G/L off (shown as a conditional step).',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.3 },
    { obj: 'Item', lane: 0, row: 5 },
    { obj: 'InvSetup', lane: 0, row: 6 },
    { obj: 'InvPostingSetup', lane: 0, row: 7 },
    { obj: 'GenPostingSetup', lane: 0, row: 8 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },
    { obj: 'PurchHeaderArchive', lane: 1, row: 4.6 },

    { obj: 'CU91', lane: 2, row: 0 },
    { obj: 'CU90', lane: 2, row: 1.4 },
    { obj: 'NoSeriesCU', lane: 2, row: 2.6 },
    { obj: 'CU415', lane: 2, row: 3.6 },
    { obj: 'CU5063', lane: 2, row: 4.6 },
    { obj: 'CU22', lane: 2, row: 5.7 },
    { obj: 'CU5802', lane: 2, row: 7.3 },
    { obj: 'CU12', lane: 2, row: 8.6 },

    { obj: 'PurchRcptHeader', lane: 3, row: 0.5 },
    { obj: 'PurchRcptLine', lane: 3, row: 1.5 },
    { obj: 'ILE', lane: 3, row: 4.3 },
    { obj: 'ValueEntry', lane: 3, row: 5.3 },
    { obj: 'ItemAppEntry', lane: 3, row: 6.3 },
    { obj: 'ItemReg', lane: 3, row: 7.3 },

    { obj: 'GLItemRel', lane: 4, row: 6.3 },
    { obj: 'GLEntry', lane: 4, row: 7.6 },
    { obj: 'GLReg', lane: 4, row: 8.6 },
  ],
  steps: [
    {
      title: 'Purchase order is ready',
      narrative: 'Qty. to Receive is filled in on each line. The vendor invoice has not arrived yet, so only the receipt will be posted. Vendor Invoice No. is not needed for a receipt.',
      touches: [
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
      ],
      records: [
        { obj: 'PurchLine', op: 'R', rows: [{ 'Line No.': 10000, 'No.': '1100', Description: 'Guest Chair', Quantity: 10, 'Qty. to Receive': 10, 'Quantity Received': 0, 'Direct Unit Cost': 120 }] },
      ],
    },
    {
      title: 'User presses Post → Receive',
      narrative: 'Purch.-Post (Yes/No) sets Receive = true and Invoice = false, then runs Purch.-Post.',
      touches: [
        { obj: 'CU91', op: 'C' },
        { obj: 'PurchHeader', op: 'M', detail: 'Receive := true, Invoice := false' },
      ],
      flows: [
        { from: 'PurchHeader', to: 'CU91', label: 'Post' },
        { from: 'CU91', to: 'CU90', label: 'Receive' },
      ],
      events: ['Codeunit 91 "Purch.-Post (Yes/No)": OnBeforeConfirmPost'],
    },
    {
      title: 'Check the document',
      narrative: 'Posting date allowed, vendor not blocked, dimensions valid, something to receive. Invoice-only checks such as Vendor Invoice No. are skipped. The order is released if it is still Open.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchSetup', op: 'R' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Vendor', op: 'R', detail: 'Blocked' },
        { obj: 'PurchLine', op: 'R' },
        { obj: 'CU415', op: 'C', detail: 'only if Status = Open' },
      ],
      flows: [{ from: 'CU90', to: 'CU415', label: 'release if open' }],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc'],
    },
    {
      title: 'Assign receipt number & archive',
      condition: 'Archiving only if Archive Orders is enabled in Purchases & Payables Setup',
      narrative: 'Only a Receiving No. is drawn. The order is archived if archiving is enabled.',
      touches: [
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'PurchHeader', op: 'M', detail: 'Receiving No.' },
        { obj: 'CU5063', op: 'C' },
        { obj: 'PurchHeaderArchive', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
        { from: 'CU90', to: 'CU5063', label: 'archive' },
        { from: 'CU5063', to: 'PurchHeaderArchive' },
      ],
    },
    {
      title: 'Create the posted receipt',
      narrative: 'A Purch. Rcpt. Header and lines are inserted. The receipt lines\' Qty. Rcd. Not Invoiced is what the vendor invoice will match later.',
      touches: [
        { obj: 'PurchRcptHeader', op: 'I' },
        { obj: 'PurchRcptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchRcptHeader' },
        { from: 'CU90', to: 'PurchRcptLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchRcptHeaderInsert', 'Codeunit 90 "Purch.-Post": OnBeforePurchRcptLineInsert'],
      records: [{ obj: 'PurchRcptLine', op: 'I', rows: [{ 'Document No.': '107021', 'Line No.': 10000, 'No.': '1100', Quantity: 10, 'Qty. Rcd. Not Invoiced': 10 }] }],
    },
    {
      title: 'Post the item receipt at expected cost',
      narrative:
        'Item Jnl.-Post Line creates a positive Item Ledger Entry (Purchase) with Invoiced Quantity = 0. It is Open with Remaining Quantity 10, so it can be sold right away. The Value Entry carries Cost Amount (Expected), because the real price is only known when the invoice arrives.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R', detail: 'Costing Method' },
        { obj: 'ILE', op: 'I' },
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
      events: ['Codeunit 22 "Item Jnl.-Post Line": OnBeforeInsertItemLedgEntry'],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3360, 'Item No.': '1100', 'Entry Type': 'Purchase', 'Document No.': '107021', Quantity: 10, 'Remaining Quantity': 10, 'Invoiced Quantity': 0, Open: 'Yes' }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7860, 'Item Ledger Entry No.': 3360, 'Expected Cost': 'Yes', 'Cost Amount (Expected)': 1200, 'Purchase Amount (Expected)': 1200, 'Cost Amount (Actual)': 0 }] },
      ],
    },
    {
      title: 'Post expected cost to interim accounts',
      condition: 'Only if Expected Cost Posting to G/L is enabled in Inventory Setup. Off by default, in which case nothing reaches the G/L.',
      narrative: 'Inventory (Interim) is debited and Invt. Accrual Acc. (Interim) from General Posting Setup is credited. Both are reversed when the invoice is posted.',
      touches: [
        { obj: 'InvSetup', op: 'R', detail: 'Expected Cost Posting to G/L' },
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R', detail: 'Inventory Account (Interim)' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Invt. Accrual Acc. (Interim)' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'GLItemRel', op: 'I' },
        { obj: 'GLReg', op: 'I' },
      ],
      flows: [
        { from: 'CU22', to: 'CU5802', label: 'Value Entry' },
        { from: 'CU5802', to: 'CU12' },
        { from: 'CU5802', to: 'GLItemRel' },
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'GLReg' },
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9210, ...GL.inventoryInterim, 'Document No.': '107021', Amount: 1200 },
            { 'Entry No.': 9211, ...GL.accrualInterim, 'Document No.': '107021', Amount: -1200 },
          ],
        },
      ],
    },
    {
      title: 'Update the order (it stays open)',
      narrative: 'Quantity Received and Qty. Rcd. Not Invoiced are updated and Qty. to Receive is reset. The order stays open, waiting for the vendor invoice.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchLine', op: 'M', detail: 'Quantity Received, Qty. Rcd. Not Invoiced' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc'],
      records: [{ obj: 'PurchLine', op: 'M', rows: [{ 'Line No.': 10000, Quantity: 10, 'Qty. to Receive': 0, 'Quantity Received': 10, 'Qty. Rcd. Not Invoiced': 10, 'Qty. to Invoice': 10 }] }],
    },
  ],
};
