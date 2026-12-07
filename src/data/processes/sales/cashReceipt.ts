import type { Process } from '../../../model';
import { GL, JNL_LANES } from './common';

// Scenario: customer pays invoice 103030 in full through the cash receipt journal, applied at posting.

export const salesCashReceipt: Process = {
  id: 'sales-cash-receipt-post',
  name: 'Post Cash Receipt Journal (applied)',
  area: 'Sales',
  group: 'Customer Payments',
  summary:
    'Recording a customer payment received in the bank and applying it to the invoice it pays. Covers the payment entry, the application, the bank ledger, and the optional payment discount.',
  scenario:
    'Journal CASHRCPT / GENERAL: Payment G02001, Customer 10000, Amount −3,500, Bal. Account = Bank Account CHECKING, Applies-to Doc. No. = invoice 103030.',
  lanes: JNL_LANES,
  layout: [
    { obj: 'GenJnlTemplate', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'NoSeriesLine', lane: 0, row: 2 },
    { obj: 'Customer', lane: 0, row: 3.3 },
    { obj: 'CustPostingGroup', lane: 0, row: 4.3 },
    { obj: 'PaymentTerms', lane: 0, row: 5.3 },
    { obj: 'BankAccount', lane: 0, row: 6.6 },
    { obj: 'BankAccPostingGroup', lane: 0, row: 7.6 },

    { obj: 'GenJnlBatch', lane: 1, row: 0.5 },
    { obj: 'GenJnlLine', lane: 1, row: 1.5 },
    { obj: 'CU225', lane: 1, row: 3 },
    { obj: 'PostedGenJnlLine', lane: 1, row: 7.6 },

    { obj: 'CU231', lane: 2, row: 0.5 },
    { obj: 'CU13', lane: 2, row: 2 },
    { obj: 'CU11', lane: 2, row: 3.3 },
    { obj: 'CU12', lane: 2, row: 5 },

    { obj: 'CLE', lane: 3, row: 2.5 },
    { obj: 'DCLE', lane: 3, row: 3.5 },
    { obj: 'GLEntry', lane: 3, row: 4.8 },
    { obj: 'BankLedgerEntry', lane: 3, row: 5.8 },
    { obj: 'GLReg', lane: 3, row: 6.8 },
  ],
  steps: [
    {
      title: 'Payment line is ready',
      narrative:
        'A Gen. Journal Line in a Cash Receipts template. Applies-to Doc. No. is set either by typing it or with the Apply Entries action. Apply Entries runs Gen. Jnl.-Apply (codeunit 225), which shows the open entries and writes the chosen one back to the journal line. The balancing side is the bank account the money arrived in.',
      touches: [
        { obj: 'GenJnlTemplate', op: 'R', detail: 'Type = Cash Receipts' },
        { obj: 'GenJnlBatch', op: 'R' },
        { obj: 'GenJnlLine', op: 'R' },
        { obj: 'CU225', op: 'C', detail: 'only if Apply Entries is used' },
        { obj: 'CLE', op: 'R', detail: 'open invoices' },
      ],
      flows: [
        { from: 'GenJnlLine', to: 'CU225', label: 'Apply Entries' },
        { from: 'CU225', to: 'CLE', label: 'pick open entry' },
      ],
      records: [
        {
          obj: 'GenJnlLine',
          op: 'R',
          rows: [{ 'Document Type': 'Payment', 'Document No.': 'G02001', 'Account Type': 'Customer', 'Account No.': '10000', Amount: -3500, 'Bal. Account Type': 'Bank Account', 'Bal. Account No.': 'CHECKING', 'Applies-to Doc. Type': 'Invoice', 'Applies-to Doc. No.': '103030' }],
        },
      ],
    },
    {
      title: 'User presses Post',
      narrative: 'Gen. Jnl.-Post confirms, then hands the batch to Gen. Jnl.-Post Batch.',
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
      title: 'Check lines & balance',
      narrative: 'Each line goes through Gen. Jnl.-Check Line. The batch must balance per Document No. / Posting Date. Here the bal. account on the same line balances it.',
      touches: [
        { obj: 'CU11', op: 'C' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Customer', op: 'R', detail: 'Blocked = All blocks payments' },
        { obj: 'BankAccount', op: 'R', detail: 'Blocked' },
        { obj: 'NoSeriesLine', op: 'M', detail: 'only with Posting No. Series' },
      ],
      flows: [{ from: 'CU13', to: 'CU11', label: 'per line' }],
    },
    {
      title: 'Post the customer payment entry',
      narrative: 'Gen. Jnl.-Post Line creates a Payment-type Cust. Ledger Entry for −3,500 with an Initial Entry detailed entry, and credits Receivables.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'CustPostingGroup', op: 'R', detail: 'Receivables Account' },
        { obj: 'CLE', op: 'I' },
        { obj: 'DCLE', op: 'I', detail: 'Initial Entry' },
        { obj: 'GLEntry', op: 'I' },
      ],
      flows: [
        { from: 'CU13', to: 'CU12', label: 'per line' },
        { from: 'CU12', to: 'CLE' },
        { from: 'CU12', to: 'DCLE' },
        { from: 'CU12', to: 'GLEntry' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforePostGenJnlLine', 'Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustLedgEntryInsert'],
      records: [
        { obj: 'CLE', op: 'I', rows: [{ 'Entry No.': 2230, 'Document Type': 'Payment', 'Document No.': 'G02001', Amount: -3500 }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9200, ...GL.receivables, 'Document No.': 'G02001', Amount: -3500 }] },
      ],
    },
    {
      title: 'Apply the payment to the invoice',
      narrative:
        'Because of Applies-to Doc. No., the payment is applied to invoice entry 2210 straight away. Two Application-type Detailed Cust. Ledg. Entries cancel the amounts out. Both Cust. Ledger Entries get Open = No, and the invoice\'s Closed by Entry No. points to the payment. Applying in the same currency with no discount creates no G/L entries.',
      touches: [
        { obj: 'CU12', op: 'C' },
        { obj: 'DCLE', op: 'I', detail: '2 × Application' },
        { obj: 'CLE', op: 'M', detail: 'Open = No, Closed by Entry No.' },
      ],
      flows: [
        { from: 'CU12', to: 'DCLE' },
        { from: 'CU12', to: 'CLE' },
      ],
      events: ['Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeApplyCustLedgEntry'],
      records: [
        {
          obj: 'DCLE',
          op: 'I',
          rows: [
            { 'Cust. Ledger Entry No.': 2230, 'Entry Type': 'Initial Entry', Amount: -3500, 'Applied Cust. Ledger Entry No.': '' },
            { 'Cust. Ledger Entry No.': 2230, 'Entry Type': 'Application', Amount: 3500, 'Applied Cust. Ledger Entry No.': 2230 },
            { 'Cust. Ledger Entry No.': 2210, 'Entry Type': 'Application', Amount: -3500, 'Applied Cust. Ledger Entry No.': 2230 },
          ],
        },
        {
          obj: 'CLE',
          op: 'M',
          rows: [
            { 'Entry No.': 2210, 'Document Type': 'Invoice', 'Remaining Amount': 0, Open: 'No', 'Closed by Entry No.': 2230 },
            { 'Entry No.': 2230, 'Document Type': 'Payment', 'Remaining Amount': 0, Open: 'No', 'Closed by Entry No.': '' },
          ],
        },
      ],
    },
    {
      title: 'Payment discount',
      condition: 'Only if paid by the invoice\'s Pmt. Discount Date (from Payment Terms) and the payment covers the amount minus the discount. Not the case in this sample.',
      narrative:
        'If the customer takes a discount (e.g. 2% within 8 days), the application adds a Payment Discount detailed entry, posts the discount to the Payment Disc. Debit Acc. on the Customer Posting Group, and (if Adjust for Payment Discount is on) adjusts VAT. Payment Tolerance and FCY realized gains/losses work the same way, through detailed entries.',
      touches: [
        { obj: 'PaymentTerms', op: 'R', detail: 'Discount Date Calculation, Discount %' },
        { obj: 'CustPostingGroup', op: 'R', detail: 'Payment Disc. Debit Acc.' },
        { obj: 'DCLE', op: 'I', detail: 'Payment Discount' },
        { obj: 'GLEntry', op: 'I', detail: 'discount account' },
      ],
    },
    {
      title: 'Post the bank side',
      narrative: 'The balancing Bank Account creates a Bank Account Ledger Entry (open until reconciled on a bank statement) and debits the bank\'s G/L account from Bank Account Posting Group.',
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
        { obj: 'BankLedgerEntry', op: 'I', rows: [{ 'Entry No.': 610, 'Bank Account No.': 'CHECKING', 'Document No.': 'G02001', Amount: 3500, Open: 'Yes' }] },
        { obj: 'GLEntry', op: 'I', rows: [{ 'Entry No.': 9201, ...GL.bank, 'Document No.': 'G02001', Amount: 3500 }] },
      ],
    },
    {
      title: 'Register & clean up',
      condition: 'Copy to posted lines only if "Copy to Posted Jnl. Lines" is enabled on the batch',
      narrative: 'The G/L Register records the entry ranges. Journal lines are copied to Posted Gen. Journal Line if the batch is set up for it, then deleted.',
      touches: [
        { obj: 'GLReg', op: 'I' },
        { obj: 'PostedGenJnlLine', op: 'I' },
        { obj: 'GenJnlLine', op: 'D' },
      ],
      flows: [
        { from: 'CU12', to: 'GLReg' },
        { from: 'CU13', to: 'PostedGenJnlLine', label: 'copy' },
      ],
      records: [{ obj: 'GLReg', op: 'I', rows: [{ 'No.': 420, 'From Entry No.': 9200, 'To Entry No.': 9201, 'Source Code': 'CASHRECJNL' }] }],
    },
  ],
};
