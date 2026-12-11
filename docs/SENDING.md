# Sending email and text messages

Meridian can send quotes, invoices and reminders to customers itself, by
email and by text message. It is built and tested but **switched off** until
the settings below are added in Vercel (Project → Settings → Environment
Variables, then redeploy). Until then nothing changes for anyone: the
buttons and the reminder settings simply don't show.

The founder page (`/founder`) shows which parts are switched on.

## What it does

- **Send it from the app.** On a sent quote, a sent invoice and an issued
  credit note, "Email to …" and "Text message to …" buttons appear under the
  share buttons. The database picks the address from the document itself, so
  a message can only reach that document's customer.
- **Automatic reminders.** Owners switch them on in Settings → Automatic
  reminders. Once a day Meridian then sends:
  - overdue invoices: the day after the due date, then weekly, at most 3
    times, and never within 3 days of a reminder sent by hand;
  - quotes with no answer 3 days after sending (once, and not if the
    customer asked a question);
  - confirmed bookings: the day before.
- **Limits.** Each business sends at most 100 emails and 25 text messages a
  day, and the same document at most 3 times a day by hand.
- **Record.** Each quote and invoice shows what was sent, when, and whether
  it was delivered.

Messages go out in English, Dutch, German, French or Spanish: the business picks the language next to the Email and Text buttons (it starts on the language of its time zone), and automatic reminders use the time-zone language. The link opens the customer page in the same language. Replies to emails go to the business (its contact
email in Settings, or the owner's email).

## Email (Resend)

Free for up to 100 emails a day (3,000 a month). It needs a domain you own
(around €10 a year), because email services only send from addresses on a
domain you have verified.

1. Buy a domain (any registrar).
2. Make an account at resend.com, add the domain and copy the DNS records it
   shows into your domain's DNS settings. Wait until Resend says "Verified".
3. In Resend, create an API key with "Sending access".
4. In Vercel add:
   - `RESEND_API_KEY` = the key
   - `EMAIL_FROM` = an address on that domain, like `hello@yourdomain.com`

## Text messages (Twilio)

Each text costs a few cents and Twilio is prepaid, so it can never cost more
than the credit you put in.

1. Make an account at twilio.com and add credit.
2. Get a sending number, or a sender name where your country allows one.
3. In Vercel add:
   - `TWILIO_ACCOUNT_SID` (starts with AC) and `TWILIO_AUTH_TOKEN`
   - `TWILIO_FROM` = the number (like `+3197012345678`) or the sender name
   - `SMS_DEFAULT_COUNTRY` = your country's calling code without the plus
     (like `31`), so local numbers like `06 1234 5678` work

## The daily reminder job

Vercel runs `/api/cron/reminders` every day at 08:00 UTC (see `vercel.json`).
It needs:

- `CRON_SECRET` = any long random text (Vercel sends it with each run, so
  nobody else can start the job)
- `SUPABASE_SECRET_KEY` = the server key (Supabase → Project Settings → API
  Keys → secret key)

Sending from the app by hand does not need these two; only the automatic
reminders do.
