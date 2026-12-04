-- Broadcast row changes over Realtime: the public site re-renders the section, the dashboard inbox updates.
alter publication supabase_realtime add table
  public.site_settings, public.stats, public.cars, public.car_timeline, public.journey_chapters, public.podiums,
  public.milestones, public.achievement_totals, public.awards, public.gallery_photos, public.team_members,
  public.sponsors, public.fundraising, public.budget_items, public.packages, public.contact_links, public.enquiries;
