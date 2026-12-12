# Sign-up emails: do this before you go public

Supabase's built-in email sender **only sends to your own Supabase team**.
Anyone else who signs up never gets the "confirm your email" message, so they
can't get in. The fix is free and takes about 10 minutes: send the emails
through the business Gmail (avenordigitalstudios@gmail.com).

Gmail sends up to about 500 emails a day, which is plenty to start with. Once
you own your domain (usemeridian.eu), you can switch to a sender on your own
domain later (see SENDING.md).

## 1. Make a Gmail app password (5 min)

1. Sign in to the Avenor Gmail on your phone and open https://myaccount.google.com/security
2. Turn **2-Step Verification** on if it's off. Google requires it for app passwords.
3. Open https://myaccount.google.com/apppasswords
4. Name it `Supabase` and tap **Create**.
5. Copy the 16-letter password. **Don't send it to anyone, including Claude.**
   You only paste it into Supabase in the next step.

## 2. Put it in Supabase (3 min)

Supabase → your project → **Authentication** → **Emails** → **SMTP Settings** → turn on **Enable custom SMTP**:

| Field | Value |
|---|---|
| Sender email | `avenordigitalstudios@gmail.com` |
| Sender name | `Meridian` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | `avenordigitalstudios@gmail.com` |
| Password | the 16-letter app password |

Tap **Save**.

Then go to **Authentication** → **Rate Limits**, set **Rate limit for sending emails** to `100` per hour, and tap **Save**.

## 3. Test it

Open the site in a private tab and sign up with a different email address
(a friend's, or a second address of yours). The confirmation email should
arrive within a minute, from "Meridian". If it lands in spam, mark it
"Not spam" once.

## 4. Optional: make the emails look like Meridian (5 min)

Supabase → **Authentication** → **Emails** → **Templates**. For each template
below, replace the **Subject** and the **Body** (the "Source" tab) with the
text here. Keep the `{{ .ConfirmationURL }}` parts exactly as written.

### Confirm signup

Subject: `Confirm your email for Meridian`

```html
<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#18181b">
  <p style="font-size:20px;font-weight:700;margin:0 0 24px">Meridian</p>
  <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px">Confirm your email</h1>
  <p style="font-size:16px;line-height:1.6;color:#52525b;margin:0 0 28px">Tap the button to confirm your email and set up your business. It takes about a minute.</p>
  <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#10b981;color:#ffffff;font-weight:600;font-size:16px;text-decoration:none;padding:14px 24px;border-radius:12px">Confirm my email</a>
  <p style="font-size:13px;line-height:1.6;color:#a1a1aa;margin:32px 0 0">Didn't sign up for Meridian? You can ignore this email.</p>
  <p style="font-size:12px;color:#a1a1aa;margin:24px 0 0">Meridian is made by Avenor Digital Studios</p>
</div>
```

### Reset password

Subject: `Reset your Meridian password`

```html
<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#18181b">
  <p style="font-size:20px;font-weight:700;margin:0 0 24px">Meridian</p>
  <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px">Reset your password</h1>
  <p style="font-size:16px;line-height:1.6;color:#52525b;margin:0 0 28px">Tap the button to choose a new password.</p>
  <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#10b981;color:#ffffff;font-weight:600;font-size:16px;text-decoration:none;padding:14px 24px;border-radius:12px">Choose a new password</a>
  <p style="font-size:13px;line-height:1.6;color:#a1a1aa;margin:32px 0 0">Didn't ask for this? You can ignore this email. Your password stays the same.</p>
  <p style="font-size:12px;color:#a1a1aa;margin:24px 0 0">Meridian is made by Avenor Digital Studios</p>
</div>
```

### Change email address

Subject: `Confirm your new email for Meridian`

```html
<div style="font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#18181b">
  <p style="font-size:20px;font-weight:700;margin:0 0 24px">Meridian</p>
  <h1 style="font-size:24px;line-height:1.25;margin:0 0 12px">Confirm your new email</h1>
  <p style="font-size:16px;line-height:1.6;color:#52525b;margin:0 0 28px">Tap the button to use {{ .NewEmail }} for your Meridian account.</p>
  <a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#10b981;color:#ffffff;font-weight:600;font-size:16px;text-decoration:none;padding:14px 24px;border-radius:12px">Confirm new email</a>
  <p style="font-size:13px;line-height:1.6;color:#a1a1aa;margin:32px 0 0">Didn't ask for this? You can ignore this email.</p>
  <p style="font-size:12px;color:#a1a1aa;margin:24px 0 0">Meridian is made by Avenor Digital Studios</p>
</div>
```
