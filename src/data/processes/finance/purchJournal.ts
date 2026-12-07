import type { Process } from '../../../model';

// Scenario: Purchase Journal (Gen. Journal template type Purchases), one vendor invoice line
// balanced against an expense G/L account with 25% VAT.

export const purchJnlPost: Process = {
  id: 'purch-journal-post',
  name: 'Post Purchase Journal',
  area: 'Finance',
  group: 'Journals',
  summary: 'Posting a vendor invoice straight from a purchase journal (a Gen. Journal with template type Purchases), with no purchase document.',
  scenario: 'Journal PURCHASES / DEFAULT: Vendor 20000, Invoice G00012, Amount −1,250. Balancing account G/L 8410 Office Supplies, Gen. Posting Type Purchase, VAT 25%.',
  lanes: ['Setup & Master Data', 'Journal', 'Posting Logic', 'Financial Ledgers'],
  layout: [
    { obj: 'GenJnlTemplate', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'NoSeriesLine', lane: 0, row: 2 },
    { obj: 'Vendor', lane: 0, row: 3.3 },
    { obj: 'VendPostingGroup', lane: 0, row: 4.3 },
    { obj: 'GLAccount', lane: 0, row: 5.6 },
    { obj: 'GenPostingSetup', lane: 0, row: 6.6 },
    { obj: 'VATPostingSetup', lane: 0, row: 7.6 },

    { obj: 'GenJnlBatch', lane: 1, row: 0.5 },
    { obj: 'GenJnlLine', lane: 1, row: 1.5 },
    { obj: 'PostedGenJnlLine', lane: 1, row: 6 },

    { obj: 'CU231', lane: 2, row: 0.5 },
    { obj: 'CU13', lane: 2, row: 2 },
    { obj: 'CU11', lane: 2, row: 3.3 },
    { obj: 'CU12', lane: 2, row: 5 },

    { obj: 'VLE', lane: 3, row: 2.5 },
    { obj: 'DVLE', lane: 3, row: 3.5 },
    { obj: 'GLEntry', lane: 3, row: 4.8 },
    { obj: 'VATEntry', lane: 3, row: 5.8 },
    { obj: 'GLReg', lane: 3, row: 6.8 },
  ],
  steps: [
    {
      title: 'Journal lines are ready',
      narrative: 'The lines live in Gen. Journal Line, filtered by template and batch. Template type Purchases sets defaults such as Gen. Posting Type and the source code (PURCHJNL).',
      touches: [
        { obj: 'GenJnlTemplate', op: 'R' },
        { obj: 'GenJnlBatch', op: 'R' },
        { obj: 'GenJnlLine', op: 'R' },
      ],
      records: [
        {
          obj: 'GenJnlLine',
          op: 'R',
          rows: [{ 'Line No.': 10000, 'Document Type': 'Invoice', 'Document No.': 'G00012', 'Account Type': 'Vendor', 'Account No.': '20000', Amount: -1250, 'Bal. Account Type': 'G/L Account', 'Bal. Account No.': '8410' }],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'Gen. Jnl.-Post asks "Do you want to post the journal lines?" and then runs Gen. Jnl.-Post Batch for the batch.',
      touches: [
        { obj: 'CU231', op: 'C' },
        { obj: 'CU13', op: 'C' },
      ],
      flows: [
        { from: 'GenJnlLine', to: 'CU231', label: 'Post' },
        { from: 'CU231', to: 'CU13', label: 'batch' },
      ],
      events: ['Codeunit 13 "Gen. Jnl.-Post Batch": OnBeforeCode'],
    },
    {
      title: 'Check every line',
      narrative: 'Each line goes through Gen. Jnl.-Check Line: posting date allowed, mandatory fields, accounts not blocked, dimensions valid. The batch then checks that each Document No. / Posting Date balances to zero; otherwise you get "…is out of balance".',
      touches: [
        { obj: 'CU11', op: 'C' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Vendor', op: 'R', detail: 'Blocked' },
        { obj: 'GLAccount', op: 'R', detail: 'Blocked, Direct Posting' },
      ],
      flows: [{ from: 'CU13', to: 'CU11', label: 'per line' }],
    },
    {
      title: 'Renumber documents',
      condition: 'Only if the batch has a Posting No. Series',
      narrative: 'If the batch uses a Posting No. Series, document numbers are replaced with the next numbers from that series as lines are posted.',
      touches: [
        { obj: 'GenJnlBatch', op: 'R', detail: 'Posting No. Series' },
        { obj: 'NoSeriesLine', op: 'M' },
      ],
    },
    {
      title: 'Post the vendor side',
      narrative: 'Gen. Jnl.-Post Line posts the Account side of the line. Because the account type is Vendor, it creates a Vendor Ledger Entry, a Detailed Vendor Ledg. Entry (Initial Entry), and a G/L credit to the Payables account from Vendor Posting Group.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'VendPostingGroup', op: 'R', detail: 'Payables Account' },
        { obj: 'VLE', op: 'I' },
        { obj: 'DVLE', op: 'I' },
        { obj: 'GLEntry', op: 'I' },
      ],
      flows: [
        { from: 'CU13', to: 'CU12', label: 'per line' },
        { from: 'CU12', to: 'VLE' },
        { from: 'CU12', to: 'DVLE' },
        { from: 'CU12', to: 'GLEntry' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforePostGenJnlLine', 'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert'],
      records: [
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1460, 'Vendor No.': '20000', 'Document Type': 'Invoice', 'Document No.': 'G00012', Amount: -1250, Open: 'Yes' }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9130, 'G/L Account No.': '5410', Name: 'Vendors, Domestic', Amount: -1250 }] },
      ],
    },
    {
      title: 'Post the balancing side and VAT',
      narrative: 'The balancing account (G/L 8410, Gen. Posting Type Purchase) is debited with the amount excluding VAT. VAT Posting Setup works out 25% VAT, which is posted to the Purchase VAT account and recorded in a VAT Entry.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'GenPostingSetup', op: 'R' },
        { obj: 'VATPostingSetup', op: 'R', detail: 'VAT %, Purchase VAT Account' },
        { obj: 'GLEntry', op: 'I' },
        { obj: 'VATEntry', op: 'I' },
      ],
      flows: [
        { from: 'CU12', to: 'GLEntry' },
        { from: 'CU12', to: 'VATEntry' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInsertVATEntry'],
      records: [
        {
          obj: 'GLEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 9131, 'G/L Account No.': '8410', Name: 'Office Supplies', Amount: 1000 },
            { 'Entry No.': 9132, 'G/L Account No.': '5630', Name: 'Purchase VAT 25%', Amount: 250 },
          ],
        },
        { obj: 'VATEntry', op: 'I', rows: [{ 'Entry No.': 4420, Type: 'Purchase', Base: 1000, Amount: 250 }] },
      ],
    },
    {
      title: 'Close the register',
      narrative: 'One G/L Register entry is created for the whole batch run, holding the range of G/L entries and VAT entries it created.',
      touches: [{ obj: 'GLReg', op: 'I' }],
      flows: [{ from: 'CU12', to: 'GLReg' }],
      records: [{ obj: 'GLReg', op: 'I', rows: [{ 'No.': 415, 'From Entry No.': 9130, 'To Entry No.': 9132, 'Source Code': 'PURCHJNL', 'Journal Batch Name': 'DEFAULT' }] }],
    },
    {
      title: 'Clean up the journal',
      condition: 'Copy to posted lines only if "Copy to Posted Jnl. Lines" is enabled on the batch',
      narrative: 'Posted lines are copied to Posted Gen. Journal Line if the batch is set up for it, then deleted from the journal. Lines in a recurring journal are kept and their posting dates moved forward instead. Everything commits together.',
      touches: [
        { obj: 'PostedGenJnlLine', op: 'I' },
        { obj: 'GenJnlLine', op: 'D' },
      ],
      flows: [{ from: 'CU13', to: 'PostedGenJnlLine', label: 'copy' }],
    },
  ],
};
