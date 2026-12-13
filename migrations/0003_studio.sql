create table if not exists mirror_studio (
  id text primary key,
  owner_user_id text,
  tariff text not null,
  updated_at bigint not null
);

create table if not exists mirror_intake (
  id text primary key,
  created_at bigint not null,
  kind text not null,
  file_name text not null,
  chars integer not null,
  words integer not null,
  standard_pages text not null,
  physical_pages integer,
  src_lang text,
  tgt_lang text,
  contact_name text,
  contact text,
  comment text,
  total integer,
  currency text,
  symbol text,
  status text not null,
  preview text,
  source_text text,
  full_text text,
  path_json text
);
