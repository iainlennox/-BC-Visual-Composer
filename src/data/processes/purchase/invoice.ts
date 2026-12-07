import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: a direct Purchase Invoice document with an item line and a G/L account (expense) line.

export const purchInvoice: Process = {
  id: 'purch-invoice-post',
  name: 'Post Purchase Invoice',
  area: 'Purchase',
  group: 'Invoices & Credits',
  summary:
    'Posting a vendor invoice directly, without an order. Items are received and invoiced in one go, and a G/L Account line posts an expense straight to its account.',
  scenario: 'Invoice 107101 from vendor 20000, Vendor Invoice No. INV-5200: 2 × Desk @ 600 plus a G/L Account line 8410 Office Supplies @ 200. VAT 25%, Automatic Cost Posting on.',
  lanes: DOC_LANES,
  layout: [
    { obj: 'PurchSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Vendor', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3 },
    { obj: 'Item', lane: 0, row: 4.5 },
    { obj: 'InvPostingSetup', lane: 0, row: 5.5 },
    { obj: 'GLAccount', lane: 0, row: 6.8 },
    { obj: 'GenPostingSetup', lane: 0, row: 7.8 },
    { obj: 'VATPostingSetup', lane: 0, row: 8.8 },
    { obj: 'VendPostingGroup', lane: 0, row: 9.8 },

    { obj: 'PurchHeader', lane: 1, row: 0.5 },
    { obj: 'PurchLine', lane: 1, row: 1.5 },
    { obj: 'InvPostingBuffer', lane: 1, row: 8 },

    { obj: 'CU91', lane: 2, row: 0 },
    { obj: 'CU90', lane: 2, row: 1.4 },
    { obj: 'NoSeriesCU', lane: 2, row: 2.6 },
    { obj: 'CU415', lane: 2, row: 3.6 },
    { obj: 'CU22', lane: 2, row: 5 },
    { obj: 'CU5802', lane: 2, row: 6.6 },
    { obj: 'CU816', lane: 2, row: 8 },
    { obj: 'CU12', lane: 2, row: 9.2 },

    { obj: 'PurchRcptHeader', lane: 3, row: 0 },
    { obj: 'PurchRcptLine', lane: 3, row: 1 },
    { obj: 'PurchInvHeader', lane: 3, row: 2.3 },
    { obj: 'PurchInvLine', lane: 3, row: 3.3 },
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
      title: 'Purchase invoice is ready',
      narrative: 'A Purchase Header with Document Type = Invoice. Item lines will update stock. G/L Account lines are expenses (or assets) that skip inventory completely.',
      touches: [
        { obj: 'PurchHeader', op: 'R' },
        { obj: 'PurchLine', op: 'R' },
      ],
      records: [
        {
          obj: 'PurchLine',
          op: 'R',
          rows: [
            { 'Line No.': 10000, Type: 'Item', 'No.': '1000', Description: 'Desk', Quantity: 2, 'Direct Unit Cost': 600, 'Line Amount': 1200 },
            { 'Line No.': 20000, Type: 'G/L Account', 'No.': '8410', Description: 'Office Supplies', Quantity: 1, 'Direct Unit Cost': 200, 'Line Amount': 200 },
          ],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'For an invoice there is no Receive/Invoice choice. Purch.-Post (Yes/No) confirms and sets both flags.',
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
      narrative: 'Standard checks run, plus the Vendor Invoice No. (if mandatory) and the G/L account on the expense line (Posting type, not blocked, Direct Posting). The unposted number 107101 is kept as Pre-Assigned No. on the posted invoice.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchSetup', op: 'R', detail: 'Ext. Doc. No. Mandatory' },
        { obj: 'GLSetup', op: 'R' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'GLAccount', op: 'R', detail: 'Account Type, Blocked, Direct Posting' },
        { obj: 'CU415', op: 'C', detail: 'only if Status = Open' },
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'PurchHeader', op: 'M', detail: 'Posting No., Receiving No.' },
      ],
      flows: [
        { from: 'CU90', to: 'CU415', label: 'release if open' },
        { from: 'CU90', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc'],
    },
    {
      title: 'Create a posted receipt',
      condition: 'Only if "Receipt on Invoice" is enabled in Purchases & Payables Setup',
      narrative: 'With Receipt on Invoice, a posted receipt is created for the item line as a goods-in record.',
      touches: [
        { obj: 'PurchSetup', op: 'R', detail: 'Receipt on Invoice' },
        { obj: 'PurchRcptHeader', op: 'I' },
        { obj: 'PurchRcptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchRcptHeader' },
        { from: 'CU90', to: 'PurchRcptLine' },
      ],
    },
    {
      title: 'Post the item line',
      narrative: 'Only the Item line goes through Item Jnl.-Post Line. It is received and invoiced at once, so the Value Entry holds actual cost straight away. The G/L Account line skips this step.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'CU22', label: 'Item line only' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      records: [
        { obj: 'ILE', op: 'I', rows: [{ 'Entry No.': 3370, 'Item No.': '1000', 'Entry Type': 'Purchase', Quantity: 2, 'Invoiced Quantity': 2, Open: 'Yes' }] },
        { obj: 'ValueEntry', op: 'I', rows: [{ 'Entry No.': 7880, 'Item Ledger Entry No.': 3370, 'Cost Amount (Actual)': 1200, 'Purchase Amount (Actual)': 1200 }] },
      ],
    },
    {
      title: 'Post inventory value to G/L',
      condition: 'Automatic Cost Posting on',
      narrative: 'Inventory is debited and Direct Cost Applied is credited for the desks.',
      touches: [
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R' },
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
            { 'Entry No.': 9240, ...GL.inventory, 'Document No.': '108017', Amount: 1200 },
            { 'Entry No.': 9241, ...GL.directCostApplied, 'Document No.': '108017', Amount: -1200 },
          ],
        },
      ],
    },
    {
      title: 'Create the posted invoice',
      narrative: 'A Purch. Inv. Header and lines are inserted. Order No. is blank because there was no order.',
      touches: [
        { obj: 'PurchInvHeader', op: 'I' },
        { obj: 'PurchInvLine', op: 'I' },
      ],
      flows: [
        { from: 'CU90', to: 'PurchInvHeader' },
        { from: 'CU90', to: 'PurchInvLine' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert'],
      records: [{ obj: 'PurchInvHeader', op: 'I', rows: [{ 'No.': '108017', 'Pre-Assigned No.': '107101', 'Vendor Invoice No.': 'INV-5200', Amount: 1400, 'Amount Including VAT': 1750 }] }],
    },
    {
      title: 'Post purchase, expense, VAT and vendor',
      narrative:
        'Purch. Post Invoice builds the buffer. The item line debits the Purch. Account from General Posting Setup, while the G/L line debits 8410 directly. VAT is calculated on 1,400. The Vendor Ledger Entry for −1,750 is created and Payables is credited.',
      touches: [
        { obj: 'CU816', op: 'C' },
        { obj: 'InvPostingBuffer', op: 'I', detail: 'temporary' },
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'Purch. Account (item line)' },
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
      events: [
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost',
        'Codeunit 826 "Purch. Post Invoice Events": OnAfterGetPurchAccount',
        'Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine',
      ],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9242, ...GL.purch, 'Document No.': '108017', Amount: 1200 },
            { 'Entry No.': 9243, ...GL.officeSupplies, 'Document No.': '108017', Amount: 200 },
            { 'Entry No.': 9244, ...GL.purchVat, 'Document No.': '108017', Amount: 350 },
            { 'Entry No.': 9245, ...GL.payables, 'Document No.': '108017', Amount: -1750 },
          ],
        },
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1490, 'Document Type': 'Invoice', 'External Document No.': 'INV-5200', Amount: -1750, Open: 'Yes' }] },
      ],
    },
    {
      title: 'Delete the invoice document',
      narrative: 'A purchase invoice document is always fully posted, so it is always deleted.',
      touches: [
        { obj: 'CU90', op: 'C' },
        { obj: 'PurchLine', op: 'D' },
        { obj: 'PurchHeader', op: 'D' },
      ],
      events: ['Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc'],
    },
  ],
};
