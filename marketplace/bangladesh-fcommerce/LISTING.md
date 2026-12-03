# Agensi listing: Bangladesh F-Commerce Expert

Copy each block into the matching field of the Agensi upload form. Upload `bangladesh-fcommerce.zip` (it contains
`SKILL.md` at the root plus `references/`).

---

## Step 2: Skill details

**Skill Name** (31/60)

```
Bangladesh F-Commerce Expert
```

**Summary**

```
Run and build Bangladeshi social commerce: Banglish chats, COD, bKash/Nagad, couriers and fewer returned parcels.
```

**Full Description**

```markdown
Selling in Bangladesh doesn't work like a Shopify checkout. Orders arrive as "pp?" comments and Banglish Messenger
chats, most are paid in cash on delivery, payments come in as bKash/Nagad transaction IDs, and every refused parcel
costs you two delivery charges.

Generic AI agents get this wrong: they invent delivery fees, accept payment screenshots as proof, book couriers with
"Address: Chittagong", and reply in stiff English to customers writing "XL ase? dam koto?".

**This skill gives your agent the working rules of Bangladeshi F-commerce**, so it can:

- **Understand and answer customers** in Bangla, Banglish or English: intent table for common phrases
  ("dam koto", "COD hobe?", "kobe pabo?"), tone rules (ভাইয়া/আপু, "apni"), and ready reply templates.
- **Take orders that actually get delivered**: confirmation checklist, Bangladeshi mobile number validation
  (+880 / 880 / Bangla digits → 01XXXXXXXXX), address completeness scoring, 64-district spelling variants
  (Comilla → Cumilla, Chittagong → Chattogram...).
- **Handle payments safely**: COD settlement reconciliation, advance-payment rules, bKash/Nagad TrxID verification
  (one TrxID per order, screenshots are never proof, personal-number payments need a manual check).
- **Work with couriers**: inside/sub/outside-Dhaka zones, status mapping for Steadfast, Pathao, RedX, Paperfly and
  eCourier, failed-delivery follow-up.
- **Cut RTO (returned parcels)**: pre-dispatch risk checks, duplicate-order detection, and how to measure RTO rate properly.
- **Write the code**: TypeScript helpers (phone normaliser, taka parser, order total), an order state machine, order
  data shape and the tests worth writing.

The rules come from building a multi-channel commerce platform for Bangladeshi sellers.

**It never makes up commercial facts.** Prices, stock and fees come from your catalog and settings; anything
missing is marked `[[to fill]]` instead of guessed.

**Good for:** F-commerce sellers and their VAs, developers building order bots or shop backends for Bangladesh,
agencies running Facebook/WhatsApp shops, and anyone reviewing an existing checkout for return-rate leaks.
```

---

## Step 3: Demo

**The request (what the buyer types)**

```markdown
I sell women's clothing on Facebook. Turn this Messenger chat into an order and draft my reply.

My settings: Kurti K-114 is 1,250 taka, XL in stock (3 left). Delivery: 70 taka inside Dhaka, 130 outside,
outside Dhaka delivery takes 2-4 days. Outside Dhaka COD orders must pay the delivery charge in advance by bKash.

Chat:
> apu ei kurti ta XL ase? dam koto
> amr nam Nusrat Jahan, number ০১৮১২-৩৪৫৬৭৮
> address Comilla
> COD hobe? kal ke pabo?
```

**The result (what your agent delivers)**

````markdown
## Summary
Extracted a draft order for 1 × Kurti K-114 (XL). It is **not ready to book**: the address only names a district,
and your outside-Dhaka advance (130 taka) hasn't been paid. One "tomorrow" delivery request can't be promised.

## Extracted order (draft)

| Field | Value | Status |
|---|---|---|
| Product | Kurti K-114, XL × 1 | ✅ In stock (3) |
| Price | 1,250 taka | ✅ From your settings |
| Name | Nusrat Jahan | ✅ |
| Phone | `01812345678` (Robi prefix; from Bangla digits) | ✅ Valid mobile |
| District | Cumilla (written "Comilla") | ✅ Normalised |
| Address | — | ❌ Missing house/road, area, thana |
| Zone / fee | Outside Dhaka / 130 taka | ✅ From your settings |
| **Total** | **1,380 taka** (1,250 + 130) | |
| Payment | COD with 130 taka bKash advance | ⏳ Advance pending |

## Issues to resolve before booking

