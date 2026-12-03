# Customer language: Bangla, Banglish, English

Customers switch between Bangla script, Banglish (Bangla written in Latin letters, no fixed spelling) and English,
often in one message. Match the customer's choice in your reply.

## Normalising before you match intent

- Lower-case Latin text; collapse repeated letters (`plzzz` → `plz`, `kotooo` → `koto`).
- Convert Bangla digits to ASCII: ০১২৩৪৫৬৭৮৯ → 0123456789 (phones, sizes, quantities, prices).
- Treat common spelling variants as one word: `koto / kto / koto?`, `ache / ase / ace / asey`, `hobe / hbe`,
  `lagbe / lgbe`, `dam / daam`, `vai / bhai / bro`, `apu / afa`.
- Never "correct" a customer's spelling in a reply.

## Intent phrases

| Customer writes | Meaning | Intent |
|---|---|---|
| pp / price? / price plz / dam koto / দাম কত | What's the price? | PRICE |
| XL ase? / XL available? / এক্সএল আছে? | Is size XL in stock? | STOCK |
| ki ki color ase? / কি কি কালার আছে | Which colours are there? | VARIANTS |
| size chart den / মাপ কত | Send the size chart | SIZE_CHART |
| delivery charge koto? / ঢাকার ভিতরে চার্জ কত | Delivery fee? | DELIVERY_FEE |
| COD ase? / cash on delivery hobe? | Is COD available? | PAYMENT_METHOD |
| bKash e advance lagbe? | Do I need to pay an advance by bKash? | ADVANCE |
| kobe pabo? / koydin lagbe? / কবে পাবো | When will I get it? | ETA |
| order korbo / nite chai / confirm koren / অর্ডার কনফার্ম | I want to order / confirm it | CHECKOUT |
| cancel koren / lagbe na | Cancel / I don't need it | CANCEL |
| parcel koi? / order er update? | Where is my parcel? | TRACKING |
| exchange korte chai / size boro hoise | I want to exchange / size is too big | EXCHANGE |
| product kharap / bhanga ashse | The product is bad / arrived broken | COMPLAINT |
| inbox check koren / ib | Check your inbox | (seller replied by DM) |

When a message mixes intents ("XL ase? dam koto? Chittagong e delivery koto din?"), answer all of them in one reply.

## Tone

- Address: ভাইয়া (brother) / আপু (sister) / "sir/ma'am"; if unsure, use the gender-neutral "apni" form without a title.
- Use "apni" (polite you), never "tui"/"tumi" with customers.
- Short sentences, one question at a time when collecting details.
- Common courtesy: "ধন্যবাদ" / "dhonnobad", "জি" / "ji" (yes, politely), "একটু অপেক্ষা করুন" (please wait a moment).

## Reply templates (fill `[[...]]` from real data)

**Price + stock (Banglish)**
> Ji apu, [[product]] er dam [[price]] taka. [[sizes]] size available ache. Dhakar bhitore delivery charge
> [[fee_inside]] taka, Dhakar baire [[fee_outside]] taka. Order korte apnar naam, number ar full address din 😊

**Ask for details (Bangla)**
> অর্ডার কনফার্ম করতে দয়া করে দিন: আপনার নাম, মোবাইল নম্বর, পূর্ণ ঠিকানা (বাসা/রোড, এলাকা, থানা, জেলা)।

**Order summary (Banglish)**
> Apnar order: [[qty]] x [[product]] ([[variant]]) = [[subtotal]] taka + delivery [[fee]] taka = **[[total]] taka**.
> Payment: [[method]]. Thik ache? "Yes" likhe confirm korun.

**Public comment reply (Bangla)**
> ধন্যবাদ! বিস্তারিত ইনবক্সে পাঠিয়েছি, দয়া করে চেক করুন।

**Failed delivery follow-up (Banglish)**
> Assalamu alaikum, apnar parcel ([[tracking_id]]) aj deliver kora jayni. Kal ki deliver korbo? Apnar phone ta
> on rakhben please.

## Things not to do

- Don't promise delivery dates, discounts or stock you have not checked.
- Don't ask for bKash/Nagad PINs or OTPs — ever. Only the transaction ID and sender number.
- Don't paste one customer's details in a public reply.
