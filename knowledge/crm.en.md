## How an order goes from start to finish
<!-- id: order-flow; page: main -->
"Order +" creates a new order: customer, source, urgency, comment. On the Products page you add bedding sets from the calculator and stock items – the order total is the sum of the cart. On the Status page you set a discount, create bills and switch the payment status to "Awaiting payment"; with the "Order link" the customer pays online or sends a receipt for a bank transfer, and the manager confirms it. Once all bills are paid and cover the total, the order becomes "Paid". On the Delivery page you create a Nova Poshta waybill.

## The order list and its tabs
<!-- id: order-list; page: main -->
The start page lists orders: "My orders" (where you are the manager), "All orders", recently viewed and favourites (the icons next to the tabs). An order card shows the customer, the manager, the number of items (stock items and sets for production) and the total. The card menu: "Edit order", "Duplicate order", "Add to favourites", "Assign to me", "Delete order". "Assign to me" makes you the order's manager.

## Searching orders
<!-- id: search; page: main -->
The search on the start page finds orders by number, customer name or phone, source and comment, and by a set's fabric or a stock item in the cart. The switches under the search ("Order", "Fabrics", "Warehouse") choose where to look. All words of the query must match.

## A new order and the customer's details
<!-- id: order-form; page: order -->
On the order page you enter the customer (first name, last name, patronymic, phone, nickname and profile link), the order source, urgency ("Urgent") and a comment. The phone is in the format +380XXXXXXXXX. The "Parser" fills in the customer's details from pasted message text. The source decides which price list prices the order's items.

## Duplicating an order
<!-- id: duplicate; page: main -->
"Duplicate order" in the card menu creates a new order for the same customer with the same source, comment, urgency, items and discount. The new order is not paid and has no bills; its manager is whoever duplicated it.

## Suborders
<!-- id: suborders; page: main -->
A suborder is an extra order of the same customer inside the main one, e.g. to buy one more item. The "+" button on an order card ("Add suborder") asks for confirmation and opens the new suborder's products. It has its own items, bills and payment, while delivery is shared with the main order. Deleting the main order deletes its suborders too.

## The order's products
<!-- id: cart; page: products -->
The Products page is the order's cart. "Add a bedding set" opens the bedding set calculator, "Add a stock item" the ready products (you choose size and colour). Next to an item's price you see which price list it came from. The cart total becomes the order total. "Delete set" / "Delete item" ask for confirmation; an item already in production can't be deleted. An item without a price can't be added.

## The bedding set calculator
<!-- id: calculator; page: calculator -->
The calculator: choose the fabric type, the set size and a variant – the price is calculated at once; then you can choose options (e.g. gift packaging) and add new components. "Calculate and save" saves the set to Products. A set with a zero price can't be saved; if a size has no set with a price, choose another size or fabric type. A fabric with nothing left in stock can't be added.

## Splitting a set and its components
<!-- id: split; page: calculator -->
"Split the set" breaks a set into separate components: each component is then priced on its own, and the price usually goes up – existing bills may need updating on the Status page. A component of a template set can be deleted only after splitting. Components and options without a price in the price list can't be chosen. A set already in production can't be changed.

## Prices, sources and price lists
<!-- id: prices; page: calculator -->
The price of a set or item depends on the order source: each source has its own price list, set in the ERP (the Sources, Price lists and Prices pages). If the source's price list has no price, the standard price list is used. A price changed in the ERP applies in the CRM calculator at once. Items already in the cart keep the price they were added with.

## Discount
<!-- id: discount; page: status -->
A discount is set on the Status page (and on Products) – in UAH or in percent. The amount to pay = the order total minus the discount. The discount must be less than the order total; while the order has no items, a discount can't be added. After changing the discount, check the bill amounts.

## Payment status
<!-- id: payment-status; page: status -->
The payment status is chosen on the Status page: "Processing", "Awaiting payment", "Not paid". "Awaiting payment" can be chosen when the customer has a first name, last name and phone and the order has items. While the status is "Awaiting payment" or "Paid", the customer's details, items and bills can't be edited – switch back to "Processing" to change them. "Paid" isn't chosen by hand: the order becomes paid by itself when all its bills are paid and cover the amount to pay.

