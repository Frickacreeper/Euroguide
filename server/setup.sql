-- Euro-Guide mailbox: paste all of this into Supabase > SQL Editor and press Run. Running it again is safe.
-- The tables are in a private schema; phones can only call the mail_ functions, which check the personal code.
create schema if not exists mail;

create table if not exists mail.users (
  id uuid primary key default gen_random_uuid(),
  secret bytea not null unique, -- only a hash of the personal code
  name text not null,
  created_at timestamptz not null default now());
create table if not exists mail.friends (
  owner uuid not null references mail.users on delete cascade,
  friend uuid not null references mail.users on delete cascade,
  nickname text not null,
  since timestamptz not null default now(),
  primary key (owner, friend));
create table if not exists mail.invites (
  code text primary key,
  owner uuid not null references mail.users on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days');
-- shortcut: photos are kept in the database (free plan: 500 MB, about 2,500 postcards); move them to Storage when it fills up
create table if not exists mail.postcards (
  id uuid primary key,
  sender uuid not null references mail.users on delete cascade,
  place jsonb not null,
  town text,
  message text not null default '',
  photo bytea, -- empty once the sender has deleted the postcard; the row stays, so the 30-day limit does too
  sent_at timestamptz not null default now());
create index if not exists postcards_sender on mail.postcards (sender, sent_at);
create table if not exists mail.deliveries (
  postcard uuid not null references mail.postcards on delete cascade,
  receiver uuid not null references mail.users on delete cascade,
  seen boolean not null default false,
  hidden boolean not null default false,
  notified boolean not null default false,
  stamp text check (stamp in ('WOW', 'LOVELY', 'TAKE ME TOO', 'JEALOUS')),
  primary key (postcard, receiver));
create index if not exists deliveries_receiver on mail.deliveries (receiver);
create table if not exists mail.push (
  endpoint text primary key,
  owner uuid not null references mail.users on delete cascade);
create table if not exists mail.push_key (
  one boolean primary key default true check (one),
  public_key text not null,
  private_key jsonb not null);

alter table mail.users enable row level security;
alter table mail.friends enable row level security;
alter table mail.invites enable row level security;
alter table mail.postcards enable row level security;
alter table mail.deliveries enable row level security;
alter table mail.push enable row level security;
alter table mail.push_key enable row level security;

create or replace function mail.who(p_secret text) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare me uuid;
begin
  select id into me from mail.users where secret = sha256(convert_to(p_secret, 'UTF8'));
  if me is null then raise exception 'no account'; end if;
  return me;
end $$;

create or replace function mail.short(p_text text, p_max int) returns text language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(length(trim(p_text)), 0) not between 1 and p_max then raise exception 'bad name'; end if;
  return trim(p_text);
end $$;

-- The phone makes the personal code itself, so joining twice after a lost connection is harmless.
create or replace function public.mail_join(p_secret text, p_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_secret !~ '^[A-Z2-7]{16}$' then raise exception 'bad code'; end if;
  insert into mail.users (secret, name) values (sha256(convert_to(p_secret, 'UTF8')), mail.short(p_name, 30))
  on conflict (secret) do update set name = excluded.name;
end $$;

-- An invitation works once. The same one is shown until somebody uses it or it runs out.
create or replace function public.mail_invite(p_secret text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret); found text;
begin
  delete from mail.invites where expires_at < now();
  select code into found from mail.invites where owner = me and expires_at > now() + interval '1 day' limit 1;
  if found is null then
    found := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    insert into mail.invites (code, owner) values (found, me);
  end if;
  return found;
end $$;

create or replace function public.mail_accept(p_secret text, p_code text) returns json language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret); other uuid; other_name text;
begin
  select owner into other from mail.invites where code = p_code and expires_at > now() for update;
  if other is null then raise exception 'used code'; end if;
  if other = me then raise exception 'own code'; end if;
  select name into other_name from mail.users where id = other;
  insert into mail.friends (owner, friend, nickname)
  values (me, other, other_name), (other, me, (select name from mail.users where id = me)) on conflict do nothing;
  delete from mail.invites where code = p_code;
  return json_build_object('id', other, 'nickname', (select nickname from mail.friends where owner = me and friend = other));
end $$;

create or replace function public.mail_nickname(p_secret text, p_friend uuid, p_nickname text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  update mail.friends set nickname = mail.short(p_nickname, 30) where owner = me and friend = p_friend;
end $$;

-- Ends the friendship for both, and neither can open the other's postcards any more.
create or replace function public.mail_unfriend(p_secret text, p_friend uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  delete from mail.friends where (owner = me and friend = p_friend) or (owner = p_friend and friend = me);
  delete from mail.deliveries d using mail.postcards c where c.id = d.postcard
    and ((c.sender = me and d.receiver = p_friend) or (c.sender = p_friend and d.receiver = me));
end $$;

create or replace function public.mail_send(p_secret text, p_id uuid, p_place jsonb, p_town text, p_message text, p_photo text) returns int language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret); photo bytea := decode(p_photo, 'base64'); sent int;
begin
  perform 1 from mail.users where id = me for update; -- two postcards at the same moment wait for each other
  if exists (select 1 from mail.postcards where id = p_id and sender = me) then return 0; end if; -- already arrived, the answer got lost
  if length(photo) > 450000 or substr(photo, 1, 2) <> '\xffd8'::bytea then raise exception 'bad photo'; end if;
  if (p_place->>'id') is null or p_place->>'id' !~ '^[nwr][0-9]+$' or length(p_place::text) > 3000 or length(p_message) > 500 or length(p_town) > 100 then raise exception 'bad postcard'; end if;
  if exists (select 1 from mail.postcards where sender = me and place->>'id' = p_place->>'id' and sent_at > now() - interval '30 days') then raise exception 'too soon'; end if;
  if (select count(*) from mail.postcards where sender = me and sent_at > now() - interval '1 day') >= 30 then raise exception 'too many'; end if;
  if not exists (select 1 from mail.friends where owner = me) then raise exception 'no friends'; end if;
  insert into mail.postcards (id, sender, place, town, message, photo) values (p_id, me, p_place, p_town, coalesce(p_message, ''), photo);
  insert into mail.deliveries (postcard, receiver) select p_id, friend from mail.friends where owner = me;
  get diagnostics sent = row_count;
  return sent;
end $$;

-- Everything the app shows, without the photos. A friend's friends are never mentioned, and only the sender sees the replies.
create or replace function public.mail_box(p_secret text) returns json language plpgsql stable security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  return json_build_object(
    'name', (select name from mail.users where id = me),
    'pushKey', (select public_key from mail.push_key),
    'friends', (select coalesce(json_agg(json_build_object('id', friend, 'nickname', nickname) order by since), '[]') from mail.friends where owner = me),
    'got', (select coalesce(json_agg(x), '[]') from (
      select c.id, c.sender as "from", c.place, c.town, c.message, c.sent_at as at, d.seen, d.stamp
      from mail.deliveries d join mail.postcards c on c.id = d.postcard
      where d.receiver = me and not d.hidden and c.photo is not null order by c.sent_at desc limit 500) x),
    'sent', (select coalesce(json_agg(x), '[]') from (
      select c.id, c.place, c.town, c.message, c.sent_at as at, c.photo is null as gone,
        (select count(*) from mail.deliveries d where d.postcard = c.id) as friends,
        (select coalesce(json_agg(json_build_object('from', d.receiver, 'stamp', d.stamp)), '[]') from mail.deliveries d where d.postcard = c.id and d.stamp is not null) as replies
      from mail.postcards c where c.sender = me order by c.sent_at desc limit 500) x));
end $$;

create or replace function public.mail_photo(p_secret text, p_id uuid) returns text language plpgsql stable security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  return (select replace(encode(c.photo, 'base64'), E'\n', '') from mail.postcards c where c.id = p_id
    and (c.sender = me or exists (select 1 from mail.deliveries d where d.postcard = c.id and d.receiver = me and not d.hidden)));
end $$;

create or replace function public.mail_seen(p_secret text, p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  update mail.deliveries set seen = true where postcard = p_id and receiver = me;
end $$;

create or replace function public.mail_reply(p_secret text, p_id uuid, p_stamp text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  update mail.deliveries set stamp = p_stamp, seen = true where postcard = p_id and receiver = me;
end $$;

-- Your own postcard disappears for everyone; a friend's only for you.
create or replace function public.mail_delete(p_secret text, p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  update mail.postcards set photo = null, message = '' where id = p_id and sender = me;
  update mail.deliveries set hidden = true where postcard = p_id and receiver = me;
end $$;

-- Notifications. The notify function posts to these addresses, so only real push services are accepted.
create or replace function public.mail_push(p_secret text, p_endpoint text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret);
begin
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' or length(p_endpoint) > 1000 then raise exception 'bad address'; end if;
  insert into mail.push (endpoint, owner) values (p_endpoint, me) on conflict (endpoint) do update set owner = me;
end $$;

create or replace function public.mail_push_key(p_public text default null, p_private jsonb default null) returns json language plpgsql security definer set search_path = '' as $$
begin
  if p_public is not null then insert into mail.push_key (public_key, private_key) values (p_public, p_private) on conflict do nothing; end if;
  return (select json_build_object('publicKey', public_key, 'privateKey', private_key) from mail.push_key);
end $$;

-- Each postcard is announced once per friend.
create or replace function public.mail_push_targets(p_secret text, p_id uuid) returns json language plpgsql security definer set search_path = '' as $$
declare me uuid := mail.who(p_secret); found json;
begin
  with fresh as (
    update mail.deliveries d set notified = true from mail.postcards c
    where c.id = p_id and c.sender = me and d.postcard = c.id and not d.notified returning d.receiver)
  select coalesce(json_agg(p.endpoint), '[]') into found from mail.push p join fresh on fresh.receiver = p.owner;
  return found;
end $$;

create or replace function public.mail_push_gone(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from mail.push where endpoint = p_endpoint $$;

revoke execute on all functions in schema mail from public;
revoke execute on function public.mail_push_key, public.mail_push_targets, public.mail_push_gone from public, anon, authenticated;
grant execute on function public.mail_push_key, public.mail_push_targets, public.mail_push_gone to service_role;
grant execute on function public.mail_join, public.mail_invite, public.mail_accept, public.mail_nickname, public.mail_unfriend, public.mail_send, public.mail_box, public.mail_photo, public.mail_seen, public.mail_reply, public.mail_delete, public.mail_push to anon;
notify pgrst, 'reload schema';
