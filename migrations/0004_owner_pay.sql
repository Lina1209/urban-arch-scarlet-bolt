alter table mirror_studio add column if not exists owner_email text;
alter table mirror_studio add column if not exists code_hash text;
alter table mirror_studio add column if not exists code_expires bigint;
alter table mirror_studio add column if not exists confirmed_at bigint;
alter table mirror_studio add column if not exists payout_json text;
alter table mirror_studio add column if not exists fx_json text;

alter table mirror_intake add column if not exists client_token text;
alter table mirror_intake add column if not exists usd_amount text;
alter table mirror_intake add column if not exists fx_rate text;
alter table mirror_intake add column if not exists pay_method text;
alter table mirror_intake add column if not exists pay_brand text;
alter table mirror_intake add column if not exists pay_last4 text;
alter table mirror_intake add column if not exists pay_status text;
alter table mirror_intake add column if not exists edited_text text;
alter table mirror_intake add column if not exists finished_text text;
alter table mirror_intake add column if not exists finished_name text;
