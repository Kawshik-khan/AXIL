# Customer data: phones, names, addresses

## Mobile numbers

Valid Bangladeshi mobile: 11 digits, `01` then an operator digit `3`–`9`, then 8 digits → `01[3-9]\d{8}`.

| Prefix | Operator |
|---|---|
| 013, 017 | Grameenphone |
| 014, 019 | Banglalink |
| 015 | Teletalk |
| 016, 018 | Robi (016 was Airtel) |

Numbers can be ported between operators, so never use the prefix for anything but display.

Accept and normalise to `01XXXXXXXXX`:

| Input | Normalised |
|---|---|
| `+8801712345678` | `01712345678` |
| `8801712345678` | `01712345678` |
| `008801712345678` | `01712345678` |
| `01712-345678`, `017 1234 5678` | `01712345678` |
| `০১৭১২৩৪৫৬৭৮` (Bangla digits) | `01712345678` |
| `1712345678` (10 digits, missing 0) | `01712345678` |

Reject anything else and ask again; don't guess a missing digit. Store E.164 (`+8801712345678`) if your messaging
provider needs it, but match duplicates on the normalised form. Landlines (`02…` Dhaka etc.) can't receive SMS — ask
for a mobile.

## Names

Names may be in Bangla script, Latin, or both, and often include honorifics (Md., Mst., Mohammad, Sheikh). Don't
validate names beyond "not empty"; couriers print whatever you send.

## Addresses

A courier-ready address has:

1. **House / road / holding** or a clear **landmark** ("opposite X school")
2. **Area / village / union**
3. **Thana / upazila**
4. **District** (one of 64) — and the **division** (8) for routing

Score it before booking:

| Missing | Action |
|---|---|
| District | Block. Ask. Zone and fee depend on it |
| Thana/upazila | Block for outside-Dhaka; many couriers need it to route |
| House/road and landmark | Ask once; allow if the customer insists and the number is reachable |
| Only a city name ("Chittagong") | Block. Ask for the full address |

## District names and spelling variants

Several districts were officially respelled in 2018; customers use both. Map all of these to one canonical value:

| Canonical | Also written |
|---|---|
| Chattogram | Chittagong, Ctg, চট্টগ্রাম |
| Cumilla | Comilla, কুমিল্লা |
| Barishal | Barisal, বরিশাল |
| Jashore | Jessore, যশোর |
| Bogura | Bogra, বগুড়া |
| Cox's Bazar | Coxsbazar, Cox bazar, কক্সবাজার |
| Narayanganj | N.ganj, নারায়ণগঞ্জ |
| Mymensingh | Mymenshing, ময়মনসিংহ |

Divisions: Dhaka, Chattogram, Rajshahi, Khulna, Barishal, Sylhet, Rangpur, Mymensingh.

"Dhaka" in an address may mean Dhaka city or Dhaka district (which includes areas like Savar and Keraniganj). Many
couriers price parts of Dhaka district and nearby Gazipur/Narayanganj as a separate "sub-Dhaka" zone — follow the
seller's courier's area list rather than the district name alone.

## Privacy

- Mask in logs and exports: `017•••••678`, address truncated to area + district.
- Don't send customer details to any service the seller hasn't configured.
- Delete or anonymise on request; keep only what accounting and courier disputes need.
