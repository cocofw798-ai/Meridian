-- Credit notes are "issued", not sent: a status of their own keeps them out of
-- every unpaid and paid total. In a migration of its own, so the new value is
-- committed before the next migration uses it.
alter type public.invoice_status add value if not exists 'issued';
