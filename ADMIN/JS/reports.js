            import { db } from "../../Firebase/firebase-config.js";

            import {
                collection,
                onSnapshot
            } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";


            // ============================================================
            // ELEMENTS
            // ============================================================

            const period = document.getElementById("period");
            const fromDate = document.getElementById("fromDate");
            const toDate = document.getElementById("toDate");
            const reset = document.getElementById("reset");
            const exportReport = document.getElementById("exportReport");

            const salesElement = document.getElementById("sales");
            const transactionsElement = document.getElementById("transactions");
            const itemsElement = document.getElementById("items");
            const averageElement = document.getElementById("average");

            const totalCostElement =
                document.getElementById("totalCost");

            const grossProfitElement =
                document.getElementById("grossProfit");

            const profitMarginElement =
                document.getElementById("profitMargin");

            const paymentsElement =
                document.getElementById("payments");

            // Cash-flow / payment summary elements
            const cashFlowSummaryElement =
                document.getElementById("cashFlowSummary");

            const totalCashInElement =
                document.getElementById("totalCashIn");

            const totalCashOutElement =
                document.getElementById("totalCashOut");

            const expectedCashElement =
                document.getElementById("expectedCash");

            const reportTotalSalesElement =
                document.getElementById("reportTotalSales");

            const cashFlowStatusElement =
                document.getElementById("cashFlowStatus");

            const productsElement =
                document.getElementById("products");

            // Optional category-sales tiles
            const productSalesElement =
                document.getElementById("productSales");

            const packageSalesElement =
                document.getElementById("packageSales");

            const insuranceSalesElement =
                document.getElementById("insuranceSales");

            // Pagination
            const REPORT_PAGE_SIZE = 10;
            let transactionPage = 1;
            let productPage = 1;

            const errorMessage =
                document.getElementById("errorMessage");

            const profileName =
                document.getElementById("profileName");

            const profileAvatar =
                document.getElementById("profileAvatar");


            // ============================================================
            // CONSTANTS
            // ============================================================

            const PAYMENT_METHODS = [
                "Cash",
                "GCash",
                "BDO",
                "BIBO",
                "BPI"
            ];

            let allSales = [];

            let allCashFlows = [];

            let chart = null;

            let unsubscribeSales = null;

            let unsubscribeCashFlows = null;


            // ============================================================
            // MONEY
            // ============================================================

            function money(value) {

                const number = Number(value);

                return new Intl.NumberFormat(
                    "en-PH",
                    {
                        style: "currency",
                        currency: "PHP"
                    }
                ).format(
                    Number.isFinite(number)
                        ? number
                        : 0
                );
            }


            // ============================================================
            // NUMBER
            // ============================================================

            function number(value) {

                const n = Number(value);

                return Number.isFinite(n)
                    ? n
                    : 0;
            }


            // ============================================================
            // PAYMENT NORMALIZATION
            // ============================================================

            function normalizePayment(value) {

                const v = String(value || "")
                    .trim()
                    .toLowerCase()
                    .replace(/[_-]/g, " ");

                if (!v) {
                    return "";
                }

                if (
                    v === "cash" ||
                    v === "cash on hand" ||
                    v === "physical cash"
                ) {
                    return "Cash";
                }

                if (
                    v === "gcash" ||
                    v === "g cash" ||
                    v.includes("gcash")
                ) {
                    return "GCash";
                }

                if (
                    v === "bdo" ||
                    v.includes("bdo")
                ) {
                    return "BDO";
                }

                if (
                    v === "bibo" ||
                    v.includes("bibo")
                ) {
                    return "BIBO";
                }

                if (
                    v === "bpi" ||
                    v.includes("bpi")
                ) {
                    return "BPI";
                }

                return "";
            }


            // ============================================================
            // FIRESTORE DATE
            // ============================================================

            function getTimestamp(data) {

                const values = [

                    data.createdAt,
                    data.created_at,
                    data.date,
                    data.saleDate,
                    data.transactionDate,
                    data.timestamp,
                    data.flowDate,
                    data.cashFlowDate,
                    data.createdAt,
                    data.updatedAt

                ];

                for (const value of values) {

                    if (!value) {
                        continue;
                    }


                    // Firestore Timestamp

                    if (
                        typeof value.toDate === "function"
                    ) {

                        const date =
                            value.toDate();

                        if (
                            date instanceof Date &&
                            !Number.isNaN(
                                date.getTime()
                            )
                        ) {

                            return date;

                        }

                    }


                    // JavaScript Date

                    if (value instanceof Date) {

                        if (
                            !Number.isNaN(
                                value.getTime()
                            )
                        ) {

                            return value;

                        }

                    }


                    // Firestore timestamp-like object

                    if (
                        typeof value === "object" &&
                        value.seconds !== undefined
                    ) {

                        const date =
                            new Date(
                                Number(value.seconds) * 1000
                            );

                        if (
                            !Number.isNaN(
                                date.getTime()
                            )
                        ) {

                            return date;

                        }

                    }


                    // Number timestamp

                    if (
                        typeof value === "number"
                    ) {

                        const date =
                            new Date(value);

                        if (
                            !Number.isNaN(
                                date.getTime()
                            )
                        ) {

                            return date;

                        }

                    }


                    // String date

                    if (
                        typeof value === "string"
                    ) {

                        const date =
                            new Date(value);

                        if (
                            !Number.isNaN(
                                date.getTime()
                            )
                        ) {

                            return date;

                        }

                    }

                }

                return null;
            }


            // ============================================================
            // FINANCIAL SALE DATE
            // ============================================================
            // A sale is financially dated when payment was recorded.
            // This is important for reservations: they may be created
            // on one date but paid on another date.
            function getSaleDate(data) {

                const paymentDate =
                    getReportDate(data.paymentRecordedAt) ||
                    getReportDate(data.paymentReceivedAt) ||
                    getReportDate(data.paymentCompletedAt) ||
                    getReportDate(data.paidAt) ||
                    getReportDate(data.paymentDate);

                if (paymentDate) {
                    return paymentDate;
                }

                const completionDate =
                    getReportDate(data.completedAt) ||
                    getReportDate(data.orderCompletedAt) ||
                    getReportDate(data.doneAt);

                if (completionDate) {
                    return completionDate;
                }

                return (
                    getReportDate(data.createdAt) ||
                    getReportDate(data.created_at) ||
                    getReportDate(data.date) ||
                    getReportDate(data.saleDate) ||
                    getReportDate(data.transactionDate) ||
                    getReportDate(data.timestamp) ||
                    getReportDate(data.orderDate) ||
                    getReportDate(data.createdOn) ||
                    getReportDate(data.updatedAt)
                );
            }

            function getReportDate(value) {

                if (!value) {
                    return null;
                }

                if (typeof value.toDate === "function") {
                    const date = value.toDate();
                    return date instanceof Date &&
                        !Number.isNaN(date.getTime())
                        ? date
                        : null;
                }

                if (typeof value.toMillis === "function") {
                    const date = new Date(value.toMillis());
                    return Number.isNaN(date.getTime())
                        ? null
                        : date;
                }

                if (value instanceof Date) {
                    return Number.isNaN(value.getTime())
                        ? null
                        : value;
                }

                if (
                    typeof value === "object" &&
                    value.seconds !== undefined
                ) {
                    const millis =
                        Number(value.seconds) * 1000 +
                        (Number(value.nanoseconds) || 0) / 1000000;

                    const date = new Date(millis);

                    return Number.isNaN(date.getTime())
                        ? null
                        : date;
                }

                if (typeof value === "number") {
                    const millis =
                        value < 100000000000
                            ? value * 1000
                            : value;

                    const date = new Date(millis);

                    return Number.isNaN(date.getTime())
                        ? null
                        : date;
                }

                if (typeof value === "string") {
                    const trimmed = value.trim();

                    if (!trimmed) {
                        return null;
                    }

                    const numeric = Number(trimmed);

                    if (Number.isFinite(numeric)) {
                        const millis =
                            numeric < 100000000000
                                ? numeric * 1000
                                : numeric;

                        const date = new Date(millis);

                        return Number.isNaN(date.getTime())
                            ? null
                            : date;
                    }

                    const date = new Date(trimmed);

                    return Number.isNaN(date.getTime())
                        ? null
                        : date;
                }

                return null;
            }

            // ============================================================
            // TOTAL
            // ============================================================

            function getTotal(data) {

                const values = [
                    data.total,
                    data.grandTotal,
                    data.totalAmount,
                    data.saleTotal,
                    data.netTotal,
                    data.amountDue,
                    data.totalPaid,
                    data.amountPaid,
                    data.amount
                ];

                for (const value of values) {
                    const n = Number(
                        typeof value === "string"
                            ? value.replace(/[^0-9.-]/g, "")
                            : value
                    );

                    if (Number.isFinite(n) && n > 0) {
                        return n;
                    }
                }

                return 0;
            }


            // ============================================================
            // ITEMS
            // ============================================================

            function getItems(data) {

                const possible = [

                    data.items,
                    data.cartItems,
                    data.lineItems,
                    data.products,
                    data.saleItems,
                    data.packageItems,
                    data.insuranceItems

                ];

                for (const value of possible) {

                    if (
                        Array.isArray(value)
                    ) {

                        return value;

                    }

                }

                return [];
            }


            // ============================================================
            // QUANTITY
            // ============================================================

            function getQuantity(item) {

                const values = [

                    item.quantity,
                    item.qty,
                    item.count,
                    item.units,
                    item.stockQuantity

                ];

                for (const value of values) {

                    const n =
                        Number(value);

                    if (
                        Number.isFinite(n)
                    ) {

                        return n;

                    }

                }

                return 1;
            }


            // ============================================================
            // ITEM NAME
            // ============================================================

            function getProductName(item) {

                return (

                    item.productName ||

                    item.name ||

                    item.product ||

                    item.title ||

                    item.packageName ||

                    item.insuranceName ||

                    item.serviceName ||

                    item.description ||

                    "Unknown Product"

                );

            }


            // ============================================================
            // CATEGORY
            // ============================================================

            function getCategory(item) {

                return (

                    item.category ||

                    item.categoryName ||

                    item.type ||

                    item.productType ||

                    (
                        item.packageName
                            ? "Package"
                            : ""
                    ) ||

                    (
                        item.insuranceName
                            ? "Insurance"
                            : ""
                    ) ||

                    "Uncategorized"

                );

            }


            // ============================================================
            // ITEM PRICE
            // ============================================================

            function getItemPrice(item) {

                const values = [

                    item.price,
                    item.sellingPrice,
                    item.unitPrice,
                    item.salePrice,
                    item.amount,
                    item.total,
                    item.subtotal,
                    item.lineTotal

                ];

                for (const value of values) {

                    const n =
                        Number(value);

                    if (
                        Number.isFinite(n)
                    ) {

                        return n;

                    }

                }

                return 0;
            }


            // ============================================================
            // ITEM COST
            // ============================================================

            function getItemCost(item) {

                const values = [

                    item.costPrice,
                    item.cost,
                    item.unitCost,
                    item.purchasePrice,
                    item.costAmount

                ];

                for (const value of values) {

                    const n =
                        Number(value);

                    if (
                        Number.isFinite(n)
                    ) {

                        return n;

                    }

                }

                return 0;
            }


            // ============================================================
            // ITEM PROFIT
            // ============================================================

            function getItemProfit(item) {

                const quantity =
                    getQuantity(item);

                const sellingPrice =
                    getItemPrice(item);

                const costPrice =
                    getItemCost(item);


                // If POS saved a NON-ZERO profit, use it.
                // A saved 0 can occur for a Pending reservation because
                // stock has not been deducted yet. Since the reservation
                // is already paid, calculate its real profit from selling
                // price and cost instead of displaying ₱0.00.

                const directProfit =
                    Number(
                        item.profit
                    );

                if (
                    Number.isFinite(directProfit) &&
                    directProfit !== 0
                ) {

                    return directProfit;

                }


                // Calculate profit from the item's selling price and cost.

                const calculatedProfit =
                    (
                        sellingPrice -
                        costPrice
                    ) * quantity;


                if (
                    Number.isFinite(calculatedProfit)
                ) {

                    return calculatedProfit;

                }


                return 0;
            }


            // ============================================================
            // TOTAL COST
            // ============================================================

            function getTotalCost(data) {

                const direct =
                    Number(data.totalCost);

                // Use a saved total cost only when it is a real value.
                // Pending reservations can temporarily contain 0.
                if (
                    Number.isFinite(direct) &&
                    direct !== 0
                ) {
                    return direct;
                }

                const items =
                    getItems(data);

                if (!items.length) {
                    return number(
                        data.cost ||
                        data.costAmount ||
                        data.totalCostAmount ||
                        0
                    );
                }

                const calculated =
                    items.reduce(
                        (sum, item) => {
                            return sum +
                                (
                                    getItemCost(item) *
                                    getQuantity(item)
                                );
                        },
                        0
                    );

                if (Number.isFinite(calculated)) {
                    return calculated;
                }

                return 0;
            }


            // ============================================================
            // GROSS PROFIT
            // ============================================================

            function getGrossProfit(data) {

                const directValues = [

                    data.grossProfit,
                    data.totalProfit,
                    data.profit

                ];

                for (
                    const value of directValues
                ) {

                    const n =
                        Number(value);

                    // Keep a real non-zero saved profit.
                    // Ignore a saved 0 when the sale has enough information
                    // to calculate the actual profit. This allows paid
                    // Pending reservations to show their profit immediately.

                    if (
                        Number.isFinite(n) &&
                        n !== 0
                    ) {

                        return n;

                    }

                }


                const items =
                    getItems(data);


                if (items.length) {

                    const itemProfit =
                        items.reduce(

                            (sum, item) => {

                                return sum +
                                    getItemProfit(item);

                            },

                            0

                        );

                    if (
                        Number.isFinite(itemProfit)
                    ) {

                        return itemProfit;

                    }

                }


                // Fallback for reservations/sales without an item array.
                // Profit is still based on the paid sale amount minus cost;
                // stock deduction status does not affect this calculation.

                const total =
                    getTotal(data);

                const totalCost =
                    getTotalCost(data);

                const calculatedProfit =
                    total -
                    totalCost;

                return Number.isFinite(calculatedProfit)
                    ? calculatedProfit
                    : 0;

            }


            // ============================================================
            // COMPLETED SALE / PAID TRANSACTION
            // ============================================================

            // A reservation can remain Pending for STOCK purposes while
            // already being financially completed because payment was made.
            // Therefore payment status controls whether it appears in
            // financial reports; stockDeducted/status must not force profit
            // to zero.

            function isCompleted(data) {

                const statusValues = [
                    data.status,
                    data.orderStatus,
                    data.saleStatus,
                    data.transactionStatus
                ];

                const paymentStatusValues = [
                    data.paymentStatus,
                    data.payment_status,
                    data.paymentState,
                    data.payment_state
                ];

                const paidStatuses = [
                    "paid",
                    "completed",
                    "complete",
                    "success",
                    "successful",
                    "settled",
                    "confirmed",
                    "done"
                ];

                // Payment is financially complete even when a
                // reservation remains Pending for stock purposes.
                if (
                    data.paymentCompleted === true ||
                    data.isPaid === true ||
                    data.paid === true
                ) {
                    return true;
                }

                if (
                    paymentStatusValues.some(
                        value =>
                            paidStatuses.includes(
                                String(value || "")
                                    .trim()
                                    .toLowerCase()
                            )
                    )
                ) {
                    return true;
                }

                if (
                    statusValues.some(
                        value =>
                            paidStatuses.includes(
                                String(value || "")
                                    .trim()
                                    .toLowerCase()
                            )
                    )
                ) {
                    return true;
                }

                const breakdown =
                    getPaymentBreakdown(data);

                const recordedPayment =
                    PAYMENT_METHODS.reduce(
                        (sum, method) =>
                            sum +
                            number(
                                breakdown[method]
                            ),
                        0
                    );

                const directPaidAmount =
                    number(data.amountPaid) ||
                    number(data.totalPaid) ||
                    number(data.paidAmount) ||
                    number(data.paymentAmount) ||
                    number(data.amountReceived);

                return (
                    recordedPayment > 0 ||
                    directPaidAmount > 0
                );
            }


            // ============================================================
            // PAYMENT BREAKDOWN
            // ============================================================

            function getPaymentBreakdown(data) {
                const result = { Cash: 0, GCash: 0, BDO: 0, BIBO: 0, BPI: 0 };
                const addObject = source => {
                    if (!source || typeof source !== "object" || Array.isArray(source)) return false;
                    let found = false;
                    Object.entries(source).forEach(([key, value]) => {
                        const method = normalizePayment(key);
                        const amount = number(value && typeof value === "object" ? value.amount ?? value.value ?? value.total : value);
                        if (method && amount > 0) {
                            result[method] += amount;
                            found = true;
                        }
                    });
                    return found;
                };
                const addArray = source => {
                    if (!Array.isArray(source)) return false;
                    let found = false;
                    source.forEach(payment => {
                        const method = normalizePayment(payment?.method || payment?.paymentMethod || payment?.account || payment?.type || payment?.name);
                        const amount = number(payment?.amount ?? payment?.value ?? payment?.paymentAmount ?? payment?.total);
                        if (method && amount > 0) {
                            result[method] += amount;
                            found = true;
                        }
                    });
                    return found;
                };
                if (addObject(data.paymentBreakdown)) return result;
                if (addObject(data.paymentDetails)) return result;
                if (addArray(data.splitPayments)) return result;
                if (addArray(data.payments)) return result;
                if (addObject(data.tenderBreakdown)) return result;
                const method = normalizePayment(data.paymentMethod || data.payment || data.method || data.paymentType || data.tenderType);
                if (method && PAYMENT_METHODS.includes(method)) {
                    result[method] = getTotal(data);
                    return result;
                }
                const directFields = {
                    Cash: ["cashAmount", "cashReceived", "cash"],
                    GCash: ["gcashAmount", "gcash"],
                    BDO: ["bdoAmount", "bdo"],
                    BIBO: ["biboAmount", "bibo"],
                    BPI: ["bpiAmount", "bpi"]
                };
                for (const methodName of PAYMENT_METHODS) {
                    for (const field of directFields[methodName]) {
                        const amount = number(data[field]);
                        if (amount > 0) {
                            result[methodName] = Math.min(amount, getTotal(data));
                            break;
                        }
                    }
                }
                return result;
            }
            // ============================================================
            // PAYMENT LABEL
            // ============================================================

            function getPaymentLabel(data) {

                const breakdown =
                    getPaymentBreakdown(data);


                const entries =
                    PAYMENT_METHODS

                        .map(
                            method => ({

                                method,

                                amount:
                                    number(
                                        breakdown[method]
                                    )

                            })
                        )

                        .filter(
                            item =>
                                item.amount > 0
                        );


                if (
                    !entries.length
                ) {

                    return "Other";

                }


                if (
                    entries.length === 1
                ) {

                    return entries[0].method;

                }


                return entries

                    .map(
                        item =>
                            `${item.method} ${money(item.amount)}`
                    )

                    .join(" + ");

            }


            // ============================================================
            // ERROR
            // ============================================================

            function showError(
                title,
                message
            ) {

                if (!errorMessage) {
                    return;
                }


                errorMessage.innerHTML = `

                    <strong>
                        ${escapeHtml(title)}
                    </strong>

                    <span>
                        ${escapeHtml(message)}
                    </span>

                    <br>

                    <button id="retryReports">
                        Try Again
                    </button>

                `;


                errorMessage.classList.add(
                    "show"
                );


                const retry =
                    document.getElementById(
                        "retryReports"
                    );


                if (retry) {

                    retry.addEventListener(
                        "click",
                        loadSales
                    );

                }

            }


            // ============================================================
            // CLEAR ERROR
            // ============================================================

            function clearError() {

                if (!errorMessage) {
                    return;
                }


                errorMessage.innerHTML =
                    "";

                errorMessage.classList.remove(
                    "show"
                );

            }


            // ============================================================
            // START DATE
            // ============================================================

            function getStartDate(type) {

                const now =
                    new Date();

                const start =
                    new Date(now);


                // TODAY

                if (
                    type === "today"
                ) {

                    start.setHours(
                        0,
                        0,
                        0,
                        0
                    );

                    return start;

                }


                // WEEK - Monday

                if (
                    type === "week"
                ) {

                    const day =
                        now.getDay();

                    const difference =
                        day === 0
                            ? 6
                            : day - 1;


                    start.setDate(
                        now.getDate() -
                        difference
                    );


                    start.setHours(
                        0,
                        0,
                        0,
                        0
                    );


                    return start;

                }


                // MONTH

                if (
                    type === "month"
                ) {

                    start.setDate(1);

                    start.setHours(
                        0,
                        0,
                        0,
                        0
                    );

                    return start;

                }


                // ALL TIME

                return null;

            }


            // ============================================================
            // CUSTOM DATE RANGE
            // ============================================================

            function getCustomDateRange() {

                if (!fromDate && !toDate) {
                    return null;
                }

                if (!fromDate?.value && !toDate?.value) {
                    return null;
                }

                let start = null;
                let end = null;

                if (fromDate?.value) {
                    const [year, month, day] = fromDate.value.split("-").map(Number);
                    start = new Date(year, month - 1, day, 0, 0, 0, 0);
                }

                if (toDate?.value) {
                    const [year, month, day] = toDate.value.split("-").map(Number);
                    end = new Date(year, month - 1, day, 23, 59, 59, 999);
                }

                return { start, end };
            }


            // ============================================================
            // FILTER SALES
            // ============================================================

            function filterSales() {

                const selected = period.value;
                const customRange = getCustomDateRange();

                if (selected === "custom" || customRange) {
                    return allSales.filter(sale => {
                        if (!isCompleted(sale) || !sale._date) {
                            return false;
                        }

                        if (customRange?.start && sale._date < customRange.start) {
                            return false;
                        }

                        if (customRange?.end && sale._date > customRange.end) {
                            return false;
                        }

                        return true;
                    });
                }

                const start = getStartDate(selected);


                const now =
                    new Date();


                return allSales.filter(
                    sale => {


                        // Only completed sales

                        if (
                            !isCompleted(sale)
                        ) {

                            return false;

                        }


                        // All time

                        if (!start) {

                            return true;

                        }


                        // No date

                        if (
                            !sale._date
                        ) {

                            return false;

                        }


                        return (

                            sale._date >= start &&
                            sale._date <= now

                        );

                    }
                );

            }



            // ============================================================
            // CASH FLOW DATE FILTER
            // ============================================================

            function filterCashFlows() {
                const selected = period?.value || "week";
                const customRange = getCustomDateRange();

                return allCashFlows.filter(flow => {
                    if (!flow._date) {
                        return false;
                    }

                    if (selected === "custom" || customRange) {
                        if (customRange?.start && flow._date < customRange.start) {
                            return false;
                        }

                        if (customRange?.end && flow._date > customRange.end) {
                            return false;
                        }

                        return true;
                    }

                    const start = getStartDate(selected);

                    if (!start) {
                        return true;
                    }

                    return flow._date >= start && flow._date <= new Date();
                });
            }


            // ============================================================
            // CASH FLOW SUMMARY
            // ============================================================

            // ============================================================
            // CASH FLOW CLASSIFICATION
            // ============================================================

            function flowType(data) {
                return String(
                    data.type ||
                    data.transactionType ||
                    data.flowType ||
                    ""
                )
                    .trim()
                    .toLowerCase()
                    .replace(/[_-]/g, " ");
            }

            function getFlowAmount(data) {
                const fields = [
                    "amount",
                    "total",
                    "value",
                    "cashAmount",
                    "cashInAmount",
                    "cashOutAmount"
                ];

                for (const field of fields) {
                    const value = number(data[field]);

                    if (Number.isFinite(value)) {
                        return value;
                    }
                }

                return 0;
            }

            function getFlowPaymentMethod(data) {
                const values = [
                    data.account,
                    data.sourceAccount,
                    data.fromAccount,
                    data.toAccount,
                    data.fundAccount,
                    data.paymentMethod,
                    data.payment,
                    data.method,
                    data.channel
                ];

                for (const value of values) {
                    const method =
                        normalizePayment(value);

                    if (method) {
                        return method;
                    }
                }

                return "";
            }

            function isSaleFlow(data) {

                const type =
                    flowType(data);

                const category =
                    String(
                        data.category ||
                        data.cashFlowCategory ||
                        ""
                    )
                        .trim()
                        .toLowerCase()
                        .replace(/[_-]/g, " ");

                const description =
                    String(
                        data.description ||
                        data.details ||
                        data.note ||
                        data.notes ||
                        data.reason ||
                        ""
                    )
                        .trim()
                        .toLowerCase();

                const source =
                    String(
                        data.source ||
                        data.origin ||
                        data.sourceType ||
                        ""
                    )
                        .trim()
                        .toLowerCase();

                if (
                    [
                        "sale",
                        "sales",
                        "pos sale",
                        "pos sales"
                    ].includes(type)
                ) {
                    return true;
                }

                if (
                    [
                        "sale",
                        "sales",
                        "pos sale",
                        "pos sales"
                    ].includes(category)
                ) {
                    return true;
                }

                if (
                    description.includes("pos sale") ||
                    description.includes("point of sale")
                ) {
                    return true;
                }

                if (
                    source === "pos" ||
                    source === "point of sale" ||
                    source === "sales"
                ) {
                    return true;
                }

                const reference =
                    String(
                        data.transactionId ||
                        data.transactionID ||
                        data.saleId ||
                        data.saleID ||
                        data.reference ||
                        data.referenceId ||
                        data.refId ||
                        ""
                    )
                        .trim()
                        .toLowerCase();

                return (
                    reference.startsWith("sale-") ||
                    reference.startsWith("sale_") ||
                    reference.startsWith("txn-") ||
                    reference.startsWith("tx-")
                );
            }

            function isCashOut(data) {

                const type =
                    flowType(data);

                if (
                    [
                        "out",
                        "cashout",
                        "cash out",
                        "outflow",
                        "expense",
                        "withdrawal",
                        "purchase",
                        "inventory purchase",
                        "refund"
                    ].includes(type)
                ) {
                    return true;
                }

                if (data.cashOut !== undefined) {
                    return Boolean(data.cashOut);
                }

                if (data.isCashOut !== undefined) {
                    return Boolean(data.isCashOut);
                }

                return false;
            }

            function isCashIn(data) {

                const type =
                    flowType(data);

                if (
                    [
                        "in",
                        "cashin",
                        "cash in",
                        "inflow",
                        "income",
                        "other income"
                    ].includes(type)
                ) {
                    return true;
                }

                if (data.cashIn !== undefined) {
                    return Boolean(data.cashIn);
                }

                if (data.isCashIn !== undefined) {
                    return Boolean(data.isCashIn);
                }

                return false;
            }

            function isOpeningCash(data) {

                const type =
                    flowType(data);

                const category =
                    String(
                        data.category ||
                        data.cashFlowCategory ||
                        ""
                    )
                        .trim()
                        .toLowerCase()
                        .replace(/[_-]/g, " ");

                const values = [
                    "opening",
                    "opening cash",
                    "opening balance",
                    "opening cash balance"
                ];

                return (
                    values.includes(type) ||
                    values.includes(category)
                );
            }


            function renderCashFlowSummary(salesRows, cashFlowRows) {

                const paymentTotals = {
                    Cash: 0,
                    GCash: 0,
                    BDO: 0,
                    BIBO: 0,
                    BPI: 0
                };

                // Financial payment totals come from paid sales.
                salesRows.forEach(row => {

                    const breakdown =
                        getPaymentBreakdown(row);

                    PAYMENT_METHODS.forEach(method => {

                        paymentTotals[method] +=
                            number(
                                breakdown[method]
                            );

                    });

                });

                // Cash sales are part of Cash In.
                const cashSales =
                    salesRows.reduce(
                        (sum, row) =>
                            sum +
                            number(
                                getPaymentBreakdown(row).Cash
                            ),
                        0
                    );

                let manualCashIn = 0;
                let totalCashOut = 0;

                cashFlowRows.forEach(flow => {

                    // POS sale records are already represented by Sales.
                    if (isSaleFlow(flow)) {
                        return;
                    }

                    // Opening cash is a balance, not period income.
                    if (isOpeningCash(flow)) {
                        return;
                    }

                    const amount =
                        getFlowAmount(flow);

                    const account =
                        getFlowPaymentMethod(flow);

                    // Expected physical cash only uses the Cash account.
                    if (
                        isCashOut(flow)
                    ) {

                        if (
                            !account ||
                            account === "Cash"
                        ) {
                            totalCashOut +=
                                amount;
                        }

                        return;
                    }

                    if (
                        isCashIn(flow)
                    ) {

                        if (
                            !account ||
                            account === "Cash"
                        ) {
                            manualCashIn +=
                                amount;
                        }

                    }

                });

                const totalCashIn =
                    cashSales +
                    manualCashIn;

                // --------------------------------------------------------
                // BEGINNING PHYSICAL CASH
                // --------------------------------------------------------

                const selected =
                    period?.value ||
                    "today";

                const start =
                    getStartDate(selected);

                let beginningCash = 0;

                if (start) {

                    // Cash sales before selected period.
                    allSales.forEach(sale => {

                        if (
                            !sale._date ||
                            sale._date >= start ||
                            !isCompleted(sale)
                        ) {
                            return;
                        }

                        beginningCash +=
                            number(
                                getPaymentBreakdown(sale).Cash
                            );

                    });

                    // Cash-flow activity before selected period.
                    allCashFlows.forEach(flow => {

                        if (
                            !flow._date ||
                            flow._date >= start ||
                            isSaleFlow(flow)
                        ) {
                            return;
                        }

                        const account =
                            getFlowPaymentMethod(flow);

                        if (
                            account &&
                            account !== "Cash"
                        ) {
                            return;
                        }

                        const amount =
                            getFlowAmount(flow);

                        if (isOpeningCash(flow)) {
                            beginningCash += amount;
                        }
                        else if (isCashOut(flow)) {
                            beginningCash -= amount;
                        }
                        else if (isCashIn(flow)) {
                            beginningCash += amount;
                        }

                    });

                }
                else {

                    // All-time physical cash balance.
                    allSales.forEach(sale => {

                        if (!isCompleted(sale)) {
                            return;
                        }

                        beginningCash +=
                            number(
                                getPaymentBreakdown(sale).Cash
                            );

                    });

                    allCashFlows.forEach(flow => {

                        if (isSaleFlow(flow)) {
                            return;
                        }

                        const account =
                            getFlowPaymentMethod(flow);

                        if (
                            account &&
                            account !== "Cash"
                        ) {
                            return;
                        }

                        const amount =
                            getFlowAmount(flow);

                        if (isOpeningCash(flow)) {
                            beginningCash += amount;
                        }
                        else if (isCashOut(flow)) {
                            beginningCash -= amount;
                        }
                        else if (isCashIn(flow)) {
                            beginningCash += amount;
                        }

                    });

                }

                const expectedCash =
                    start
                        ? beginningCash +
                            totalCashIn -
                            totalCashOut
                        : beginningCash;

                const totalSales =
                    salesRows.reduce(
                        (sum, row) =>
                            sum +
                            number(row._total),
                        0
                    );

                if (totalCashInElement) {
                    totalCashInElement.textContent =
                        money(totalCashIn);
                }

                if (totalCashOutElement) {
                    totalCashOutElement.textContent =
                        money(totalCashOut);
                }

                if (expectedCashElement) {
                    expectedCashElement.textContent =
                        money(expectedCash);
                }

                if (reportTotalSalesElement) {
                    reportTotalSalesElement.textContent =
                        money(totalSales);
                }

                if (cashFlowStatusElement) {
                    cashFlowStatusElement.textContent =
                        `${salesRows.length} paid sales • ${cashFlowRows.length} cash-flow records`;
                }

                if (cashFlowSummaryElement) {

                    const methodMeta = {
                        Cash: {
                            icon: "₱",
                            className: "cash"
                        },
                        GCash: {
                            icon: "G",
                            className: "gcash"
                        },
                        BDO: {
                            icon: "B",
                            className: "bdo"
                        },
                        BIBO: {
                            icon: "B",
                            className: "bibo"
                        },
                        BPI: {
                            icon: "B",
                            className: "bpi"
                        }
                    };

                    cashFlowSummaryElement.innerHTML =
                        PAYMENT_METHODS
                            .map(method => {

                                const meta =
                                    methodMeta[method];

                                return `
                                    <div class="cash-method-card">
                                        <div class="cash-method-icon ${meta.className}">
                                            ${meta.icon}
                                        </div>
                                        <div class="cash-method-info">
                                            <span>${escapeHtml(method)}</span>
                                            <strong>${money(paymentTotals[method])}</strong>
                                        </div>
                                    </div>
                                `;

                            })
                            .join("");

                }

            }


            // ============================================================
            // SUMMARY
            // ============================================================

            function updateSummary(rows) {

                const total =
                    rows.reduce(

                        (sum, row) =>
                            sum + row._total,

                        0

                    );


                const transactionCount =
                    rows.length;


                const itemCount =
                    rows.reduce(

                        (sum, row) => {

                            const items =
                                getItems(row);


                            if (
                                items.length
                            ) {

                                return sum +

                                    items.reduce(

                                        (
                                            itemSum,
                                            item
                                        ) =>

                                            itemSum +
                                            getQuantity(item),

                                        0

                                    );

                            }


                            return sum +

                                number(

                                    row.itemCount ||
                                    row.itemsCount ||
                                    row.quantity ||
                                    1

                                );

                        },

                        0

                    );


                const totalCost =
                    rows.reduce(

                        (sum, row) =>
                            sum +
                            getTotalCost(row),

                        0

                    );


                const grossProfit =
                    rows.reduce(

                        (sum, row) =>
                            sum +
                            getGrossProfit(row),

                        0

                    );


                const profitMargin =
                    total > 0

                        ? (
                            grossProfit /
                            total
                        ) * 100

                        : 0;


                salesElement.textContent =
                    money(total);


                transactionsElement.textContent =
                    transactionCount;


                itemsElement.textContent =
                    itemCount;


                averageElement.textContent =
                    money(

                        transactionCount
                            ? total /
                                transactionCount
                            : 0

                    );


                if (
                    totalCostElement
                ) {

                    totalCostElement.textContent =
                        money(totalCost);

                }


                if (
                    grossProfitElement
                ) {

                    grossProfitElement.textContent =
                        money(grossProfit);

                }


                if (
                    profitMarginElement
                ) {

                    profitMarginElement.textContent =
                        `${profitMargin.toFixed(2)}%`;

                }

            }


            // ============================================================
            // PAYMENT DISPLAY
            // ============================================================

            function renderPayments(rows) {

                const paymentTotals = {

                    Cash: 0,
                    GCash: 0,
                    BDO: 0,
                    BIBO: 0,
                    BPI: 0

                };


                if (
                    !rows.length
                ) {

                    paymentsElement.innerHTML =

                        '<div class="empty">' +
                        'No payment data available.' +
                        '</div>';

                    return;

                }


                rows.forEach(
                    row => {

                        const breakdown =
                            getPaymentBreakdown(row);


                        PAYMENT_METHODS.forEach(
                            method => {

                                paymentTotals[method] +=
                                    number(
                                        breakdown[method]
                                    );

                            }
                        );

                    }
                );


                const entries =

                    PAYMENT_METHODS

                        .map(
                            method => [

                                method,
                                paymentTotals[method]

                            ]
                        )

                        .filter(
                            ([, total]) =>
                                total > 0
                        )

                        .sort(
                            (a, b) =>
                                b[1] - a[1]
                        );


                if (
                    !entries.length
                ) {

                    paymentsElement.innerHTML =

                        '<div class="empty">' +
                        'No payment data available.' +
                        '</div>';

                    return;

                }


                paymentsElement.innerHTML =

                    entries

                        .map(
                            ([name, total]) => {

                                let dot =
                                    "blue";


                                if (
                                    name === "Cash"
                                ) {

                                    dot =
                                        "green";

                                }

                                if (
                                    name === "GCash"
                                ) {

                                    dot =
                                        "purple";

                                }

                                if (
                                    name === "BDO"
                                ) {

                                    dot =
                                        "blue";

                                }

                                if (
                                    name === "BIBO"
                                ) {

                                    dot =
                                        "orange";

                                }

                                if (
                                    name === "BPI"
                                ) {

                                    dot =
                                        "green";

                                }


                                return `

                                    <div class="payment">

                                        <span class="payment-name">

                                            <i
                                                class="dot ${dot}"
                                            ></i>

                                            ${escapeHtml(name)}

                                        </span>

                                        <b>
                                            ${money(total)}
                                        </b>

                                    </div>

                                `;

                            }
                        )

                        .join("");

            }


            // ============================================================
            // CATEGORY SALES
            // ============================================================

            function getItemType(item) {
                const raw = String(
                    item?.itemType ||
                    item?.type ||
                    item?.sourceCollection ||
                    item?.category ||
                    item?.categoryName ||
                    ""
                ).trim().toLowerCase();

                if (
                    raw === "package" ||
                    raw === "packages" ||
                    raw.includes("package")
                ) {
                    return "Package";
                }

                if (
                    raw === "insurance" ||
                    raw === "insurances" ||
                    raw.includes("insurance")
                ) {
                    return "Insurance";
                }

                return "Product";
            }

            function getCategorySales(rows) {
                const totals = {
                    Product: 0,
                    Package: 0,
                    Insurance: 0
                };

                rows.forEach(row => {
                    const items = getItems(row);

                    if (items.length) {
                        items.forEach(item => {
                            const type = getItemType(item);
                            const quantity = getQuantity(item);
                            const price = getItemPrice(item);

                            let revenue = Number(
                                item?.total ??
                                item?.subtotal ??
                                item?.lineTotal
                            );

                            if (!Number.isFinite(revenue)) {
                                revenue = price * quantity;
                            }

                            if (Number.isFinite(revenue)) {
                                totals[type] += revenue;
                            }
                        });

                        return;
                    }

                    // Fallback for older sales records without item arrays.
                    let type = "Product";
                    const raw = String(
                        row.itemType ||
                        row.type ||
                        row.sourceCollection ||
                        row.category ||
                        row.categoryName ||
                        ""
                    ).toLowerCase();

                    if (
                        row.packageName ||
                        raw.includes("package")
                    ) {
                        type = "Package";
                    } else if (
                        row.insuranceName ||
                        raw.includes("insurance")
                    ) {
                        type = "Insurance";
                    }

                    totals[type] += number(row._total);
                });

                return totals;
            }

            function updateCategorySales(rows) {
                const totals = getCategorySales(rows);

                if (productSalesElement) {
                    productSalesElement.textContent = money(totals.Product);
                }

                if (packageSalesElement) {
                    packageSalesElement.textContent = money(totals.Package);
                }

                if (insuranceSalesElement) {
                    insuranceSalesElement.textContent = money(totals.Insurance);
                }
            }


            // ============================================================
            // PAGINATION
            // ============================================================

            function getPaginationContainer(id, tableBody) {
                let container = document.getElementById(id);

                if (container) {
                    return container;
                }

                if (!tableBody || !tableBody.parentElement) {
                    return null;
                }

                const panel = tableBody.closest(".panel");

                if (!panel) {
                    return null;
                }

                container = document.createElement("div");
                container.id = id;
                container.className = "report-pagination";

                panel.appendChild(container);

                return container;
            }

            function renderPagination(containerId, currentPage, totalItems, onPageChange) {
                const container = document.getElementById(containerId);

                if (!container) {
                    return;
                }

                const totalPages = Math.max(
                    1,
                    Math.ceil(totalItems / REPORT_PAGE_SIZE)
                );

                const safePage = Math.min(
                    Math.max(currentPage, 1),
                    totalPages
                );

                if (!totalItems) {
                    container.innerHTML = "";
                    return;
                }

                const start =
                    (safePage - 1) * REPORT_PAGE_SIZE + 1;

                const end =
                    Math.min(
                        safePage * REPORT_PAGE_SIZE,
                        totalItems
                    );

                const buttons = [];

                buttons.push(`
                    <button
                        type="button"
                        class="report-page-btn"
                        data-page="${safePage - 1}"
                        ${safePage <= 1 ? "disabled" : ""}
                    >
                        Previous
                    </button>
                `);

                const maxVisible = 7;
                let pageNumbers = [];

                if (totalPages <= maxVisible) {
                    for (let i = 1; i <= totalPages; i++) {
                        pageNumbers.push(i);
                    }
                } else {
                    pageNumbers.push(1);

                    if (safePage > 4) {
                        pageNumbers.push("...");
                    }

                    const from = Math.max(2, safePage - 2);
                    const to = Math.min(totalPages - 1, safePage + 2);

                    for (let i = from; i <= to; i++) {
                        pageNumbers.push(i);
                    }

                    if (safePage < totalPages - 3) {
                        pageNumbers.push("...");
                    }

                    pageNumbers.push(totalPages);
                }

                pageNumbers.forEach(page => {
                    if (page === "...") {
                        buttons.push(
                            '<span class="report-page-ellipsis">...</span>'
                        );
                        return;
                    }

                    buttons.push(`
                        <button
                            type="button"
                            class="report-page-btn ${page === safePage ? "active" : ""}"
                            data-page="${page}"
                        >
                            ${page}
                        </button>
                    `);
                });

                buttons.push(`
                    <button
                        type="button"
                        class="report-page-btn"
                        data-page="${safePage + 1}"
                        ${safePage >= totalPages ? "disabled" : ""}
                    >
                        Next
                    </button>
                `);

                container.innerHTML = `
                    <div class="report-pagination-left">
                        Showing ${start}-${end} of ${totalItems}
                    </div>
                    <div class="report-pagination-buttons">
                        ${buttons.join("")}
                    </div>
                `;

                container
                    .querySelectorAll(".report-page-btn[data-page]")
                    .forEach(button => {
                        button.addEventListener("click", () => {
                            if (button.disabled) {
                                return;
                            }

                            const page = Number(
                                button.dataset.page
                            );

                            if (
                                Number.isFinite(page) &&
                                page >= 1 &&
                                page <= totalPages &&
                                page !== safePage
                            ) {
                                onPageChange(page);
                            }
                        });
                    });
            }


            // ============================================================
            // TOP PRODUCTS
            // ============================================================

            function renderProducts(rows) {

                const productMap = {};

                rows.forEach(row => {

                    const items = getItems(row);

                    // ------------------------------------------------
                    // Normal itemized sale
                    // ------------------------------------------------

                    if (items.length) {

                        items.forEach(item => {

                            const name =
                                getProductName(item);

                            const category =
                                getCategory(item);

                            const quantity =
                                getQuantity(item);

                            const price =
                                getItemPrice(item);

                            let revenue =
                                Number(
                                    item.total ??
                                    item.subtotal ??
                                    item.lineTotal
                                );

                            if (
                                !Number.isFinite(revenue)
                            ) {
                                revenue =
                                    price *
                                    quantity;
                            }

                            const cost =
                                getItemCost(item) *
                                quantity;

                            const profit =
                                getItemProfit(item);

                            const key =
                                `${name}|||${category}`;

                            if (
                                !productMap[key]
                            ) {

                                productMap[key] = {
                                    name,
                                    category,
                                    quantity: 0,
                                    revenue: 0,
                                    cost: 0,
                                    profit: 0
                                };

                            }

                            productMap[key].quantity +=
                                quantity;

                            productMap[key].revenue +=
                                revenue;

                            productMap[key].cost +=
                                cost;

                            productMap[key].profit +=
                                profit;

                        });

                        return;
                    }


                    // ------------------------------------------------
                    // Sale without item array
                    // ------------------------------------------------

                    const name =
                        row.packageName ||
                        row.insuranceName ||
                        row.productName ||
                        row.product ||
                        row.name ||
                        "Sale";

                    let category =
                        row.category ||
                        row.categoryName;

                    if (!category) {

                        if (row.packageName) {
                            category = "Package";
                        } else if (row.insuranceName) {
                            category = "Insurance";
                        } else {
                            category = "Sale";
                        }

                    }

                    const quantity =
                        number(
                            row.quantity ||
                            row.itemCount ||
                            1
                        );

                    const revenue =
                        getTotal(row);

                    const cost =
                        getTotalCost(row);

                    const profit =
                        getGrossProfit(row);

                    const key =
                        `${name}|||${category}`;

                    if (
                        !productMap[key]
                    ) {

                        productMap[key] = {
                            name,
                            category,
                            quantity: 0,
                            revenue: 0,
                            cost: 0,
                            profit: 0
                        };

                    }

                    productMap[key].quantity +=
                        quantity;

                    productMap[key].revenue +=
                        revenue;

                    productMap[key].cost +=
                        cost;

                    productMap[key].profit +=
                        profit;

                });


                const products =
                    Object.values(productMap)
                        .sort(
                            (a, b) =>
                                b.revenue -
                                a.revenue
                        );


                if (!products.length) {

                    productsElement.innerHTML = `
                        <tr>
                            <td colspan="6">
                                <div class="empty">
                                    No product sales data available.
                                </div>
                            </td>
                        </tr>
                    `;

                    renderPagination(
                        "productPagination",
                        1,
                        0,
                        () => {}
                    );

                    return;

                }


                const totalPages =
                    Math.max(
                        1,
                        Math.ceil(
                            products.length /
                            REPORT_PAGE_SIZE
                        )
                    );

                productPage =
                    Math.min(
                        Math.max(productPage, 1),
                        totalPages
                    );

                const start =
                    (productPage - 1) *
                    REPORT_PAGE_SIZE;

                const pageRows =
                    products.slice(
                        start,
                        start + REPORT_PAGE_SIZE
                    );


                productsElement.innerHTML =
                    pageRows
                        .map(
                            product => `
                                <tr>
                                    <td>
                                        <b>
                                            ${escapeHtml(
                                                product.name
                                            )}
                                        </b>
                                    </td>

                                    <td>
                                        ${escapeHtml(
                                            product.category
                                        )}
                                    </td>

                                    <td>
                                        ${product.quantity}
                                    </td>

                                    <td>
                                        ${money(
                                            product.revenue
                                        )}
                                    </td>

                                    <td>
                                        ${money(
                                            product.cost
                                        )}
                                    </td>

                                    <td>
                                        ${money(
                                            product.profit
                                        )}
                                    </td>
                                </tr>
                            `
                        )
                        .join("");


                renderPagination(
                    "productPagination",
                    productPage,
                    products.length,
                    page => {
                        productPage = page;
                        renderProducts(rows);
                    }
                );

            }


            // ============================================================
            // CHART
            // ============================================================

            function renderChart(rows) {

                const canvas =
                    document.getElementById(
                        "chart"
                    );


                if (
                    !canvas
                ) {

                    return;

                }


                if (
                    chart
                ) {

                    chart.destroy();

                    chart =
                        null;

                }


                const selected =
                    period.value;


                let labels = [];
                let values = [];


                // --------------------------------------------------------
                // TODAY
                // --------------------------------------------------------

                if (
                    selected === "today"
                ) {

                    for (
                        let hour = 0;
                        hour < 24;
                        hour++
                    ) {

                        labels.push(
                            `${String(hour).padStart(2, "0")}:00`
                        );

                        values.push(0);

                    }


                    rows.forEach(
                        row => {

                            if (
                                !row._date
                            ) {

                                return;

                            }


                            const hour =
                                row._date.getHours();


                            values[hour] +=
                                row._total;

                        }
                    );

                }


                // --------------------------------------------------------
                // WEEK
                // --------------------------------------------------------

                else if (
                    selected === "week"
                ) {

                    const start =
                        getStartDate(
                            "week"
                        );


                    for (
                        let i = 0;
                        i < 7;
                        i++
                    ) {

                        const date =
                            new Date(start);


                        date.setDate(
                            start.getDate() +
                            i
                        );


                        labels.push(

                            date.toLocaleDateString(
                                "en-PH",
                                {
                                    weekday:
                                        "short"
                                }
                            )

                        );


                        values.push(0);

                    }


                    rows.forEach(
                        row => {

                            if (
                                !row._date
                            ) {

                                return;

                            }


                            const date =
                                new Date(
                                    row._date
                                );


                            date.setHours(
                                0,
                                0,
                                0,
                                0
                            );


                            const base =
                                new Date(
                                    start
                                );


                            base.setHours(
                                0,
                                0,
                                0,
                                0
                            );


                            const index =
                                Math.floor(
                                    (
                                        date -
                                        base
                                    ) /
                                    86400000
                                );


                            if (
                                index >= 0 &&
                                index < 7
                            ) {

                                values[index] +=
                                    row._total;

                            }

                        }
                    );

                }


                // --------------------------------------------------------
                // MONTH
                // --------------------------------------------------------

                else if (
                    selected === "month"
                ) {

                    const now =
                        new Date();


                    const days =
                        new Date(

                            now.getFullYear(),
                            now.getMonth() + 1,
                            0

                        ).getDate();


                    const start =
                        getStartDate(
                            "month"
                        );


                    for (
                        let i = 0;
                        i < days;
                        i++
                    ) {

                        const date =
                            new Date(start);


                        date.setDate(
                            start.getDate() +
                            i
                        );


                        labels.push(

                            date.toLocaleDateString(
                                "en-PH",
                                {
                                    month:
                                        "short",

                                    day:
                                        "numeric"
                                }
                            )

                        );


                        values.push(0);

                    }


                    rows.forEach(
                        row => {

                            if (
                                !row._date
                            ) {

                                return;

                            }


                            const date =
                                new Date(
                                    row._date
                                );


                            date.setHours(
                                0,
                                0,
                                0,
                                0
                            );


                            const base =
                                new Date(start);


                            base.setHours(
                                0,
                                0,
                                0,
                                0
                            );


                            const index =
                                Math.floor(
                                    (
                                        date -
                                        base
                                    ) /
                                    86400000
                                );


                            if (
                                index >= 0 &&
                                index < days
                            ) {

                                values[index] +=
                                    row._total;

                            }

                        }
                    );

                }


                // --------------------------------------------------------
                // CUSTOM DATE RANGE
                // --------------------------------------------------------

                else if (selected === "custom" || getCustomDateRange()) {

                    const range = getCustomDateRange();

                    if (!range || (!range.start && !range.end)) {
                        labels = ["No Date"];
                        values = [0];
                    } else {
                        const first = range.start
                            ? new Date(range.start)
                            : new Date(Math.min(...rows.map(row => row._date.getTime())));

                        const last = range.end
                            ? new Date(range.end)
                            : new Date(Math.max(...rows.map(row => row._date.getTime())));

                        first.setHours(0, 0, 0, 0);
                        last.setHours(0, 0, 0, 0);

                        const dayCount = Math.floor((last - first) / 86400000) + 1;
                        const displayDays = Math.min(Math.max(dayCount, 1), 62);
                        const displayStart = new Date(first);

                        if (dayCount > 62) {
                            displayStart.setDate(last.getDate() - displayDays + 1);
                        }

                        for (let i = 0; i < displayDays; i++) {
                            const date = new Date(displayStart);
                            date.setDate(displayStart.getDate() + i);

                            labels.push(
                                date.toLocaleDateString("en-PH", {
                                    month: "short",
                                    day: "numeric"
                                })
                            );

                            values.push(0);
                        }

                        rows.forEach(row => {
                            if (!row._date) return;

                            const date = new Date(row._date);
                            date.setHours(0, 0, 0, 0);

                            const index = Math.floor(
                                (date - displayStart) / 86400000
                            );

                            if (index >= 0 && index < displayDays) {
                                values[index] += row._total;
                            }
                        });
                    }

                }


                // --------------------------------------------------------
                // ALL TIME
                // --------------------------------------------------------

                else {

                    const dates =

                        rows

                            .map(
                                row =>
                                    row._date
                            )

                            .filter(
                                Boolean
                            )

                            .sort(
                                (a, b) =>
                                    a - b
                            );


                    if (
                        !dates.length
                    ) {

                        labels = [
                            "No Data"
                        ];

                        values = [0];

                    } else {

                        const first =
                            new Date(
                                dates[0]
                            );


                        first.setHours(
                            0,
                            0,
                            0,
                            0
                        );


                        const last =
                            new Date(
                                dates[
                                    dates.length - 1
                                ]
                            );


                        last.setHours(
                            0,
                            0,
                            0,
                            0
                        );


                        const dayCount =
                            Math.max(

                                1,

                                Math.floor(
                                    (
                                        last -
                                        first
                                    ) /
                                    86400000
                                ) + 1

                            );


                        const days =
                            Math.min(
                                dayCount,
                                31
                            );


                        const displayStart =
                            new Date(last);


                        displayStart.setDate(
                            last.getDate() -
                            days +
                            1
                        );


                        for (
                            let i = 0;
                            i < days;
                            i++
                        ) {

                            const date =
                                new Date(
                                    displayStart
                                );


                            date.setDate(
                                displayStart.getDate() +
                                i
                            );


                            labels.push(

                                date.toLocaleDateString(
                                    "en-PH",
                                    {
                                        month:
                                            "short",

                                        day:
                                            "numeric"
                                    }
                                )

                            );


                            values.push(0);

                        }


                        rows.forEach(
                            row => {

                                if (
                                    !row._date
                                ) {

                                    return;

                                }


                                const date =
                                    new Date(
                                        row._date
                                    );


                                date.setHours(
                                    0,
                                    0,
                                    0,
                                    0
                                );


                                const base =
                                    new Date(
                                        displayStart
                                    );


                                base.setHours(
                                    0,
                                    0,
                                    0,
                                    0
                                );


                                const index =
                                    Math.floor(
                                        (
                                            date -
                                            base
                                        ) /
                                        86400000
                                    );


                                if (
                                    index >= 0 &&
                                    index < days
                                ) {

                                    values[index] +=
                                        row._total;

                                }

                            }
                        );

                    }

                }


                if (
                    typeof Chart ===
                    "undefined"
                ) {

                    console.error(
                        "Chart.js was not loaded."
                    );

                    return;

                }


                chart =
                    new Chart(
                        canvas,
                        {

                            type: "line",

                            data: {

                                labels,

                                datasets: [

                                    {

                                        label:
                                            "Sales",

                                        data:
                                            values,

                                        borderColor:
                                            "#1976d2",

                                        backgroundColor:
                                            "rgba(25,118,210,.08)",

                                        fill:
                                            true,

                                        tension:
                                            0.35,

                                        pointRadius:
                                            3,

                                        pointHoverRadius:
                                            5

                                    }

                                ]

                            },

                            options: {

                                responsive:
                                    true,

                                maintainAspectRatio:
                                    false,

                                plugins: {

                                    legend: {

                                        display:
                                            false

                                    },

                                    tooltip: {

                                        callbacks: {

                                            label:
                                                context =>
                                                    money(
                                                        context.raw
                                                    )

                                        }

                                    }

                                },

                                scales: {

                                    y: {

                                        beginAtZero:
                                            true,

                                        ticks: {

                                            callback:
                                                value =>
                                                    money(
                                                        value
                                                    )

                                        }

                                    },

                                    x: {

                                        grid: {

                                            display:
                                                false

                                        }

                                    }

                                }

                            }

                        }
                    );

            }



            // ============================================================
            // TRANSACTION TABLE
            // ============================================================

            function renderTransactions(rows) {

                const element =
                    document.getElementById(
                        "reportTransactions"
                    );

                if (!element) {
                    return;
                }

                if (!rows.length) {

                    element.innerHTML = `
                        <tr>
                            <td colspan="9">
                                <div class="empty">
                                    No transactions found for the selected date range.
                                </div>
                            </td>
                        </tr>
                    `;

                    renderPagination(
                        "transactionPagination",
                        1,
                        0,
                        () => {}
                    );

                    return;
                }

                const sorted =
                    [...rows].sort(
                        (a, b) =>
                            (b._date || 0) -
                            (a._date || 0)
                    );

                const totalPages =
                    Math.max(
                        1,
                        Math.ceil(
                            sorted.length /
                            REPORT_PAGE_SIZE
                        )
                    );

                transactionPage =
                    Math.min(
                        Math.max(transactionPage, 1),
                        totalPages
                    );

                const start =
                    (transactionPage - 1) *
                    REPORT_PAGE_SIZE;

                const pageRows =
                    sorted.slice(
                        start,
                        start + REPORT_PAGE_SIZE
                    );

                element.innerHTML =
                    pageRows
                        .map(row => {

                            const date =
                                row._date
                                    ? row._date.toLocaleString("en-PH")
                                    : "—";

                            const transaction =
                                row.transactionNumber ||
                                row.transactionId ||
                                row.id ||
                                "—";

                            const customer =
                                row.customer ||
                                row.customerName ||
                                "Walk-in Customer";

                            const type =
                                row.orderType ||
                                (
                                    row.isReservation
                                        ? "Reservation"
                                        : "Regular Sale"
                                );

                            const status =
                                row.status ||
                                (
                                    row.paymentCompleted
                                        ? "Paid"
                                        : "Completed"
                                );

                            return `
                                <tr>
                                    <td>${escapeHtml(date)}</td>
                                    <td>${escapeHtml(transaction)}</td>
                                    <td>${escapeHtml(customer)}</td>
                                    <td>${escapeHtml(type)}</td>
                                    <td>${escapeHtml(getPaymentLabel(row))}</td>
                                    <td>${money(row._total)}</td>
                                    <td>${money(getTotalCost(row))}</td>
                                    <td>${money(getGrossProfit(row))}</td>
                                    <td>${escapeHtml(status)}</td>
                                </tr>
                            `;
                        })
                        .join("");

                renderPagination(
                    "transactionPagination",
                    transactionPage,
                    sorted.length,
                    page => {
                        transactionPage = page;
                        renderTransactions(rows);
                    }
                );
            }


            // ============================================================
            // RENDER EVERYTHING
            // ============================================================

            function render() {

                clearError();


                const rows =
                    filterSales();


                updateSummary(
                    rows
                );

                updateCategorySales(
                    rows
                );


                renderPayments(
                    rows
                );

                const cashFlowRows = filterCashFlows();

                renderCashFlowSummary(
                    rows,
                    cashFlowRows
                );

                renderTransactions(
                    rows
                );

                renderProducts(
                    rows
                );


                renderChart(
                    rows
                );


                console.log(
                    "[Reports] Rendered:",
                    {
                        totalSales:
                            rows.reduce(
                                (sum, row) =>
                                    sum +
                                    row._total,
                                0
                            ),

                        transactions:
                            rows.length,

                        rows
                    }
                );

            }


            // ============================================================
            // LOAD SALES
            // ============================================================

            function loadSales() {

                try {

                    clearError();


                    if (
                        unsubscribeSales
                    ) {

                        unsubscribeSales();

                        unsubscribeSales =
                            null;

                    }


                    salesElement.textContent =
                        "Loading...";


                    transactionsElement.textContent =
                        "...";


                    itemsElement.textContent =
                        "...";


                    averageElement.textContent =
                        "Loading...";


                    if (
                        totalCostElement
                    ) {

                        totalCostElement.textContent =
                            "Loading...";

                    }


                    if (
                        grossProfitElement
                    ) {

                        grossProfitElement.textContent =
                            "Loading...";

                    }


                    if (
                        profitMarginElement
                    ) {

                        profitMarginElement.textContent =
                            "...";

                    }


                    paymentsElement.innerHTML =

                        '<div class="loading">' +
                        'Loading payment data...' +
                        '</div>';


                    productsElement.innerHTML = `

                        <tr>

                            <td colspan="6">

                                <div class="loading">
                                    Loading product data...
                                </div>

                            </td>

                        </tr>

                    `;


                    unsubscribeSales =

                        onSnapshot(

                            collection(
                                db,
                                "sales"
                            ),
                            { includeMetadataChanges: true },
                            snapshot => {

                                if (snapshot.metadata.fromCache) return;

                                allSales =

                                    snapshot.docs

                                        .map(
                                            firestoreDoc => {

                                                const data =
                                                    firestoreDoc.data();


                                                const date =
                                                    getSaleDate(
                                                        data
                                                    );


                                                const total =
                                                    getTotal(
                                                        data
                                                    );


                                                return {

                                                    ...data,

                                                    id:
                                                        firestoreDoc.id,

                                                    _date:
                                                        date,

                                                    _total:
                                                        total

                                                };

                                            }
                                        );


                                console.log(
                                    "[Reports] Sales loaded:",
                                    allSales.length
                                );


                                // Show every loaded sale
                                // in console for debugging.

                                console.table(

                                    allSales.map(
                                        sale => ({

                                            id:
                                                sale.id,

                                            date:
                                                sale._date,

                                            total:
                                                sale._total,

                                            status:
                                                sale.status,

                                            paymentMethod:
                                                sale.paymentMethod,

                                            paymentStatus:
                                                sale.paymentStatus

                                        })
                                    )

                                );

                                if (unsubscribeSales) {
                                    unsubscribeSales();
                                    unsubscribeSales = null;
                                }

                                render();

                            },

                            error => {

                                console.error(
                                    "[Reports] Firebase error:",
                                    error
                                );


                                salesElement.textContent =
                                    "₱0.00";


                                transactionsElement.textContent =
                                    "0";


                                itemsElement.textContent =
                                    "0";


                                averageElement.textContent =
                                    "₱0.00";


                                if (
                                    totalCostElement
                                ) {

                                    totalCostElement.textContent =
                                        "₱0.00";

                                }


                                if (
                                    grossProfitElement
                                ) {

                                    grossProfitElement.textContent =
                                        "₱0.00";

                                }


                                if (
                                    profitMarginElement
                                ) {

                                    profitMarginElement.textContent =
                                        "0.00%";

                                }


                                paymentsElement.innerHTML =

                                    '<div class="empty">' +
                                    'Unable to load payment data.' +
                                    '</div>';


                                productsElement.innerHTML = `

                                    <tr>

                                        <td colspan="6">

                                            <div class="empty">
                                                Unable to load product data.
                                            </div>

                                        </td>

                                    </tr>

                                `;


                                if (
                                    error.code ===
                                    "permission-denied"
                                ) {

                                    showError(

                                        "Unable to load reports",

                                        "Firebase permissions do not allow reading the sales collection."

                                    );

                                } else {

                                    showError(

                                        "Unable to load reports",

                                        error.message ||
                                        "Unable to connect to Firebase."

                                    );

                                }

                            }

                        );

                }

                catch (
                    error
                ) {

                    console.error(
                        "[Reports] Failed to load:",
                        error
                    );


                    showError(

                        "Unable to load reports",

                        error.message ||
                        "Unable to connect to Firebase."

                    );

                }

            }



            // ============================================================
            // LOAD CASH FLOW
            // ============================================================

            function loadCashFlows() {
                try {
                    if (unsubscribeCashFlows) {
                        unsubscribeCashFlows();
                        unsubscribeCashFlows = null;
                    }

                    unsubscribeCashFlows = onSnapshot(
                        collection(db, "cashFlow"),
                        { includeMetadataChanges: true },
                        snapshot => {
                            if (snapshot.metadata.fromCache) return;
                            allCashFlows = snapshot.docs.map(firestoreDoc => {
                                const data = firestoreDoc.data();
                                return {
                                    ...data,
                                    id: firestoreDoc.id,
                                    _date: getTimestamp(data)
                                };
                            });

                            console.log(
                                "[Reports] Cash flow loaded:",
                                allCashFlows.length
                            );

                            if (unsubscribeCashFlows) {
                                unsubscribeCashFlows();
                                unsubscribeCashFlows = null;
                            }

                            render();
                        },
                        error => {
                            console.error(
                                "[Reports] Cash-flow Firebase error:",
                                error
                            );

                            allCashFlows = [];

                            if (cashFlowStatusElement) {
                                cashFlowStatusElement.textContent =
                                    "Cash-flow data unavailable";
                            }

                            render();
                        }
                    );
                } catch (error) {
                    console.error(
                        "[Reports] Failed to load cash flow:",
                        error
                    );

                    allCashFlows = [];
                    render();
                }
            }


            // ============================================================
            // CSV EXPORT
            // ============================================================

            function exportCSV() {

                const rows =
                    filterSales();


                if (
                    !rows.length
                ) {

                    alert(
                        "There is no sales data to export for the selected period."
                    );

                    return;

                }


                const lines = [];


                // HEADER

                lines.push(

                    [

                        "Date",
                        "Transaction ID",
                        "Payment Method",
                        "Cash",
                        "GCash",
                        "BDO",
                        "BIBO",
                        "BPI",
                        "Total Sales",
                        "Total Cost",
                        "Gross Profit",
                        "Profit Margin",
                        "Items"

                    ]

                        .map(csv)
                        .join(",")

                );


                // DATA

                rows.forEach(
                    row => {

                        const date =
                            row._date

                                ? row._date.toLocaleString(
                                    "en-PH"
                                )

                                : "";


                        const breakdown =
                            getPaymentBreakdown(
                                row
                            );


                        const payment =
                            getPaymentLabel(
                                row
                            );


                        const items =
                            getItems(
                                row
                            );


                        const itemCount =

                            items.length

                                ? items.reduce(

                                    (
                                        total,
                                        item
                                    ) =>

                                        total +
                                        getQuantity(item),

                                    0

                                )

                                : number(

                                    row.itemCount ||
                                    row.itemsCount ||
                                    row.quantity ||
                                    1

                                );


                        const total =
                            row._total;


                        const cost =
                            getTotalCost(
                                row
                            );


                        const profit =
                            getGrossProfit(
                                row
                            );


                        const margin =
                            total > 0

                                ? (
                                    profit /
                                    total
                                ) * 100

                                : 0;


                        lines.push(

                            [

                                date,

                                row.id,

                                payment,

                                breakdown.Cash,

                                breakdown.GCash,

                                breakdown.BDO,

                                breakdown.BIBO,

                                breakdown.BPI,

                                total,

                                cost,

                                profit,

                                `${margin.toFixed(2)}%`,

                                itemCount

                            ]

                                .map(csv)
                                .join(",")

                        );

                    }
                );


                // SUMMARY

                const totalSales =
                    rows.reduce(

                        (sum, row) =>
                            sum +
                            row._total,

                        0

                    );


                const totalCost =
                    rows.reduce(

                        (sum, row) =>
                            sum +
                            getTotalCost(row),

                        0

                    );


                const totalProfit =
                    rows.reduce(

                        (sum, row) =>
                            sum +
                            getGrossProfit(row),

                        0

                    );


                lines.push("");


                lines.push(
                    csv("SUMMARY")
                );


                lines.push(

                    [
                        "Total Sales",
                        totalSales
                    ]

                        .map(csv)
                        .join(",")

                );


                lines.push(

                    [
                        "Total Cost",
                        totalCost
                    ]

                        .map(csv)
                        .join(",")

                );


                lines.push(

                    [
                        "Gross Profit",
                        totalProfit
                    ]

                        .map(csv)
                        .join(",")

                );


                lines.push(

                    [
                        "Profit Margin",
                        totalSales > 0
                            ? `${(
                                totalProfit /
                                totalSales
                            * 100
                            ).toFixed(2)}%`
                            : "0.00%"
                    ]

                        .map(csv)
                        .join(",")

                );


                lines.push(

                    [
                        "Transactions",
                        rows.length
                    ]

                        .map(csv)
                        .join(",")

                );


                // PAYMENT SUMMARY

                const paymentTotals = {

                    Cash: 0,
                    GCash: 0,
                    BDO: 0,
                    BIBO: 0,
                    BPI: 0

                };


                rows.forEach(
                    row => {

                        const breakdown =
                            getPaymentBreakdown(
                                row
                            );


                        PAYMENT_METHODS.forEach(
                            method => {

                                paymentTotals[method] +=
                                    breakdown[method];

                            }
                        );

                    }
                );


                lines.push("");


                lines.push(
                    csv("PAYMENT METHODS")
                );


                PAYMENT_METHODS.forEach(
                    method => {

                        lines.push(

                            [

                                method,
                                paymentTotals[method]

                            ]

                                .map(csv)
                                .join(",")

                        );

                    }
                );


                // CREATE CSV

                const blob =
                    new Blob(

                        [

                            "\ufeff" +
                            lines.join("\n")

                        ],

                        {
                            type:
                                "text/csv;charset=utf-8;"
                        }

                    );


                const url =
                    URL.createObjectURL(
                        blob
                    );


                const link =
                    document.createElement(
                        "a"
                    );


                link.href =
                    url;


                link.download =
                    `stockmaster-report-${new Date()
                        .toISOString()
                        .slice(0, 10)
                    }.csv`;


                document.body.appendChild(
                    link
                );


                link.click();


                link.remove();


                URL.revokeObjectURL(
                    url
                );

            }


            // ============================================================
            // CSV ESCAPE
            // ============================================================

            function csv(value) {

                const text =
                    String(
                        value ?? ""
                    );


                return `"${text.replace(
                    /"/g,
                    '""'
                )}"`;

            }


            // ============================================================
            // HTML ESCAPE
            // ============================================================

            function escapeHtml(value) {

                return String(
                    value ?? ""
                )

                    .replace(
                        /[&<>"']/g,
                        char => ({

                            "&":
                                "&amp;",

                            "<":
                                "&lt;",

                            ">":
                                "&gt;",

                            '"':
                                "&quot;",

                            "'":
                                "&#039;"

                        }[char])
                    );

            }


            // ============================================================
            // SIDEBAR
            // ============================================================

            async function loadSidebar() {

                try {

                    const response =
                        await fetch(
                            "sidebar.html"
                        );


                    if (
                        !response.ok
                    ) {

                        throw new Error(
                            "Unable to load sidebar."
                        );

                    }


                    const container =
                        document.getElementById(
                            "sidebar-container"
                        );


                    if (
                        !container
                    ) {

                        return;

                    }


                    container.innerHTML =
                        await response.text();


                    const script =
                        document.createElement(
                            "script"
                        );


                    script.src =
                        "sidebar.js";


                    document.body.appendChild(
                        script
                    );

                }

                catch (
                    error
                ) {

                    console.error(
                        "Sidebar error:",
                        error
                    );

                }

            }


            // ============================================================
            // PROFILE
            // ============================================================

            function loadProfile() {

                const name =

                    sessionStorage.getItem(
                        "userName"
                    ) ||

                    localStorage.getItem(
                        "userName"
                    ) ||

                    "Administrator";


                if (
                    profileName
                ) {

                    profileName.textContent =
                        name;

                }


                const parts =
                    name
                        .trim()
                        .split(/\s+/);


                if (
                    profileAvatar
                ) {

                    profileAvatar.textContent =

                        parts.length > 1

                            ? (

                                parts[0][0] +

                                parts[
                                    parts.length - 1
                                ][0]

                            ).toUpperCase()

                            : name
                                .substring(
                                    0,
                                    2
                                )
                                .toUpperCase();

                }

            }


            // ============================================================
            // EVENTS
            // ============================================================

            if (period) {

                period.addEventListener("change", () => {

                    transactionPage = 1;
                    productPage = 1;

                    if (period.value !== "custom") {
                        if (fromDate) fromDate.value = "";
                        if (toDate) toDate.value = "";
                    }

                    render();
                });

            }

            if (fromDate) {
                fromDate.addEventListener("change", () => {
                    transactionPage = 1;
                    productPage = 1;
                    if (period) period.value = "custom";
                    render();
                });
            }

            if (toDate) {
                toDate.addEventListener("change", () => {
                    transactionPage = 1;
                    productPage = 1;
                    if (period) period.value = "custom";
                    render();
                });
            }


            if (
                reset
            ) {

                reset.addEventListener(
                    "click",
                    () => {

                        period.value = "week";

                        transactionPage = 1;
                        productPage = 1;

                        if (fromDate) fromDate.value = "";
                        if (toDate) toDate.value = "";

                        render();

                    }
                );

            }


            if (
                exportReport
            ) {

                exportReport.addEventListener(
                    "click",
                    exportCSV
                );

            }


            // ============================================================
            // START
            // ============================================================

            loadProfile();

            loadSidebar();

            document.getElementById("refreshReport")?.addEventListener("click", () => {
                loadSales();
                loadCashFlows();
            });

            loadSales();

            loadCashFlows();
