# Getting paid: what you need before Pro can cost money

Meridian's paid plans are built. They stay off until money can land somewhere.
Stripe (the card payments company Meridian uses) pays out to a **bank account in
your name**. So the order is:

## 1. A bank account (free, from your phone)
Online banks you can usually open in the app, with an ID and a selfie:

| Bank | Good for |
|---|---|
| **bunq** | Dutch bank, real Dutch IBAN, opens in the app |
| **Revolut** | Free plan, works across Europe |
| **Wise** | Free account, good if you get paid in several currencies |

Check on their site before you start:
- the **minimum age** (often 18; some offer accounts for younger people linked to a parent),
- that they accept **your country** and your ID,
- whether the **free plan** allows receiving money from Stripe (usually yes).

## 2. Register as a business (check your country's rules)
Selling a subscription is running a business. In many countries you need to register as a
sole trader and charge VAT. In the Netherlands that's the KvK (around €80, one time).
Search "[your country] register sole trader" or ask an accountant once. This also gives
you the business name and address that the Terms and Privacy pages need.

## 3. Stripe (free account)
1. Sign up at stripe.com with the bank account from step 1.
2. Stripe asks for your ID and business details.
3. Copy two keys into Vercel (Project → Settings → Environment Variables):
   - `STRIPE_SECRET_KEY`: Stripe → Developers → API keys → Secret key
   - `SUPABASE_SECRET_KEY`: Supabase → Project Settings → API Keys → secret key
4. Tell Claude. Claude switches early access off and paid plans on.
   Everyone already using Meridian keeps it free for 30 more days, as the Terms promise.

## 4. Vercel Pro (when you start charging)
Vercel's free plan is for non-commercial use. Once Meridian earns money, move to Vercel
Pro (about $20/month). With 2 Pro customers that's paid for.

## Until then
You can already charge a business by hand: send them a Meridian invoice, paid by bank
transfer, once you have the bank account.
