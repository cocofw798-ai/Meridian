# Meridian launch plan: first 10 paying customers

The goal is not a nice website. The goal is **10 businesses paying every month**.
Everything below is designed to be done from a phone, with almost no money.

---

## 1. Pick one kind of customer first

Don't sell to "small businesses". Sell to **one trade in your own area**, for example:

- painters and decorators
- renovation / kitchen / bathroom fitters
- cleaning companies
- gardeners and landscapers
- handymen / installers (electricians, plumbers)

Why: they all get inquiries by phone/WhatsApp/Instagram, send quotes, then chase payments.
That is exactly what Meridian does today. Once 2–3 of them use it, you can say
"other painters in [your city] use this", which sells better than any feature.

**Pick one this week.** Write it here: `__________________`

---

## 2. The offer

Suggested starting price (you decide):

| | |
|---|---|
| **Founding customer price** | **€19 / month per business**, locked in for life |
| First month | free, no card needed |
| Setup | you set it up with them (10 minutes on their phone) |

Why this works:
- €19 is less than one hour of their work. One extra job won pays for a year.
- "Locked for life" rewards early customers and creates urgency ("only for the first 20").
- Setting it up for them removes the biggest reason people don't start.

Later, normal price can be €29–39/month. Check 2–3 competitors' pricing pages before deciding.

---

## 3. How to get the first 10 (30 days)

### Week 1: list and contact 50 businesses
1. Open Google Maps, search "[trade] [your city]". Write down 50 businesses with a phone number or Instagram.
2. **Use Meridian itself to track them**: create an organization called "Meridian sales",
   add each business as a **lead**. Move them through New → Contacted → Quoted → Won.
   (You'll learn the product better than anyone, and you can show it to them.)
3. Send 10 messages per day (script below).

### Week 2–3: show it
- Meet or video-call anyone who replies. Show it **on your phone**.
- Before the demo, open Meridian, create a fresh organization and tap
  **Add example data** on the Overview. The app is instantly full of real-looking
  leads, quotes and an invoice. Remove it afterwards with one tap.
- Show the 3 moments that matter:
  1. a customer fills in their inquiry form → lead appears;
  2. you build a quote in a minute and send it by WhatsApp;
  3. the customer taps **Accept** on their phone → it shows as won.

### Week 4: close and follow up
- Offer the founding price, set it up together right there.
- Anyone who said "maybe": follow up after 3 days, then after a week. Most sales happen on the 2nd–4th follow-up.

---

## 4. Scripts (copy and adapt)

**First message (WhatsApp / Instagram DM)**
> Hi [name], I saw your work on [Google/Instagram], looks great.
> Quick question: how do you keep track of quote requests and who still has to pay?
> I'm building a simple app for [painters] in [city] that turns inquiries into quotes
> the customer can accept on their phone. Could I show you in 5 minutes? It's free to try.

**Follow-up (3 days later)**
> Hi [name], just checking if you saw my message. Happy to show you on a quick call or drop by,
> takes 5 minutes. No pressure at all.

**In person (30 seconds)**
> You know when someone asks for a price on WhatsApp and it gets lost, or you forget to follow up?
> This puts every request in one list, you send a proper quote in a minute, and they accept it with one tap.
> Then you send the invoice from the same place. First month is free, I'll set it up for you now.

**Questions to ask in every conversation** (write the answers down as notes on the lead):
- How do you get new jobs now? How do you send quotes now?
- What's the most annoying part of your week?
- How many quotes do you send per month? How many become jobs?
- What would make this a no-brainer for you?

Their answers tell us what to build next. **Send them to Claude** and we'll build it.

---

## 5. Money

Monthly costs once you have paying customers (approximate, check current prices):

| Item | Cost | When |
|---|---|---|
| Domain name | ~€1/month (≈ €10–15/year) | before launch |
| Email sending (free tier) | €0 | before launch |
| Vercel Pro (hosting, needed for commercial use) | ~$20/month | when you start charging |
| Supabase Pro (backups, no pausing) | ~$25/month | at ~5 paying customers |
| Card payments (Stripe) | small % per payment | when billing goes live |

**Break-even: about 3 customers at €19/month.** Everything after that is profit.
10 customers ≈ €190/month; 50 customers ≈ €950/month.

**Until online billing is built:** invoice your founding customers with Meridian's own
invoices (Invoices → New invoice), paid by bank transfer. It works today.

---

## 6. What still has to happen before charging

| Task | Who | Status |
|---|---|---|
| Buy a domain | You | waiting for money |
| Email sending (signup emails) with that domain | You + Claude | after domain |
| Privacy policy + terms | Claude (needs: business name, country, contact email) | waiting for details |
| Online subscription billing (Stripe) | Claude (needs: a free Stripe account) | not started |
| Register as a business / tax number if your country requires it | You | check locally |

---

## 7. Numbers to watch every week

1. Businesses contacted
2. Demos given
3. Free trials started
4. Paying customers
5. Customers who stopped (and **why**)

If demos don't turn into trials: the pitch or the product is wrong; tell Claude what they said.
If trials don't turn into payments: they didn't get value; call them and ask why.
