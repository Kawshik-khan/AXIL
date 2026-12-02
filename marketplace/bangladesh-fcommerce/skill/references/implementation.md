# Implementation helpers

Language-agnostic rules, with TypeScript examples. Port them to the project's language and validation library.

## Digits and phones

```ts
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/** Returns "01XXXXXXXXX" or null. Never guesses a missing digit. */
export function normalizeBdMobile(input: string): string | null {
  let digits = toAsciiDigits(input).replace(/\D/g, "");
  if (digits.startsWith("00880")) digits = digits.slice(4);
  else if (digits.startsWith("880")) digits = digits.slice(3);
  if (digits.length === 10 && digits.startsWith("1")) digits = "0" + digits;
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

export function maskBdMobile(phone: string): string {
  return phone.length === 11 ? `${phone.slice(0, 3)}•••••${phone.slice(8)}` : "•••";
}
```

## Money

```ts
/** Parses "১,২৫০", "1,250 tk", "৳1250" → 1250. Returns null for decimals or garbage. */
export function parseTaka(input: string): number | null {
  const s = toAsciiDigits(input).replace(/[,\s]|tk|taka|bdt|৳|টাকা/gi, "");
  return /^\d+$/.test(s) ? Number(s) : null;
}

export function orderTotal(lines: { unitPrice: number; qty: number }[], deliveryFee: number, discount = 0): number {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  return Math.max(0, subtotal + deliveryFee - discount);
}
```

## Order record (minimum)

```ts
type PaymentMethod = "COD" | "BKASH" | "NAGAD" | "ROCKET" | "CARD";
type DeliveryZone = "INSIDE_DHAKA" | "SUB_DHAKA" | "OUTSIDE_DHAKA";

interface Order {
  id: string;                    // random UUID, never sequential from the client
  orderNumber: string;           // human-friendly, generated race-safely server-side
  customerName: string;
  phone: string;                 // normalised 01XXXXXXXXX
  address: { line: string; area: string; thana: string; district: string; division: string };
  zone: DeliveryZone;            // derived from district + courier area list, not typed by the customer
  lines: { sku: string; variant: string; qty: number; unitPrice: number }[];
  deliveryFee: number;           // from seller settings at the time of order
  discount: number;
  total: number;                 // computed, never accepted from the client
  paymentMethod: PaymentMethod;
  advance?: { amount: number; trxId: string; senderNumber: string; verifiedBy: "API" | "MANUAL"; verifiedAt: string };
  status: OrderStatus;
  courier?: { name: string; consignmentId: string; rawStatus: string };
}
```

Make `advance.trxId` unique across all orders (database unique index), so a TrxID can't pay for two orders.

## Order states

```
PENDING_CONFIRMATION → CONFIRMED → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED
        │                  │          │         │              │
        └──────────────────┴──────────┴→ CANCELLED            └→ DELIVERY_FAILED → OUT_FOR_DELIVERY (retry)
                                                                                 → RETURNING → RETURNED
DELIVERED → PARTIALLY_RETURNED / RETURNED (after a return request is approved)
```

- One function owns transitions; everything else (UI, chatbot, courier webhook) asks it.
- `CANCELLED` and `RETURNED` are terminal. Cancelling after `SHIPPED` means asking the courier to return the parcel.
- Stock: reserve at `CONFIRMED`, commit at `SHIPPED`, release on `CANCELLED`; restock on `RETURNED` after inspection.
- Payment status is a separate field (`UNPAID`, `ADVANCE_PAID`, `PAID`, `COD_COLLECTED`, `COD_SETTLED`, `REFUNDED`).

## Tests worth writing

- `normalizeBdMobile("+880 1712-345678") === "01712345678"`; `"০১৭১২৩৪৫৬৭৮"` normalises; `"01212345678"` → null.
- The same TrxID on a second order is rejected.
- A courier "delivered" webhook for a cancelled order does not change its status.
- Delivery fee comes from settings: change the setting, the next order's fee changes.
- RTO rate over 1,000 orders uses all 1,000, not the newest page.
