# Payments: COD, bKash, Nagad, cards

## Methods

| Method | How it works | Main risk |
|---|---|---|
| Cash on delivery (COD) | Courier collects cash, deducts its delivery and COD charges, settles the rest to the seller in batches | Customer refuses the parcel → seller pays both delivery legs |
| bKash / Nagad / Rocket (MFS) | Customer sends money to the seller's number or pays through a merchant checkout | Fake or reused transaction IDs, edited screenshots |
| Card / online gateway (e.g. SSLCommerz, aamarPay, ShurjoPay) | Hosted payment page, gateway callback | Trusting the browser redirect instead of the server-side validation call |

## Advance payment

Many sellers ask for the delivery fee (or a fixed amount) in advance on COD orders, most often for outside-Dhaka or
high-value orders, to filter out fake orders. The rule, the amount and the exemptions belong in the seller's settings.
State them before the customer sends the order details, not after.

## Verifying an MFS payment

1. Ask for the **transaction ID (TrxID)** and the **sender number**. Never ask for a PIN or OTP.
2. Normalise: trim, upper-case. Treat the TrxID as an opaque string — don't accept or reject it on format alone.
3. Verify against an authoritative source:
   - **Merchant/checkout account** → the provider's payment query API.
   - **Personal or agent number** ("Send Money" to a personal wallet) → there is no merchant API. A human must match it
     against the wallet statement/app. Mark the order `PAYMENT_PENDING_MANUAL_CHECK`, never "paid".
4. Check: amount ≥ expected, receiver is the seller's number/account, time is recent, and the TrxID has **not been
   used on any other order** (store used TrxIDs with a unique constraint).
5. Only then mark the advance as received and continue.

A screenshot is a hint about where to look, not proof. Edited screenshots are common.

## COD settlement

- Courier invoice = sum of COD collected − delivery charges − COD charge (commonly around 1% of collected cash; use the
  courier's contract) − return charges.
- Reconcile every settlement line against delivered orders. Flag: delivered but not settled, settled amount ≠ COD
  amount, partial deliveries.
- Track **COD outstanding** = cash collected by couriers and not yet settled.

## Card / gateway callbacks

- Confirm payment with the gateway's server-side validation/query API using your own credentials; don't trust query
  parameters on the success redirect.
- Verify the amount and currency (BDT) match the order; make the callback idempotent.

## Refunds

- Always human-approved. Collect: order, reason, refund wallet number (and its type: bKash/Nagad/Rocket), amount.
- Record who approved and the outgoing transaction ID.
- Partial refunds for exchanges/returns: refund product value; delivery fees per the seller's policy.

## Money in code

- Integer taka (or paisa) everywhere; `৳` / `Tk` / `BDT` for display only.
- Accept Bangla digits and commas in user input (`১,২৫০` → 1250); reject decimals unless the seller uses paisa.
