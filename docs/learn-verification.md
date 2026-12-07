# Microsoft Learn verification

Generated 2026-12-07 from <https://learn.microsoft.com/en-us/dynamics365/business-central/application/> by `scripts/learn_sync.py`.

**96 objects, 110 event references, 0 problems.**

## Objects

| Key | Kind | ID | Name | App | Result |
|---|---|---|---|---|---|
| GLSetup | table | 98 | [General Ledger Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.setup.general-ledger-setup) | base-application | ✅ |
| SalesSetup | table | 311 | [Sales & Receivables Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.setup.sales-&-receivables-setup) | base-application | ✅ |
| PurchSetup | table | 312 | [Purchases & Payables Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.setup.purchases-&-payables-setup) | base-application | ✅ |
| InvSetup | table | 313 | [Inventory Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.setup.inventory-setup) | base-application | ✅ |
| GenPostingSetup | table | 252 | [General Posting Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.setup.general-posting-setup) | base-application | ✅ |
| VATPostingSetup | table | 325 | [VAT Posting Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.vat.setup.vat-posting-setup) | base-application | ✅ |
| CustPostingGroup | table | 92 | [Customer Posting Group](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.customer.customer-posting-group) | base-application | ✅ |
| VendPostingGroup | table | 93 | [Vendor Posting Group](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.vendor.vendor-posting-group) | base-application | ✅ |
| InvPostingSetup | table | 5813 | [Inventory Posting Setup](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.item.inventory-posting-setup) | base-application | ✅ |
| NoSeriesLine | table | 309 | [No. Series Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/business-foundation/table/microsoft.foundation.noseries.no.-series-line) | business-foundation | ✅ |
| GenJnlTemplate | table | 80 | [Gen. Journal Template](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.journal.gen.-journal-template) | base-application | ✅ |
| PaymentTerms | table | 3 | [Payment Terms](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.foundation.paymentterms.payment-terms) | base-application | ✅ |
| BankAccPostingGroup | table | 277 | [Bank Account Posting Group](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.bank.bankaccount.bank-account-posting-group) | base-application | ✅ |
| ReturnReason | table | 6635 | [Return Reason](https://learn.microsoft.com/en-us/dynamics365/business-central/application/business-foundation/table/microsoft.foundation.auditcodes.return-reason) | business-foundation | ✅ |
| Customer | table | 18 | [Customer](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.customer.customer) | base-application | ✅ |
| Vendor | table | 23 | [Vendor](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.vendor.vendor) | base-application | ✅ |
| Item | table | 27 | [Item](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.item.item) | base-application | ✅ |
| GLAccount | table | 15 | [G/L Account](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.account.g-l-account) | base-application | ✅ |
| BankAccount | table | 270 | [Bank Account](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.bank.bankaccount.bank-account) | base-application | ✅ |
| PageApplyCustEntries | page | 232 | [Apply Customer Entries](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/page/microsoft.sales.receivables.apply-customer-entries) | base-application | ✅ |
| PageApplyVendEntries | page | 233 | [Apply Vendor Entries](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/page/microsoft.purchases.payables.apply-vendor-entries) | base-application | ✅ |
| ItemCharge | table | 5800 | [Item Charge](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.item.item-charge) | base-application | ✅ |
| SalesHeader | table | 36 | [Sales Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.document.sales-header) | base-application | ✅ |
| SalesLine | table | 37 | [Sales Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.document.sales-line) | base-application | ✅ |
| SalesHeaderArchive | table | 5107 | [Sales Header Archive](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.archive.sales-header-archive) | base-application | ✅ |
| PurchHeader | table | 38 | [Purchase Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.document.purchase-header) | base-application | ✅ |
| PurchLine | table | 39 | [Purchase Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.document.purchase-line) | base-application | ✅ |
| PurchHeaderArchive | table | 5109 | [Purchase Header Archive](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.archive.purchase-header-archive) | base-application | ✅ |
| GenJnlBatch | table | 232 | [Gen. Journal Batch](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.journal.gen.-journal-batch) | base-application | ✅ |
| GenJnlLine | table | 81 | [Gen. Journal Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.journal.gen.-journal-line) | base-application | ✅ |
| InvPostingBuffer | table | 55 | [Invoice Posting Buffer](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.receivablespayables.invoice-posting-buffer) | base-application | ✅ |
| ItemChargeAssgntPurch | table | 5805 | [Item Charge Assignment (Purch)](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.document.item-charge-assignment-(purch)) | base-application | ✅ |
| PostedGenJnlLine | table | 181 | [Posted Gen. Journal Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.journal.posted-gen.-journal-line) | base-application | ✅ |
| CU81 | codeunit | 81 | [Sales-Post (Yes/No)](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-(yes-no)) | base-application | ✅ |
| CU80 | codeunit | 80 | [Sales-Post](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post) | base-application | ✅ |
| CU414 | codeunit | 414 | [Release Sales Document](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.document.release-sales-document) | base-application | ✅ |
| CU91 | codeunit | 91 | [Purch.-Post (Yes/No)](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purch.-post-(yes-no)) | base-application | ✅ |
| CU90 | codeunit | 90 | [Purch.-Post](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purch.-post) | base-application | ✅ |
| CU415 | codeunit | 415 | [Release Purchase Document](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.document.release-purchase-document) | base-application | ✅ |
| CU443 | codeunit | 443 | [Sales-Post Prepayment (Yes/No)](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-prepayment-(yes-no)) | base-application | ✅ |
| CU442 | codeunit | 442 | [Sales-Post Prepayments](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-prepayments) | base-application | ✅ |
| CU226 | codeunit | 226 | [CustEntry-Apply Posted Entries](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.receivables.custentry-apply-posted-entries) | base-application | ✅ |
| CU815 | codeunit | 815 | [Sales Post Invoice](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-invoice) | base-application | ✅ |
| CU825 | codeunit | 825 | [Sales Post Invoice Events](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-invoice-events) | base-application | ✅ |
| CU816 | codeunit | 816 | [Purch. Post Invoice](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purch.-post-invoice) | base-application | ✅ |
| CU826 | codeunit | 826 | [Purch. Post Invoice Events](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purch.-post-invoice-events) | base-application | ✅ |
| CU5063 | codeunit | 5063 | [ArchiveManagement](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.utilities.archivemanagement) | base-application | ✅ |
| CU60 | codeunit | 60 | [Sales-Calc. Discount](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.document.sales-calc.-discount) | base-application | ✅ |
| CU225 | codeunit | 225 | [Gen. Jnl.-Apply](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.finance.receivablespayables.gen.-jnl.-apply) | base-application | ✅ |
| NoSeriesCU | codeunit | 310 | [No. Series](https://learn.microsoft.com/en-us/dynamics365/business-central/application/business-foundation/codeunit/microsoft.foundation.noseries.no.-series) | business-foundation | ✅ |
| CU1303 | codeunit | 1303 | [Correct Posted Sales Invoice](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.history.correct-posted-sales-invoice) | base-application | ✅ |
| CU82 | codeunit | 82 | [Sales-Post + Print](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-+-print) | base-application | ✅ |
| CU88 | codeunit | 88 | [Sales Post via Job Queue](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.sales.posting.sales-post-via-job-queue) | base-application | ✅ |
| CU445 | codeunit | 445 | [Purch.-Post Prepmt. (Yes/No)](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purch.-post-prepmt.-(yes-no)) | base-application | ✅ |
| CU444 | codeunit | 444 | [Purchase-Post Prepayments](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purchase-post-prepayments) | base-application | ✅ |
| CU5805 | codeunit | 5805 | [Item Charge Assgnt. (Purch.)](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.document.item-charge-assgnt.-(purch.)) | base-application | ✅ |
| CU227 | codeunit | 227 | [VendEntry-Apply Posted Entries](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.payables.vendentry-apply-posted-entries) | base-application | ✅ |
| CU1313 | codeunit | 1313 | [Correct Posted Purch. Invoice](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.history.correct-posted-purch.-invoice) | base-application | ✅ |
| CU92 | codeunit | 92 | [Purch.-Post + Print](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purch.-post-+-print) | base-application | ✅ |
| CU98 | codeunit | 98 | [Purchase Post via Job Queue](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.purchases.posting.purchase-post-via-job-queue) | base-application | ✅ |
| Rep393 | report | 393 | [Suggest Vendor Payments](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/report/microsoft.purchases.payables.suggest-vendor-payments) | base-application | ✅ |
| CU22 | codeunit | 22 | [Item Jnl.-Post Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.inventory.posting.item-jnl.-post-line) | base-application | ✅ |
| CU5802 | codeunit | 5802 | [Inventory Posting To G/L](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.inventory.costing.inventory-posting-to-g-l) | base-application | ✅ |
| CU12 | codeunit | 12 | [Gen. Jnl.-Post Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.finance.generalledger.posting.gen.-jnl.-post-line) | base-application | ✅ |
| CU231 | codeunit | 231 | [Gen. Jnl.-Post](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.finance.generalledger.posting.gen.-jnl.-post) | base-application | ✅ |
| CU13 | codeunit | 13 | [Gen. Jnl.-Post Batch](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.finance.generalledger.posting.gen.-jnl.-post-batch) | base-application | ✅ |
| CU11 | codeunit | 11 | [Gen. Jnl.-Check Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/codeunit/microsoft.finance.generalledger.journal.gen.-jnl.-check-line) | base-application | ✅ |
| SalesShptHeader | table | 110 | [Sales Shipment Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.sales-shipment-header) | base-application | ✅ |
| SalesShptLine | table | 111 | [Sales Shipment Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.sales-shipment-line) | base-application | ✅ |
| SalesInvHeader | table | 112 | [Sales Invoice Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.sales-invoice-header) | base-application | ✅ |
| SalesInvLine | table | 113 | [Sales Invoice Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.sales-invoice-line) | base-application | ✅ |
| SalesCrMemoHeader | table | 114 | [Sales Cr.Memo Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.sales-cr.memo-header) | base-application | ✅ |
| SalesCrMemoLine | table | 115 | [Sales Cr.Memo Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.sales-cr.memo-line) | base-application | ✅ |
| ReturnRcptHeader | table | 6660 | [Return Receipt Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.return-receipt-header) | base-application | ✅ |
| ReturnRcptLine | table | 6661 | [Return Receipt Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.history.return-receipt-line) | base-application | ✅ |
| PurchCrMemoHeader | table | 124 | [Purch. Cr. Memo Hdr.](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.purch.-cr.-memo-hdr.) | base-application | ✅ |
| PurchCrMemoLine | table | 125 | [Purch. Cr. Memo Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.purch.-cr.-memo-line) | base-application | ✅ |
| ReturnShptHeader | table | 6650 | [Return Shipment Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.return-shipment-header) | base-application | ✅ |
| ReturnShptLine | table | 6651 | [Return Shipment Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.return-shipment-line) | base-application | ✅ |
| PurchRcptHeader | table | 120 | [Purch. Rcpt. Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.purch.-rcpt.-header) | base-application | ✅ |
| PurchRcptLine | table | 121 | [Purch. Rcpt. Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.purch.-rcpt.-line) | base-application | ✅ |
| PurchInvHeader | table | 122 | [Purch. Inv. Header](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.purch.-inv.-header) | base-application | ✅ |
| PurchInvLine | table | 123 | [Purch. Inv. Line](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.history.purch.-inv.-line) | base-application | ✅ |
| ILE | table | 32 | [Item Ledger Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.ledger.item-ledger-entry) | base-application | ✅ |
| ValueEntry | table | 5802 | [Value Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.ledger.value-entry) | base-application | ✅ |
| ItemAppEntry | table | 339 | [Item Application Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.ledger.item-application-entry) | base-application | ✅ |
| ItemReg | table | 46 | [Item Register](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.ledger.item-register) | base-application | ✅ |
| GLItemRel | table | 5823 | [G/L - Item Ledger Relation](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.inventory.ledger.g-l---item-ledger-relation) | base-application | ✅ |
| GLEntry | table | 17 | [G/L Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.ledger.g-l-entry) | base-application | ✅ |
| VATEntry | table | 254 | [VAT Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.vat.ledger.vat-entry) | base-application | ✅ |
| CLE | table | 21 | [Cust. Ledger Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.receivables.cust.-ledger-entry) | base-application | ✅ |
| DCLE | table | 379 | [Detailed Cust. Ledg. Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.sales.receivables.detailed-cust.-ledg.-entry) | base-application | ✅ |
| VLE | table | 25 | [Vendor Ledger Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.payables.vendor-ledger-entry) | base-application | ✅ |
| DVLE | table | 380 | [Detailed Vendor Ledg. Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.purchases.payables.detailed-vendor-ledg.-entry) | base-application | ✅ |
| BankLedgerEntry | table | 271 | [Bank Account Ledger Entry](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.bank.ledger.bank-account-ledger-entry) | base-application | ✅ |
| GLReg | table | 45 | [G/L Register](https://learn.microsoft.com/en-us/dynamics365/business-central/application/base-application/table/microsoft.finance.generalledger.ledger.g-l-register) | base-application | ✅ |

## Event references

| Process | Step | Event | Result |
|---|---|---|---|
| sales-order-post | 2 | `Codeunit 81 "Sales-Post (Yes/No)": OnBeforeConfirmSalesPost` | ✅ |
| sales-order-post | 3 | `Codeunit 80 "Sales-Post": OnBeforePostSalesDoc` | ✅ |
| sales-order-post | 6 | `Codeunit 80 "Sales-Post": OnBeforeSalesShptHeaderInsert` | ✅ |
| sales-order-post | 6 | `Codeunit 80 "Sales-Post": OnBeforeSalesShptLineInsert` | ✅ |
| sales-order-post | 7 | `Codeunit 22 "Item Jnl.-Post Line": OnAfterInitItemLedgEntry` | ✅ |
| sales-order-post | 7 | `Codeunit 22 "Item Jnl.-Post Line": OnBeforeInsertItemLedgEntry` | ✅ |
| sales-order-post | 9 | `Codeunit 80 "Sales-Post": OnBeforeSalesInvHeaderInsert` | ✅ |
| sales-order-post | 9 | `Codeunit 80 "Sales-Post": OnBeforeSalesInvLineInsert` | ✅ |
| sales-order-post | 10 | `Codeunit 12 "Gen. Jnl.-Post Line": OnAfterInitGLEntry` | ✅ |
| sales-order-post | 10 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInsertVATEntry` | ✅ |
| sales-order-post | 10 | `Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| sales-order-post | 11 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustLedgEntryInsert` | ✅ |
| sales-order-post | 12 | `Codeunit 80 "Sales-Post": OnAfterPostSalesDoc` | ✅ |
| sales-order-ship | 2 | `Codeunit 81 "Sales-Post (Yes/No)": OnBeforeConfirmSalesPost` | ✅ |
| sales-order-ship | 3 | `Codeunit 80 "Sales-Post": OnBeforePostSalesDoc` | ✅ |
| sales-order-ship | 5 | `Codeunit 80 "Sales-Post": OnBeforeSalesShptHeaderInsert` | ✅ |
| sales-order-ship | 8 | `Codeunit 80 "Sales-Post": OnAfterPostSalesDoc` | ✅ |
| sales-order-invoice | 3 | `Codeunit 80 "Sales-Post": OnBeforePostSalesDoc` | ✅ |
| sales-order-invoice | 4 | `Codeunit 80 "Sales-Post": OnBeforeSalesInvHeaderInsert` | ✅ |
| sales-order-invoice | 7 | `Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| sales-order-invoice | 8 | `Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| sales-order-invoice | 9 | `Codeunit 80 "Sales-Post": OnAfterPostSalesDoc` | ✅ |
| sales-invoice-post | 3 | `Codeunit 80 "Sales-Post": OnBeforePostSalesDoc` | ✅ |
| sales-invoice-post | 8 | `Codeunit 80 "Sales-Post": OnBeforeSalesInvHeaderInsert` | ✅ |
| sales-invoice-post | 9 | `Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| sales-invoice-post | 10 | `Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| sales-invoice-post | 11 | `Codeunit 80 "Sales-Post": OnAfterPostSalesDoc` | ✅ |
| sales-credit-memo-post | 3 | `Codeunit 80 "Sales-Post": OnBeforePostSalesDoc` | ✅ |
| sales-credit-memo-post | 7 | `Codeunit 80 "Sales-Post": OnBeforeSalesCrMemoHeaderInsert` | ✅ |
| sales-credit-memo-post | 8 | `Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| sales-credit-memo-post | 9 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustLedgEntryInsert` | ✅ |
| sales-credit-memo-post | 9 | `Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| sales-credit-memo-post | 10 | `Codeunit 80 "Sales-Post": OnAfterPostSalesDoc` | ✅ |
| sales-return-order-post | 3 | `Codeunit 80 "Sales-Post": OnBeforePostSalesDoc` | ✅ |
| sales-return-order-post | 7 | `Codeunit 80 "Sales-Post": OnBeforeSalesCrMemoHeaderInsert` | ✅ |
| sales-return-order-post | 8 | `Codeunit 825 "Sales Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| sales-return-order-post | 8 | `Codeunit 825 "Sales Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| sales-return-order-post | 9 | `Codeunit 80 "Sales-Post": OnAfterPostSalesDoc` | ✅ |
| sales-cash-receipt-post | 2 | `Codeunit 13 "Gen. Jnl.-Post Batch": OnBeforeCode` | ✅ |
| sales-cash-receipt-post | 4 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforePostGenJnlLine` | ✅ |
| sales-cash-receipt-post | 4 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustLedgEntryInsert` | ✅ |
| sales-cash-receipt-post | 5 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeApplyCustLedgEntry` | ✅ |
| sales-cash-receipt-post | 7 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInitBankAccLedgEntry` | ✅ |
| sales-apply-entries | 3 | `Codeunit 226 "CustEntry-Apply Posted Entries": OnBeforePostApplyCustLedgEntry` | ✅ |
| sales-apply-entries | 4 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeCustPostApplyCustLedgEntry` | ✅ |
| sales-apply-entries | 4 | `Codeunit 226 "CustEntry-Apply Posted Entries": OnAfterPostApplyCustLedgEntry` | ✅ |
| purch-order-post | 2 | `Codeunit 91 "Purch.-Post (Yes/No)": OnBeforeConfirmPost` | ✅ |
| purch-order-post | 3 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-order-post | 5 | `Codeunit 90 "Purch.-Post": OnBeforePurchRcptHeaderInsert` | ✅ |
| purch-order-post | 6 | `Codeunit 22 "Item Jnl.-Post Line": OnBeforeInsertItemLedgEntry` | ✅ |
| purch-order-post | 8 | `Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert` | ✅ |
| purch-order-post | 9 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert` | ✅ |
| purch-order-post | 9 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| purch-order-post | 9 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| purch-order-post | 10 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-order-receive | 2 | `Codeunit 91 "Purch.-Post (Yes/No)": OnBeforeConfirmPost` | ✅ |
| purch-order-receive | 3 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-order-receive | 5 | `Codeunit 90 "Purch.-Post": OnBeforePurchRcptHeaderInsert` | ✅ |
| purch-order-receive | 5 | `Codeunit 90 "Purch.-Post": OnBeforePurchRcptLineInsert` | ✅ |
| purch-order-receive | 6 | `Codeunit 22 "Item Jnl.-Post Line": OnBeforeInsertItemLedgEntry` | ✅ |
| purch-order-receive | 8 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-order-invoice | 3 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-order-invoice | 4 | `Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert` | ✅ |
| purch-order-invoice | 4 | `Codeunit 90 "Purch.-Post": OnBeforePurchInvLineInsert` | ✅ |
| purch-order-invoice | 7 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| purch-order-invoice | 7 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| purch-order-invoice | 7 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert` | ✅ |
| purch-order-invoice | 8 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-prepayment-invoice | 2 | `Codeunit 444 "Purchase-Post Prepayments": OnBeforePostPrepayments` | ✅ |
| purch-prepayment-invoice | 4 | `Codeunit 444 "Purchase-Post Prepayments": OnBeforePurchInvHeaderInsert` | ✅ |
| purch-prepayment-invoice | 5 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert` | ✅ |
| purch-prepayment-invoice | 6 | `Codeunit 444 "Purchase-Post Prepayments": OnAfterPostPrepayments` | ✅ |
| purch-invoice-post | 3 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-invoice-post | 7 | `Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert` | ✅ |
| purch-invoice-post | 8 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| purch-invoice-post | 8 | `Codeunit 826 "Purch. Post Invoice Events": OnAfterGetPurchAccount` | ✅ |
| purch-invoice-post | 8 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| purch-invoice-post | 9 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-credit-memo-post | 3 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-credit-memo-post | 4 | `Codeunit 90 "Purch.-Post": OnBeforeReturnShptHeaderInsert` | ✅ |
| purch-credit-memo-post | 7 | `Codeunit 90 "Purch.-Post": OnBeforePurchCrMemoHeaderInsert` | ✅ |
| purch-credit-memo-post | 7 | `Codeunit 90 "Purch.-Post": OnBeforePurchCrMemoLineInsert` | ✅ |
| purch-credit-memo-post | 8 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| purch-credit-memo-post | 8 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert` | ✅ |
| purch-credit-memo-post | 8 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeApplyVendLedgEntry` | ✅ |
| purch-credit-memo-post | 9 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-return-order-post | 3 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-return-order-post | 4 | `Codeunit 90 "Purch.-Post": OnBeforeReturnShptHeaderInsert` | ✅ |
| purch-return-order-post | 7 | `Codeunit 90 "Purch.-Post": OnBeforePurchCrMemoHeaderInsert` | ✅ |
| purch-return-order-post | 8 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLedgerEntryOnBeforeGenJnlPostLine` | ✅ |
| purch-return-order-post | 9 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-item-charge | 4 | `Codeunit 90 "Purch.-Post": OnBeforePostPurchaseDoc` | ✅ |
| purch-item-charge | 4 | `Codeunit 90 "Purch.-Post": OnBeforeTestPurchLineItemCharge` | ✅ |
| purch-item-charge | 5 | `Codeunit 90 "Purch.-Post": OnBeforePurchInvHeaderInsert` | ✅ |
| purch-item-charge | 6 | `Codeunit 90 "Purch.-Post": OnBeforePostItemJnlLineItemCharges` | ✅ |
| purch-item-charge | 6 | `Codeunit 90 "Purch.-Post": OnAfterPostItemJnlLineItemCharges` | ✅ |
| purch-item-charge | 8 | `Codeunit 826 "Purch. Post Invoice Events": OnPostLinesOnBeforeGenJnlLinePost` | ✅ |
| purch-item-charge | 9 | `Codeunit 90 "Purch.-Post": OnAfterPostPurchaseDoc` | ✅ |
| purch-payment-journal-post | 2 | `Codeunit 13 "Gen. Jnl.-Post Batch": OnBeforeCode` | ✅ |
| purch-payment-journal-post | 4 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforePostGenJnlLine` | ✅ |
| purch-payment-journal-post | 4 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert` | ✅ |
| purch-payment-journal-post | 5 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeApplyVendLedgEntry` | ✅ |
| purch-payment-journal-post | 7 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInitBankAccLedgEntry` | ✅ |
| purch-apply-entries | 3 | `Codeunit 227 "VendEntry-Apply Posted Entries": OnBeforePostApplyVendLedgEntry` | ✅ |
| purch-apply-entries | 4 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendPostApplyVendLedgEntry` | ✅ |
| purch-apply-entries | 4 | `Codeunit 227 "VendEntry-Apply Posted Entries": OnAfterPostApplyVendLedgEntry` | ✅ |
| purch-journal-post | 2 | `Codeunit 13 "Gen. Jnl.-Post Batch": OnBeforeCode` | ✅ |
| purch-journal-post | 5 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforePostGenJnlLine` | ✅ |
| purch-journal-post | 5 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeVendLedgEntryInsert` | ✅ |
| purch-journal-post | 6 | `Codeunit 12 "Gen. Jnl.-Post Line": OnBeforeInsertVATEntry` | ✅ |
