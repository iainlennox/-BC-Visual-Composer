# Credit Hold (sample extension)

A small, made-up Business Central extension for trying **Load your own extension** in
[BC Visual Composer](https://bcvisualcomposer.lennoxfamily.net). It is not for production use.

It subscribes to `Sales-Post` `OnBeforePostSalesDoc` and stops a sales order or invoice from posting when the customer
would go over their credit limit (plus a tolerance), unless Finance has released the hold. Each block is logged in a
**Credit Hold Entry** table, and the customer card warns about unreleased holds.

To try it, open the app, choose **Your extensions → Load folder…** and pick this `credit-hold` folder, or zip it and use
**Zip / files…**. From the command line: `npm run ext-check -- examples/credit-hold --verbose`.
