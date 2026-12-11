-- Meridian — leads can also come from an online booking.
-- (A new enum value needs its own migration before anything uses it.)
alter type public.lead_source add value if not exists 'booking';