| # | Issue | Risk | Action |
|---|---|---|---|
| 1 | Address is only "Comilla" | Courier can't route it; likely return | Ask for house/road, area, thana/upazila |
| 2 | Advance not paid | Your rule for outside-Dhaka COD | Ask for 130 taka by bKash, then verify the TrxID in your bKash statement before confirming |
| 3 | Customer asked for delivery "tomorrow" | Promise you can't keep → refusal at door | Give your 2–4 day window |

## Reply to send (Banglish, matching the customer)

> Ji apu, Kurti K-114 er XL size available ache 😊 Dam 1,250 taka.
> Cumilla te delivery charge 130 taka, total **1,380 taka**. Cash on delivery hobe, tobe Dhakar baire order confirm
> korte delivery charge 130 taka advance bKash korte hobe: [[your bKash merchant number]].
> Delivery te 2–4 din lagbe, tai kal pawa jabe na, dukkhito apu.
> Order confirm korte please din:
> 1. Full address (basha/road, area, thana)
> 2. bKash er TrxID ar je number theke pathiyechen
> Dhonnobad! 🌸

## Order record (when confirmed)

```json
{
  "customerName": "Nusrat Jahan",
  "phone": "01812345678",
  "address": { "line": "[[house/road]]", "area": "[[area]]", "thana": "[[thana]]", "district": "Cumilla", "division": "Chattogram" },
  "zone": "OUTSIDE_DHAKA",
  "lines": [{ "sku": "K-114", "variant": "XL", "qty": 1, "unitPrice": 1250 }],
  "deliveryFee": 130,
  "discount": 0,
  "total": 1380,
  "paymentMethod": "COD",
  "advance": { "amount": 130, "trxId": "[[pending]]", "verifiedBy": "MANUAL" },
  "status": "PENDING_CONFIRMATION"
}
```

**Next steps**
- Send the reply above.
- When she sends the TrxID, check it against your bKash statement (amount 130, your number, not used on another order).
- Once the address and advance are in, read the order back to her and book the courier. COD to collect: 1,250 taka.
````

---

## Step 4: Compatibility note

```
Works with any SKILL.md agent (Claude Code, Cursor, Codex CLI, Copilot, Gemini CLI). No runtime, API keys or MCP servers needed. Code examples are TypeScript but the rules are language-agnostic.
```

---

## Step 5: Pricing

- **Model:** One-time
- **Suggested price:** $9 (the niche has no direct competition on Agensi; most paid skills there sit at $5–$20)

---

## Tags, categories, use cases

- **Categories:** E-commerce; Business & Operations
- **Tags:** bangladesh, f-commerce, facebook-commerce, whatsapp-commerce, cod, cash-on-delivery, bkash, nagad,
  courier, steadfast, pathao, redx, bangla, banglish, order-management, rto, chatbot
- **Use cases:**
  - Turn Messenger/WhatsApp chats into confirmed orders
  - Draft customer replies in Bangla or Banglish
  - Verify bKash/Nagad advance payments safely
  - Reduce returned (RTO) parcels on COD orders
  - Build or review an order bot or shop backend for Bangladesh

---

## Permissions

- **Tools used:** Read Files, Write Files (only when the buyer asks for code). No Terminal, Browser, Network or
  Environment Variables.
- **Required tools & software:** none
- **Needs access to:** none
- **File scopes:** leave empty (the skill only reads its own `references/` files)
- **Notes:**

```
Read-only knowledge skill. It reads its own reference files and, if you ask it to write code, edits files in your project. It never calls payment, courier or messaging APIs itself.
```

---

## FAQ

**Does it connect to bKash, Nagad or a courier API?**
No. It teaches your agent the rules and gives code patterns. Connect your own integrations; the skill tells your agent
how to use them safely.

**Will it use the delivery fees in the examples?**
No. Fees in the skill are labelled market examples. Your agent uses the prices and fees you give it and marks
anything missing as `[[to fill]]`.

**Can it reply in Bangla script?**
Yes. It replies in whatever the customer used: Bangla, Banglish or English.

**I'm a seller, not a developer. Is it useful?**
Yes. Paste a chat and your prices, and it extracts the order, flags problems and drafts the reply. The code sections
are only used if you ask for code.

**Is customer data sent anywhere?**
The skill itself sends nothing anywhere. It also tells your agent to mask phone numbers and addresses in logs and exports.

---

## Still to do (not part of the form)

- Logo: `logo.png` (512×512) for the "Skill logo" field; `logo.svg` is the editable source.
- Screenshots / demo video: optional. A screen recording of the demo above in Claude Code is the easiest one to make.
