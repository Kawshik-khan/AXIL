# Delivery: zones, fees, couriers, returns

## Zones and fees

Pricing is almost always split into **inside Dhaka** and **outside Dhaka**, often with a third **sub-Dhaka / suburb**
zone (parts of Dhaka district, Gazipur, Narayanganj, Savar, Keraniganj) depending on the courier.

Market examples, for orientation only — always read the seller's configured fees:

| Zone | Typical fee | Typical time |
|---|---|---|
| Inside Dhaka | ~৳60–80 | 1–2 days |
| Sub-Dhaka | ~৳100 | 2–3 days |
| Outside Dhaka | ~৳120–150 | 2–5 days |

Weight surcharges usually apply per extra kg; fragile and liquid items may need special handling. Free-delivery
thresholds are a seller setting.

## Couriers

Common merchant couriers: **Steadfast**, **Pathao**, **RedX**, **Paperfly**, **eCourier**. **Sundarban** and **SA
Paribahan** are traditional branch-to-branch couriers (customer collects from a branch; often used for outside-Dhaka
prepaid orders).

Each courier has its own API, area/zone list, status names and settlement report. Keep a per-courier adapter and map
statuses to one internal set:

| Internal status | Typical courier wording |
|---|---|
| `BOOKED` | pending, order placed, created |
| `PICKED_UP` | picked, received at hub |
| `IN_TRANSIT` | in transit, at sorting, sent to destination hub |
| `OUT_FOR_DELIVERY` | assigned to rider, out for delivery |
| `DELIVERED` | delivered |
| `PARTIAL_DELIVERED` | partial delivery (customer kept some items) |
| `DELIVERY_FAILED` | hold, customer unreachable, rescheduled |
| `RETURNING` / `RETURNED` | return in transit, returned to merchant |
| `CANCELLED` | cancelled before pickup |

Rules:
- Status updates from couriers move the order through your order state machine; they never write order status
  directly and never move a cancelled order to delivered.
- Verify courier webhooks (signature or shared secret, as the courier supports) before trusting them; poll as a fallback.
- Keep the consignment ID and the courier's raw status alongside the mapped one for disputes.

## RTO (return to origin)

A refused or undeliverable parcel costs the seller the outbound and return delivery charge, plus stock tied up for a
week or more. It is the main profit leak in COD commerce.

**Metric:** RTO rate = returned parcels ÷ shipped parcels, over a period, per courier, per zone, per product.

**Before dispatch:**
- Complete-address check and phone validation (see `customer-data.md`).
- Confirmation call/message for COD orders above a seller-set value, or for first-time customers.
- Advance payment for outside-Dhaka COD if the seller uses it.
- Check the number against your own history: previous refusals, many cancelled orders, several orders in 24h.
  Some couriers also expose a customer delivery-success ratio via their merchant tools; use it if the seller has access.
- Duplicate detection: same number + same product within 24h → confirm before booking twice.

**After a failed attempt:**
- Contact the customer the same day (call or message) and agree a new time before the courier marks the parcel for return.
- Record the refusal reason (changed mind, price, delay, wrong item, unreachable) — it tells you what to fix.

## Customer-facing tracking

Translate courier statuses into plain language in the customer's language, give the tracking ID and the courier's
public tracking link if it has one, and never promise a delivery date the courier hasn't given.
