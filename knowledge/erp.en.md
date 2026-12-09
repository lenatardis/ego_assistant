## Roles in the ERP and what each sees
<!-- id: roles -->
The administrator sees everything. The accountant sees Pricing ("Prices", "Price lists", "Sources") and Accounting ("Order payments", "Vendor settlements", "CRM payments"). The storekeeper sees Warehouse ("Stock", "Arrivals", "Vendors"). The cutter, the seamstress and the packer see Production ("Orders", templates) and stock. Only the cutter, the seamstress and the packer can open production orders and finish stages.

## How a production order goes
<!-- id: production-flow; page: /orders; roles: admin, cutter, sewer, packer -->
A production order is a bedding set or a stock item for a CRM order. Stages: "Awaiting cutting" → "Cutting" → "Awaiting sewing" → "Sewing" → "Awaiting packaging" → "Packaging" → "Ready to ship". The cutter cuts and hands it to the seamstress, the seamstress sews and hands it to the packer, the packer packs, and the order becomes ready to ship. A stock item is only packed. Every step shows in the "Order history".

## The tabs of the production Orders page
<!-- id: production-tabs; page: /orders; roles: cutter, sewer, packer -->
"My active orders" – the ones assigned to you, at your stage. "All available orders" – the whole queue of your stage. You can open only your own order: "You can only open your own orders". The packer's switch "Bedding sets" / "Stock items" shows the two kinds of orders.

## How to finish cutting
<!-- id: cutting; page: /order; roles: cutter -->
Open your order in "Cutting". Click "Choose fabric", find the fabric by its code, choose a roll and enter the length to cut it to – "Cut". Then "Record the work done" and "Finish work" – the order goes to the seamstress ("Awaiting sewing"). Until the fabric is cut, the ERP says: "Cut the fabric first: click "Choose fabric" and enter the cut length."

## How to finish sewing
<!-- id: sewing; page: /order; roles: sewer -->
Open your order in "Sewing", tick the sewn components of the set, click "Record the work done", then "Finish work" – the order goes to the packer ("Awaiting packaging").

## How to finish packaging
<!-- id: packing; page: /order; roles: packer -->
Open your order in "Packaging". For a stock item, first choose where it lies with "Choose item". Mark the item as packed, click "Record the work done", then "Finish work" – the order becomes "Ready to ship". Without these steps the ERP says "The work can't be finished yet".

## What production changes in the CRM
<!-- id: production-crm; page: /orders; roles: admin, cutter, sewer, packer -->
Every production order belongs to a CRM order. The manager sees each set's stage in the CRM ("Cutting", "Sewing", "Packaging"…), and the order is "In production". When all its items are ready, the CRM order becomes "Ready to ship". A CRM order in production can't be deleted, and a set in production can't be changed.

## Stock: fabrics and finished goods
<!-- id: stock; page: /storage; roles: admin, storekeeper, cutter, sewer, packer -->
"Fabrics" shows, for each fabric, the new rolls, their metres and what is left on opened rolls; the icon in the "Location" column shows the warehouse, rack and cell of each roll. "Finished goods" lists products (pillows, blankets, mattress protectors) by colour and size, with quantity and location. New rolls and products appear after an arrival; rolls are used up when the cutter cuts.

## Fabric and product arrivals
<!-- id: arrivals; page: /arrivalList; roles: admin, storekeeper -->
On the "Arrivals" page "+Fabrics" or "+Finished goods" creates an invoice: vendor, date, document number, exchange rate, rows of fabrics (number of rolls, length, price, warehouse, rack, cell) or products (colour, size, quantity, price). "Sum check" compares the rows with the invoice total. After saving, the rolls and products appear in stock. A saved invoice can be viewed or edited; the ERP won't save an edit with no changes.

## A new fabric or a new product
<!-- id: new-item; page: /storage; roles: admin, storekeeper -->
If a fabric or product isn't in the catalogue yet, it is created first ("New fabric" / "New product") – with type, photo and description – and then added to an arrival invoice.

## Vendors
<!-- id: vendors; page: /vendorManagement; roles: admin, storekeeper, accountant -->
"Vendors" lists the fabric and product vendors with their contacts; "Add +" creates a new one, who can then be chosen in an invoice and in a payment. How much is owed to each vendor (in UAH and USD) is shown by "Balance": the sum of that vendor's payments on the "Vendor settlements" page that are still "Not paid" or "Awaiting payment".

## Payments to vendors
<!-- id: vendor-payments; page: /payment-for-vendors; roles: admin, accountant -->
"Vendor settlements" lists payments to vendors: to whom, how much, from which cash desk and at what rate, with the status "Paid", "Not paid" or "Awaiting payment". "Add +" adds a payment. Unpaid payments are the debt on the "Balance" page; once a payment is paid, the debt goes down. The "Filter" on "Balance" shows only vendors with or without debt.

## CRM payments: approving receipts
<!-- id: crm-payments; page: /payment-for-crm; roles: admin, accountant -->
"CRM payments" lists the bills of CRM orders. When a customer has sent a receipt for a bank transfer, the bill's receipt status is "Under review". The accountant opens the receipt and clicks "Approve payment" – the bill becomes paid, and once all the order's bills are paid, the order becomes "Paid" in the CRM too. "Decline" – the bill becomes unpaid, the manager sees that in the CRM, and the customer can send a receipt again. After approving or declining, a bill isn't processed again.

## Order payments: the bank statement and linking
<!-- id: bank-linking; page: /payment-for-orders; roles: admin, accountant -->
"Order payments" lists payments from the Privatbank statement. "Filter" → "Unlinked only" shows what is left to sort out. Expand a payment and click "Link an order manually": the ERP suggests similar CRM bills by payer name, amount and date (with a match percentage). A linked bill becomes paid; once all the order's bills are paid and cover the total, the order becomes paid in the CRM too.

## Prices and cost prices
<!-- id: prices; page: /newPrices; roles: admin, accountant -->
"Prices" shows the selling prices of bedding sets, components, options and products in each price list, and their cost price (materials, labour, packaging). A price is changed in the table and saved per row or all together; "Show margin / markup" shows how much each item earns. Prices are shared with the CRM: a new set price applies at once in the CRM calculator for the sources of that price list; items already added to an order keep their price.

## Price lists and order sources
<!-- id: pricelists; page: /pricelist; roles: admin, accountant -->
A price list is a separate set of prices for order sources (website, Instagram, marketplaces…). One list is the default ("Standard list"): if a source's price list has no price or the list is inactive, the CRM uses the default one. On the "Sources" page each source gets its price list; sources are shared with the CRM – a new, renamed or deleted source shows there at once. When deleting a source, the ERP warns how many CRM orders have it; those orders keep their source.

## Bedding templates
<!-- id: templates; page: /optionParts; roles: admin, cutter, sewer, packer -->
"Bedding templates" is the catalogue bedding sets are made of: sets, components, component types, set sizes, set and component options. The tabs at the top are the parts of the catalogue; on each you can add, change or delete a record. Template prices are set on the "Prices" page.

## How the ERP is linked to the CRM
<!-- id: crm-link -->
The ERP and the CRM handle orders together: "Go to CRM" in the menu opens the CRM (it has its own login). CRM bills and orders show up in the ERP at once; payment approvals, production stages, prices, price lists and sources from the ERP show up in the CRM at once.
