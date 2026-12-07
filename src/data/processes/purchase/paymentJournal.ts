import type { Process } from '../../../model';
import { GL, JNL_LANES } from './common';

// Scenario: paying the purchase-journal invoice G00012 (vendor 20000, 1,250) from the Payment Journal.

export const purchPaymentJournal: Process = {
  id: 'purch-payment-journal-post',
  name: 'Post Payment Journal (applied)',
  area: 'Purchase',
  group: 'Vendor Payments',
  summary:
    'Paying a vendor from the bank. Suggest Vendor Payments can fill the journal from open, due invoices. Posting creates the payment entry, closes the invoice through application, and records the money leaving the bank.',
  scenario:
    'Payment Journal PAYMENT / GENERAL: Payment G03001, Vendor 20000, Amount 1,250, Bal. Account = Bank Account CHECKING, Applies-to Doc. No. = invoice G00012 (posted from the Purchase Journal).',
  lanes: JNL_LANES,
  layout: [
    { obj: 'GenJnlTemplate', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'NoSeriesLine', lane: 0, row: 2 },
    { obj: 'Vendor', lane: 0, row: 3.3 },
    { obj: 'VendPostingGroup', lane: 0, row: 4.3 },
    { obj: 'PaymentTerms', lane: 0, row: 5.3 },
    { obj: 'BankAccount', lane: 0, row: 6.6 },
    { obj: 'BankAccPostingGroup', lane: 0, row: 7.6 },

    { obj: 'Rep393', lane: 1, row: 0 },
    { obj: 'GenJnlBatch', lane: 1, row: 1.3 },
    { obj: 'GenJnlLine', lane: 1, row: 2.3 },
    { obj: 'PostedGenJnlLine', lane: 1, row: 7.6 },

    { obj: 'CU231', lane: 2, row: 1 },
    { obj: 'CU13', lane: 2, row: 2.3 },
    { obj: 'CU11', lane: 2, row: 3.6 },
    { obj: 'CU12', lane: 2, row: 5.3 },

    { obj: 'VLE', lane: 3, row: 2.5 },
    { obj: 'DVLE', lane: 3, row: 3.5 },
    { obj: 'GLEntry', lane: 3, row: 4.8 },
    { obj: 'BankLedgerEntry', lane: 3, row: 5.8 },
    { obj: 'GLReg', lane: 3, row: 6.8 },
  ],
  steps: [
    {
      title: 'Suggest Vendor Payments',
      condition: 'Only if the journal is filled with Suggest Vendor Payments. Lines can also be typed in.',
      narrative:
        'The Suggest Vendor Payments batch job (report 393) looks for open Vendor Ledger Entries due by a date (optionally including those still within the payment discount period), and creates one payment line per vendor or per invoice, already applied.',
      touches: [
        { obj: 'Rep393', op: 'C' },
        { obj: 'VLE', op: 'R', detail: 'open, due' },
        { obj: 'Vendor', op: 'R' },
        { obj: 'GenJnlLine', op: 'I' },
      ],
      flows: [
        { from: 'Rep393', to: 'VLE', label: 'find due entries' },
        { from: 'Rep393', to: 'GenJnlLine', label: 'create lines' },
      ],
      records: [
        {
          obj: 'GenJnlLine',
          op: 'I',
          rows: [{ 'Document Type': 'Payment', 'Document No.': 'G03001', 'Account Type': 'Vendor', 'Account No.': '20000', Amount: 1250, 'Bal. Account Type': 'Bank Account', 'Bal. Account No.': 'CHECKING', 'Applies-to Doc. Type': 'Invoice', 'Applies-to Doc. No.': 'G00012' }],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'A payment to a vendor is a positive (debit) amount on the vendor, because it reduces what you owe. Gen. Jnl.-Post confirms and runs the batch. Lines with Bank Payment Type = Computer Check or Electronic Payment must be printed or exported first.',
      touches: [
        { obj: 'GenJnlTemplate', op: 'R', detail: 'Type = Payments' },
        { obj: 'GenJnlBatch', op: 'R' },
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
      title: 'Check lines & balance',
      narrative: 'Gen. Jnl.-Check Line validates each line (posting date, vendor and bank not blocked, dimensions), and the batch must balance per document.',
      touches: [
        { obj: 'CU11', op: 'C' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Vendor', op: 'R', detail: 'Blocked = Payment / All' },
        { obj: 'BankAccount', op: 'R', detail: 'Blocked' },
        { obj: 'NoSeriesLine', op: 'M', detail: 'only with Posting No. Series' },
      ],
      flows: [{ from: 'CU13', to: 'CU11', label: 'per line' }],
    },
    {
      title: 'Post the vendor payment entry',
      narrative: 'Gen. Jnl.-Post Line creates a Payment-type Vendor Ledger Entry for +1,250 with an Initial Entry detailed entry, and debits Payables.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'VendPostingGroup', op: 'R', detail: 'Payables Account' },
        { obj: 'VLE', op: 'I' },
        { obj: 'DVLE', op: 'I', detail: 'Initial Entry' },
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
        { obj: 'VLE', op: 'I', rows: [{ 'Entry No.': 1530, 'Vendor No.': '20000', 'Document Type': 'Payment', 'Document No.': 'G03001', Amount: 1250 }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9280, ...GL.payables, 'Document No.': 'G03001', Amount: 1250 }] },
      ],
    },
    {
      title: 'Apply the payment to the invoice',
      narrative:
        'Applies-to Doc. No. makes Gen. Jnl.-Post Line apply the payment to invoice entry 1460 straight away. Two Application-type Detailed Vendor Ledg. Entries cancel the amounts out, and both Vendor Ledger Entries close.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'DVLE', op: 'I', detail: '2 × Application' },
        { obj: 'VLE', op: 'M', detail: 'Open = No, Closed by Entry No.' },
      ],
      flows: [
        { from: 'CU12', to: 'DVLE' },
        { from: 'CU12', to: 'VLE' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeApplyVendLedgEntry'],
      records: [
        {
          obj: 'DVLE',
          op: 'I',
          rows: [
            { 'Vendor Ledger Entry No.': 1530, 'Entry Type': 'Initial Entry', Amount: 1250 },
            { 'Vendor Ledger Entry No.': 1530, 'Entry Type': 'Application', Amount: -1250 },
            { 'Vendor Ledger Entry No.': 1460, 'Entry Type': 'Application', Amount: 1250 },
          ],
        },
        {
          obj: 'VLE',
          op: 'M',
          rows: [
            { 'Entry No.': 1460, 'Document Type': 'Invoice', 'Remaining Amount': 0, Open: 'No', 'Closed by Entry No.': 1530 },
            { 'Entry No.': 1530, 'Document Type': 'Payment', 'Remaining Amount': 0, Open: 'No' },
          ],
        },
      ],
    },
    {
      title: 'Payment discount received',
      condition: 'Only if paid by the invoice\'s Pmt. Discount Date (from Payment Terms). Not the case in this sample.',
      narrative: 'If you pay early and take the vendor\'s discount, the application adds a Payment Discount detailed entry and posts the discount to the Payment Disc. Credit Acc. on the Vendor Posting Group (with a VAT adjustment if Adjust for Payment Discount is on).',
      touches: [
        { obj: 'PaymentTerms', op: 'R', detail: 'Discount Date Calculation, Discount %' },
        { obj: 'VendPostingGroup', op: 'R', detail: 'Payment Disc. Credit Acc.' },
        { obj: 'DVLE', op: 'I', detail: 'Payment Discount' },
        { obj: 'GLEntry', op: 'I', detail: 'discount account' },
      ],
    },
    {
      title: 'Post the bank side',
      narrative: 'The balancing Bank Account creates a negative Bank Account Ledger Entry (open until reconciled) and credits the bank\'s G/L account.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'BankAccPostingGroup', op: 'R', detail: 'G/L Account No.' },
        { obj: 'BankLedgerEntry', op: 'I' },
        { obj: 'GLEntry', op: 'I' },
      ],
      flows: [
        { from: 'CU12', to: 'BankLedgerEntry' },
        { from: 'CU12', to: 'GLEntry' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInitBankAccLedgEntry'],
      records: [
        { obj: 'BankLedgerEntry', op: 'I', rows: [{ 'Entry No.': 620, 'Bank Account No.': 'CHECKING', 'Document No.': 'G03001', Amount: -1250, Open: 'Yes' }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9281, ...GL.bank, 'Document No.': 'G03001', Amount: -1250 }] },
      ],
    },
    {
      title: 'Register & clean up',
      condition: 'Copy to posted lines only if "Copy to Posted Jnl. Lines" is enabled on the batch',
      narrative: 'One G/L Register entry is created for the batch. Lines are copied to Posted Gen. Journal Line if the batch is set up for it, then deleted.',
      touches: [
        { obj: 'GLReg', op: 'I' },
        { obj: 'PostedGenJnlLine', op: 'I' },
        { obj: 'GenJnlLine', op: 'D' },
      ],
      flows: [
        { from: 'CU12', to: 'GLReg' },
        { from: 'CU13', to: 'PostedGenJnlLine', label: 'copy' },
      ],
      records: [{ obj: 'GLReg', op: 'I', rows: [{ 'No.': 430, 'From Entry No.': 9280, 'To Entry No.': 9281, 'Source Code': 'PAYMENTJNL' }] }],
    },
  ],
};
