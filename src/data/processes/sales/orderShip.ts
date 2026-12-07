import type { Process } from '../../../model';
import { DOC_LANES, GL } from './common';

// Scenario: order posted Ship only. Items leave stock, but nothing financial happens yet
// (unless Expected Cost Posting to G/L is enabled).

export const salesOrderShip: Process = {
  id: 'sales-order-ship',
  name: 'Post Sales Order (Ship only)',
  area: 'Sales',
  group: 'Orders',
  summary:
    'Shipping without invoicing: stock goes down and a posted shipment is created. There is no customer entry, no VAT and no revenue, only expected cost on the value entries.',
  scenario: 'Order 101006 for customer 10000: 2 × Desk @ 1,000 and 4 × Guest Chair @ 200. Post → Ship. Expected Cost Posting to G/L off (shown as a conditional step).',
  lanes: DOC_LANES,
  layout: [
    { obj: 'SalesSetup', lane: 0, row: 0 },
    { obj: 'GLSetup', lane: 0, row: 1 },
    { obj: 'Customer', lane: 0, row: 2 },
    { obj: 'NoSeriesLine', lane: 0, row: 3.3 },
    { obj: 'Item', lane: 0, row: 5 },
    { obj: 'InvSetup', lane: 0, row: 6 },
    { obj: 'InvPostingSetup', lane: 0, row: 7 },
    { obj: 'GenPostingSetup', lane: 0, row: 8 },

    { obj: 'SalesHeader', lane: 1, row: 0.5 },
    { obj: 'SalesLine', lane: 1, row: 1.5 },
    { obj: 'SalesHeaderArchive', lane: 1, row: 4.6 },

    { obj: 'CU81', lane: 2, row: 0 },
    { obj: 'CU80', lane: 2, row: 1.4 },
    { obj: 'CU414', lane: 2, row: 3.6 },
    { obj: 'CU22', lane: 2, row: 5.7 },
    { obj: 'CU5802', lane: 2, row: 7.3 },
    { obj: 'CU12', lane: 2, row: 8.6 },

    { obj: 'SalesShptHeader', lane: 3, row: 0.5 },
    { obj: 'SalesShptLine', lane: 3, row: 1.5 },
    { obj: 'ILE', lane: 3, row: 4.3 },
    { obj: 'ValueEntry', lane: 3, row: 5.3 },
    { obj: 'ItemAppEntry', lane: 3, row: 6.3 },
    { obj: 'ItemReg', lane: 3, row: 7.3 },

    { obj: 'GLItemRel', lane: 4, row: 6.3 },
    { obj: 'GLEntry', lane: 4, row: 7.6 },
    { obj: 'GLReg', lane: 4, row: 8.6 },
    { obj: 'NoSeriesCU', lane: 2, row: 2.6 },
    { obj: 'CU5063', lane: 2, row: 4.6 },
  ],
  steps: [
    {
      title: 'Sales order is ready',
      narrative: 'The same order structure as Ship & Invoice. Qty. to Ship is filled in on each line, and the user chooses to ship only. Invoicing will be done later (see "Invoice a Shipped Order").',
      touches: [
        { obj: 'SalesHeader', op: 'R' },
        { obj: 'SalesLine', op: 'R' },
      ],
      records: [
        {
          obj: 'SalesLine',
          op: 'R',
          rows: [
            { 'Line No.': 10000, 'No.': '1000', Description: 'Desk', Quantity: 2, 'Qty. to Ship': 2, 'Quantity Shipped': 0, 'Unit Price': 1000 },
            { 'Line No.': 20000, 'No.': '1100', Description: 'Guest Chair', Quantity: 4, 'Qty. to Ship': 4, 'Quantity Shipped': 0, 'Unit Price': 200 },
          ],
        },
      ],
    },
    {
      title: 'User presses Post → Ship',
      narrative: 'Sales-Post (Yes/No) sets Ship = true and Invoice = false, then runs Sales-Post.',
      touches: [
        { obj: 'CU81', op: 'C' },
        { obj: 'SalesHeader', op: 'M', detail: 'Ship := true, Invoice := false' },
      ],
      flows: [
        { from: 'SalesHeader', to: 'CU81', label: 'Post' },
        { from: 'CU81', to: 'CU80', label: 'Ship' },
      ],
      events: ['Codeunit 81 "Sales-Post (Yes/No)": OnBeforeConfirmSalesPost'],
    },
    {
      title: 'Check the document',
      narrative: 'Same checks as for a full posting (posting date, blocked customer, dimensions, something to ship). Checks that only matter for invoicing are skipped. The order is released if it is still Open.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesSetup', op: 'R' },
        { obj: 'GLSetup', op: 'R', detail: 'Allow Posting From/To' },
        { obj: 'Customer', op: 'R', detail: 'Blocked = Ship blocks shipping' },
        { obj: 'SalesLine', op: 'R' },
        { obj: 'CU414', op: 'C', detail: 'only if Status = Open' },
      ],
      flows: [{ from: 'CU80', to: 'CU414', label: 'release if open' }],
      events: ['Codeunit 80 "Sales-Post": OnBeforePostSalesDoc'],
    },
    {
      title: 'Assign shipment number & archive',
      condition: 'Archiving only if Archive Orders is enabled',
      narrative: 'Only a Shipping No. is needed, because no invoice is created.',
      touches: [
        { obj: 'NoSeriesCU', op: 'C', detail: 'GetNextNo' },
        { obj: 'NoSeriesLine', op: 'M' },
        { obj: 'SalesHeader', op: 'M', detail: 'Shipping No.' },
        { obj: 'CU5063', op: 'C' },
        { obj: 'SalesHeaderArchive', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU5063', label: 'archive' }, { from: 'CU5063', to: 'SalesHeaderArchive' },
        { from: 'CU80', to: 'NoSeriesCU', label: 'next no.' },
        { from: 'NoSeriesCU', to: 'NoSeriesLine' },
      ],
    },
    {
      title: 'Create the posted shipment',
      narrative: 'A Sales Shipment Header and lines are inserted. The Qty. Shipped Not Invoiced on each shipment line is what a later invoice will pick up.',
      touches: [
        { obj: 'SalesShptHeader', op: 'I' },
        { obj: 'SalesShptLine', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'SalesShptHeader' },
        { from: 'CU80', to: 'SalesShptLine' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnBeforeSalesShptHeaderInsert'],
      records: [
        {
          obj: 'SalesShptLine',
          op: 'I',
          rows: [
            { 'Document No.': '102046', 'Line No.': 10000, 'No.': '1000', Quantity: 2, 'Qty. Shipped Not Invoiced': 2 },
            { 'Document No.': '102046', 'Line No.': 20000, 'No.': '1100', Quantity: 4, 'Qty. Shipped Not Invoiced': 4 },
          ],
        },
      ],
    },
    {
      title: 'Post item movements at expected cost',
      narrative:
        'Item Jnl.-Post Line creates the negative Item Ledger Entries as before, but with Invoiced Quantity = 0. The Value Entries carry Cost Amount (Expected) and Sales Amount (Expected), not Actual. That is how BC tracks "shipped, not yet invoiced" value.',
      touches: [
        { obj: 'CU22', op: 'C' },
        { obj: 'Item', op: 'R' },
        { obj: 'ILE', op: 'I' },
        { obj: 'ValueEntry', op: 'I' },
        { obj: 'ItemAppEntry', op: 'I' },
        { obj: 'ItemReg', op: 'I' },
      ],
      flows: [
        { from: 'CU80', to: 'CU22', label: 'Item Jnl. Line' },
        { from: 'CU22', to: 'ILE' },
        { from: 'CU22', to: 'ValueEntry' },
        { from: 'CU22', to: 'ItemAppEntry' },
        { from: 'CU22', to: 'ItemReg' },
      ],
      records: [
        {
          obj: 'ILE',
          op: 'I',
          rows: [
            { 'Entry No.': 3311, 'Item No.': '1000', 'Entry Type': 'Sale', 'Document No.': '102046', Quantity: -2, 'Invoiced Quantity': 0, 'Completely Invoiced': 'No' },
            { 'Entry No.': 3312, 'Item No.': '1100', 'Entry Type': 'Sale', 'Document No.': '102046', Quantity: -4, 'Invoiced Quantity': 0, 'Completely Invoiced': 'No' },
          ],
        },
        {
          obj: 'ValueEntry',
          op: 'I',
          rows: [
            { 'Entry No.': 7811, 'Item Ledger Entry No.': 3311, 'Expected Cost': 'Yes', 'Cost Amount (Expected)': -1200, 'Sales Amount (Expected)': 2000, 'Cost Amount (Actual)': 0 },
            { 'Entry No.': 7812, 'Item Ledger Entry No.': 3312, 'Expected Cost': 'Yes', 'Cost Amount (Expected)': -480, 'Sales Amount (Expected)': 800, 'Cost Amount (Actual)': 0 },
          ],
        },
      ],
    },
    {
      title: 'Post expected cost to interim accounts',
      condition: 'Only if Expected Cost Posting to G/L is enabled in Inventory Setup (and Automatic Cost Posting). Off by default, in which case nothing reaches the G/L.',
      narrative:
        'With expected cost posting, the shipment is posted to interim accounts: COGS (Interim) is debited and Inventory (Interim) is credited. These are reversed when the invoice is posted.',
      touches: [
        { obj: 'InvSetup', op: 'R', detail: 'Expected Cost Posting to G/L' },
        { obj: 'CU5802', op: 'C' },
        { obj: 'InvPostingSetup', op: 'R', detail: 'Inventory Account (Interim)' },
        { obj: 'GenPostingSetup', op: 'R', detail: 'COGS Account (Interim)' },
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
            { 'Entry No.': 9140, ...GL.cogsInterim, 'Document No.': '102046', Amount: 1680 },
            { 'Entry No.': 9141, ...GL.inventoryInterim, 'Document No.': '102046', Amount: -1680 },
          ],
        },
      ],
    },
    {
      title: 'Update the order (it stays open)',
      narrative:
        'Quantity Shipped and Qty. Shipped Not Invoiced are updated on each line and Qty. to Ship is reset. Because the order is not invoiced yet, the Sales Header and lines are kept, ready for the invoice posting.',
      touches: [
        { obj: 'CU80', op: 'C' },
        { obj: 'SalesLine', op: 'M', detail: 'Quantity Shipped, Qty. Shipped Not Invoiced' },
      ],
      events: ['Codeunit 80 "Sales-Post": OnAfterPostSalesDoc'],
      records: [
        {
          obj: 'SalesLine',
          op: 'M',
          rows: [
            { 'Line No.': 10000, 'No.': '1000', Quantity: 2, 'Qty. to Ship': 0, 'Quantity Shipped': 2, 'Qty. Shipped Not Invoiced': 2, 'Qty. to Invoice': 2 },
            { 'Line No.': 20000, 'No.': '1100', Quantity: 4, 'Qty. to Ship': 0, 'Quantity Shipped': 4, 'Qty. Shipped Not Invoiced': 4, 'Qty. to Invoice': 4 },
          ],
        },
      ],
    },
  ],
};

