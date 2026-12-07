import type { PlannedProcess, Process } from '../../model';
import { salesPost } from './sales/orderShipInvoice';
import { salesOrderShip } from './sales/orderShip';
import { salesOrderInvoice } from './sales/orderInvoice';
import { salesPrepayment } from './sales/prepayment';
import { salesInvoice } from './sales/invoice';
import { salesCreditMemo } from './sales/creditMemo';
import { salesReturnOrder } from './sales/returnOrder';
import { salesCashReceipt } from './sales/cashReceipt';
import { salesApplyEntries } from './sales/applyEntries';
import { purchPost } from './purchase/orderReceiveInvoice';
import { purchOrderReceive } from './purchase/orderReceive';
import { purchOrderInvoice } from './purchase/orderInvoice';
import { purchPrepayment } from './purchase/prepayment';
import { purchInvoice } from './purchase/invoice';
import { purchCreditMemo } from './purchase/creditMemo';
import { purchReturnOrder } from './purchase/returnOrder';
import { purchItemCharge } from './purchase/itemCharge';
import { purchPaymentJournal } from './purchase/paymentJournal';
import { purchApplyEntries } from './purchase/applyEntries';
import { purchJnlPost } from './finance/purchJournal';
import { validateProcesses } from '../validate';

export const PROCESSES: Process[] = [
  // Sales
  salesPost,
  salesOrderShip,
  salesOrderInvoice,
  salesPrepayment,
  salesInvoice,
  salesCreditMemo,
  salesReturnOrder,
  salesCashReceipt,
  salesApplyEntries,
  // Purchase
  purchPost,
  purchOrderReceive,
  purchOrderInvoice,
  purchPrepayment,
  purchInvoice,
  purchCreditMemo,
  purchReturnOrder,
  purchItemCharge,
  purchPaymentJournal,
  purchApplyEntries,
  // Finance
  purchJnlPost,
];

/** Shown greyed-out in the sidebar as a roadmap. Move into PROCESSES once modelled. */
export const PLANNED: PlannedProcess[] = [
  { name: 'Post General Journal', area: 'Finance', group: 'Journals' },
  { name: 'Reverse a Transaction', area: 'Finance', group: 'Corrections' },
  { name: 'Post Item Journal', area: 'Inventory', group: 'Journals' },
  { name: 'Adjust Cost – Item Entries', area: 'Inventory', group: 'Costing' },
  { name: 'Post Transfer Order', area: 'Inventory', group: 'Transfers' },
];

if (import.meta.env?.DEV) {
  const problems = validateProcesses(PROCESSES);
  if (problems.length) console.error('Process data problems:\n' + problems.join('\n'));
}
