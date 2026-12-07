import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: a freight invoice from a carrier, assigned to an earlier receipt of 5 desks (landed cost).

export const purchItemCharge: Process = {
  id: 'purch-item-charge',
  name: 'Post Item Charge (Freight)',
  area: 'Purchase',
  group: 'Invoices & Credits',
  summary:
    'Adding freight to the cost of goods already received. The charge is assigned to receipt lines and posted as extra value entries on the original item ledger entries, so no stock moves but the items\' cost goes up (landed cost).',
  scenario: 'Invoice 107102 from carrier 30000, Vendor Invoice No. FR-778: Charge (Item) FREIGHT @ 150, assigned to receipt 107020 line 10000 (5 × Desk). VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.2 },
    { obj: 'ItemCharge', lane: 0, row: 4.5 },
    { obj: 'InvPostingSetup', lane: 0, row: 5.8 },
    { obj: 'GenPostingSetup', lane: 0, row: 7 },
    { obj: 'VATPostingSetup', lane: 0, row: 8 },
    { obj: 'VendPostingGroup', lane: 0, row: 9 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },
    { obj: 'ItemChargeAssgntPurch', lane: 1, row: 3 },
    { obj: 'InvPostingBuffer', lane: 1, row: 7.8 },

    { obj: 'CU91', lane: 2, row: 0 },
    { obj: 'CU90', lane: 2, row: 1.4 },
    { obj: 'CU5805', lane: 2, row: 2.6 },
    { obj: 'NoSeriesCU', lane: 2, row: 3.7 },
    { obj: 'CU22', lane: 2, row: 5.1 },
    { obj: 'CU5802', lane: 2, row: 6.5 },
    { obj: 'CU816', lane: 2, row: 7.8 },
    { obj: 'CU12', lane: 2, row: 9.2 },

    { obj: 'PurchInvHeader', lane: 3, row: 0.5 },
    { obj: 'PurchInvLine', lane: 3, row: 1.5 },
    { obj: 'PurchRcptLine', lane: 3, row: 3 },
    { obj: 'ILE', lane: 3, row: 4.6 },
    { obj: 'ValueEntry', lane: 3, row: 5.6 },

    { obj: 'GLItemRel', lane: 4, row: 6 },
    { obj: 'GLEntry', lane: 4, row: 7.4 },
    { obj: 'VATEntry', lane: 4, row: 8.4 },
    { obj: 'VLE', lane: 4, row: 9.4 },
    { obj: 'DVLE', lane: 4, row: 10.4 },
    { obj: 'GLReg', lane: 4, row: 11.4 },
  ],
  steps: [
    {
      title: 'Freight invoice with a Charge (Item) line',
      narrative: 'The carrier\'s invoice has a line of Type = Charge (Item). The Item Charge card supplies the posting groups for the freight. A charge line cannot be posted until it is fully assigned to item lines.',
      touches: [
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
        { obj: 'ItemCharge', op: 'R', detail: 'Gen. / VAT Prod. Posting Group' },
      ],
      records: [{ obj: 'PurchLine', op: 'R', rows: [{ 'Line No.': 10000, Type: 'Charge (Item)', 'No.': 'FREIGHT', Quantity: 1, 'Direct Unit Cost': 150, 'Qty. to Assign': 0, 'Qty. Assigned': 0 }] }],
    },
    {
      title: 'Assign the charge to the receipt',
      narrative:
        'From the line, Item Charge Assignment opens. Get Receipt Lines picks receipt 107020, and Suggest spreads the charge equally or by amount, weight or volume. Item Charge Assgnt. (Purch.) writes one Item Charge Assignment (Purch) record per target line. Nothing is posted yet.',
      touches: [
        { obj: 'CU5805', op: 'C', detail: 'Get Receipt Lines / Suggest' },
        { obj: 'PurchRcptLine', op: 'R' },
        { obj: 'ItemChargeAssgntPurch', op: 'I' },
        { obj: 'PurchLine', op: 'M', detail: 'Qty. to Assign' },
      ],
      flows: [
        { from: 'PurchLine', to: 'CU5805', label: 'Item Charge Assignment' },
        { from: 'CU5805', to: 'ItemChargeAssgntPurch' },
      ],
      records: [
        {
          obj: 'ItemChargeAssgntPurch',
          op: 'I',
          rows: [{ 'Document No.': '107102', 'Document Line No.': 10000, 'Item Charge No.': 'FREIGHT', 'Applies-to Doc. Type': 'Receipt', 'Applies-to Doc. No.': '107020', 'Applies-to Doc. Line No.': 10000, 'Item No.': '1000', 'Qty. to Assign': 1, 'Amount to Assign': 150 }],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'Purch.-Post (Yes/No) confirms and runs Purch.-Post.',
      touches: [
        { obj: 'CU91', op: 'C' },
        { obj: 'PurchHeader', op: 'M', detail: 'Receive := true, Invoice := true' },
      ],
      flows: [
        { from: 'PurchHeader', to: 'CU91', label: 'Post' },
        { from: 'CU91', to: 'CU90' },
      ],
    },
    {
      title: 'Check & assign numbers',
      narrative: 'Besides the standard checks, Purch.-Post checks that each Charge (Item) line is fully assigned, then draws the Posting No.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchSetup', op: 'R' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'ItemChargeAssgntPurch', op: 'R', detail: 'fully assigned?' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
      ],
      flows: [
        { from: 'CU90', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc', 'Codeunit 90 "Purch.-Post": OnBeforeTestPurchLineItemCharge'],
    },
    {
      title: 'Create the posted invoice',
      narrative: 'A normal Purch. Inv. Header and lines are inserted for the carrier.',
      touches: [
        { obj: 'PurchInvHeader', op: 'I' },
        { obj: 'PurchInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchInvHeader' },
        { from: 'CU90', to: 'PurchInvLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert'],
      records: [{ obj: 'PurchInvHeader', op: 'I', rows: [{ 'No.': '108018', 'Buy-from Vendor No.': '30000', 'Vendor Invoice No.': 'FR-778', Amount: 150, 'Amount Including VAT': 187.5 }] }],
    },
    {
      title: 'Add the charge to the desks\' cost',
      narrative:
        'For each assignment, Purch.-Post posts an Item Journal Line carrying the Item Charge No., aimed at the receipt\'s original item ledger entry 3310. No new Item Ledger Entry is created and no quantity moves. A new Value Entry adds 150 of actual cost to entry 3310, raising the desks\' unit cost from 600 to 630. If some desks were already sold, Adjust Cost – Item Entries will later pass the extra cost on to COGS.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'ILE', op: 'R', detail: 'receipt entry 3310' },
        { obj: 'ValueEntry', op: 'I', detail: 'Item Charge No. = FREIGHT' },
      ],
      flows: [
        { from: 'CU90', to: 'CU22', label: 'Item Jnl. Line (charge)' },
        { from: 'CU22', to: 'ValueEntry' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostItemJnlLineItemCharges', 'Codeunit 90 "Purch.-Post": OnAfterPostItemJnlLineItemCharges'],
      records: [
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7910, 'Item Ledger Entry No.': 3310, 'Entry Type': 'Direct Cost', 'Item Charge No.': 'FREIGHT', 'Valued Quantity': 5, 'Cost Amount (Actual)': 150, 'Document No.': '108018' }] },
      ],
    },
    {
      title: 'Post the extra inventory value to G/L',
      condition: 'Automatic Cost Posting on',
      narrative: 'Inventory is debited by 150 and Direct Cost Applied is credited. The freight is now part of the balance-sheet value of stock.',
      touches: [
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Direct Cost Applied (charge prod. group)' },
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
            { 'Entry No.': 9270, ...GL.inventory, 'Document No.': '108018', Amount: 150 },
            { 'Entry No.': 9271, ...GL.directCostApplied, 'Document No.': '108018', Amount: -150 },
          ],
        },
      ],
    },
    {
      title: 'Post purchase, VAT and carrier',
      narrative: 'Purch. Post Invoice debits the Purch. Account for the charge\'s posting group and Purchase VAT, and credits Payables. A Vendor Ledger Entry for the carrier is created.',
      touches: [
        { obj: 'CU816', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Purch. Account' },
        { obj: 'VATPostingSetup', op: 'R' },
        { obj: 'VendPostingGroup', op: 'R' },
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
      events: ['Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost'],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9272, ...GL.purchCharges, 'Document No.': '108018', Amount: 150 },
            { 'Entry No.': 9273, ...GL.purchVat, 'Document No.': '108018', Amount: 37.5 },
            { 'Entry No.': 9274, ...GL.payables, 'Document No.': '108018', Amount: -187.5 },
          ],
        },
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1520, 'Vendor No.': '30000', 'Document Type': 'Invoice', 'External Document No.': 'FR-778', Amount: -187.5, Open: 'Yes' }] },
      ],
    },
    {
      title: 'Clean up',
      narrative: 'The Item Charge Assignment (Purch) records and the invoice document are deleted. Value Entry 7910 (Item Charge No. FREIGHT) is the lasting link between the freight invoice and the desks.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'ItemChargeAssgntPurch', op: 'D' },
        { obj: 'PurchLine', op: 'D' },
        { obj: 'PurchHeader', op: 'D' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc'],
    },
  ],
};