## Bills
<!-- id: bills; page: status -->
A "New bill" can be added on the Status page while the payment status is "Processing" and the order has items. An order has at most two bills. The first is "Full amount" or "Prepayment"; the second is the "Remaining payment" for the rest. A bill's payment type: "Online", "Bank transfer" (by bank details) or "Cash on delivery" (then the first bill is for the full amount). With "Full amount" no second bill is needed. A paid bill can't be edited or deleted.

## When bill amounts no longer match the order
<!-- id: bills-mismatch; page: status -->
A bill keeps the amount it had when it was set up. If the items or the discount change later, the Status page shows a warning above the bills and, where the new amount is clear, an "Update bill #N" button. The bill for the rest takes the change, a prepayment stays as agreed, paid bills aren't changed. A bill can be updated while the payment status is "Processing".

## The customer's link, payment and receipt
<!-- id: customer-link; page: status -->
"Order link" on the Status page copies the customer's page of the order. There the customer sees the items, the total and the bills; an "Online" bill is paid by card, for a "Bank transfer" bill the customer sees the bank details and sends a receipt for the transfer (to see the delivery details, they enter the last 4 digits of their phone). "Copy all" copies a short summary of the order for a messenger.

## Confirming a customer's receipt
<!-- id: receipt-approval; page: status -->
A receipt the customer sent appears on their bill on the Status page with "Confirm payment" and "Decline". Confirming makes the bill paid, and the order "Paid" once all its bills are paid. A declined bill becomes "Not paid", and the customer can send a receipt again. The accountant sees the same bills in the ERP ("CRM payments") and can confirm them too.

## What the ERP sees of payments
<!-- id: erp-payments; page: status -->
CRM bills show up in the ERP at once. The accountant confirms or declines receipts on the "CRM payments" page and links a payment from the bank statement to a bill on the "Order payments" page – the bill becomes paid, and in the CRM the order becomes "Paid" once all its bills are paid.

## Production
<!-- id: production; page: products -->
Bedding sets are sewn in the ERP's production: the cutter, the seamstress and the packer go through the stages. On the Products page a set shows its "Production ID" and stage: "Awaiting cutting", "Cutting", "Awaiting sewing", "Sewing", "Awaiting packaging", "Packaging", "Ready to ship". While a set is being made, the order is "In production"; when all its items are ready, the order becomes "Ready to ship". A set in production can't be changed or deleted.

## Why an order can't be edited
<!-- id: locked; page: status -->
The customer's details, items and bills are locked while the payment status is "Awaiting payment" – switch back to "Processing" on the Status page. A paid order can't be edited at all: "The order is paid and can no longer be edited"; the same goes for an order in production, ready to ship or delivered. A set in production can't be changed, nor can a delivered order's delivery. The order comment can always be changed.

## Why an order can't be deleted
<!-- id: delete-order; page: main -->
"Delete order" asks for confirmation. An order can't be deleted if it (or one of its suborders) already has a paid bill or is in production: "The order can't be deleted: it already has a payment or is in production". An unpaid order without production is deleted together with its suborders, bills and delivery.

## Nova Poshta delivery and the waybill
<!-- id: delivery; page: delivery -->
On the Delivery page you enter the recipient, city, branch, weight, who pays for delivery, the declared value and cash on delivery. Enter the branch number first, then the weight – it can't exceed the branch's maximum weight. The declared value must be above 0, so the order needs items. "Create waybill" creates the waybill; fields changed afterwards get onto it with "Update waybill". The fields save by themselves.

## Printing the waybill
<!-- id: print-waybill; page: status -->
"Print waybill" is on the Status page, once the waybill has been created on the Delivery page. Without a waybill the button says to create it first. A delivered order's delivery can't be changed, but its waybill number can be copied.

## Stock: fabrics and products
<!-- id: stock; page: storage -->
"Fabrics" shows the fabrics with photos, type and metres left, "Stock items" the ready products (pillows, blankets, mattress protectors) with sizes, colours and quantities. The eye button shows only what is in stock. A link to a fabric's or item's card can be copied and sent to a customer. Stock is kept in the ERP.

## How the CRM is linked to the ERP
<!-- id: erp-link; page: main -->
"Go to ERP" in the menu opens the ERP – it has its own login. From the ERP the CRM gets prices, price lists and order sources, production stages and payment confirmations; CRM bills and orders show up in the ERP at once.
