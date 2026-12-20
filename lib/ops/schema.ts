import { sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { assignMissingSupportNames } from "@/lib/ops/support-names"

/**
 * Tables for the admin team, payouts on a schedule, support chat, publisher
 * extras, announcements and the activity log. Created on first use (the same
 * way as the rest of the app), so a deploy never needs a manual migration.
 * New payout columns are only read through SQL, never through the Drizzle
 * `payout` model, so older code keeps working before this has run.
 */

let ready: Promise<void> | null = null

export function ensureOpsSchema(): Promise<void> {
  if (!ready) {
    ready = create().catch((error) => {
      ready = null
      throw error
    })
  }
  return ready
}

async function create() {
  await db.execute(sql`
    create table if not exists "admin_member" (
      "user_id" text primary key,
      "team" text not null default 'owner',
      "available" boolean not null default true,
      "last_seen_at" timestamptz,
      "max_open_chats" integer not null default 30,
      "invited_by" text,
      "created_at" timestamptz not null default now()
    );
    create table if not exists "admin_invite" (
      "id" serial primary key,
      "email" text not null,
      "team" text not null,
      "token_hash" text not null unique,
      "invited_by" text,
      "created_at" timestamptz not null default now(),
      "expires_at" timestamptz not null,
      "accepted_at" timestamptz,
      "accepted_user_id" text,
      "revoked_at" timestamptz
    );
    create table if not exists "audit_log" (
      "id" bigserial primary key,
      "actor_id" text,
      "actor_name" text,
      "action" text not null,
      "target_type" text,
      "target_id" text,
      "summary" text not null,
      "meta" jsonb,
      "created_at" timestamptz not null default now()
    );
    create index if not exists "audit_log_created_idx" on "audit_log" ("created_at" desc);
    create table if not exists "balance_adjustment" (
      "id" serial primary key,
      "affiliate_id" integer not null,
      "amount" numeric(14, 4) not null,
      "reason" text not null,
      "created_by" text,
      "created_by_name" text,
      "created_at" timestamptz not null default now()
    );
    create index if not exists "balance_adjustment_aff_idx" on "balance_adjustment" ("affiliate_id");
    create table if not exists "publisher_meta" (
      "affiliate_id" integer primary key,
      "payout_hold" boolean not null default false,
      "hold_reason" text,
      "tags" text[] not null default '{}',
      "admin_note" text,
      "method_changed_at" timestamptz,
      "contact_telegram" text,
      "contact_skype" text,
      "contact_whatsapp" text,
      "traffic_sources" text[] not null default '{}',
      "notify" jsonb not null default '{}'::jsonb,
      "updated_at" timestamptz not null default now()
    );
    create table if not exists "payout_run" (
      "id" serial primary key,
      "run_date" date not null,
      "kind" text not null default 'scheduled',
      "created_by" text,
      "created_by_name" text,
      "created_at" timestamptz not null default now(),
      "count" integer not null default 0,
      "total" numeric(14, 4) not null default 0,
      "skipped" jsonb
    );
    create unique index if not exists "payout_run_scheduled_uniq" on "payout_run" ("run_date") where "kind" = 'scheduled';
    alter table "payout" add column if not exists "fee" numeric(14, 4) not null default 0;
    alter table "payout" add column if not exists "reference" text;
    alter table "payout" add column if not exists "run_id" integer;
    alter table "payout" add column if not exists "paid_by" text;
    alter table "payout" add column if not exists "reject_reason" text;
    create table if not exists "payout_method_change" (
      "id" serial primary key,
      "affiliate_id" integer not null,
      "method" text not null,
      "details" text not null,
      "code_hash" text not null,
      "attempts" integer not null default 0,
      "created_at" timestamptz not null default now(),
      "expires_at" timestamptz not null,
      "confirmed_at" timestamptz
    );
    create table if not exists "support_conversation" (
      "id" serial primary key,
      "affiliate_id" integer not null,
      "topic" text not null default 'other',
      "subject" text not null,
      "status" text not null default 'open',
      "team" text not null default 'support',
      "assigned_to" text,
      "assigned_at" timestamptz,
      "created_by" text not null default 'publisher',
      "created_at" timestamptz not null default now(),
      "last_message_at" timestamptz not null default now(),
      "last_message_by" text not null default 'publisher',
      "first_response_at" timestamptz,
      "resolved_at" timestamptz,
      "admin_unread" integer not null default 0,
      "publisher_unread" integer not null default 0,
      "publisher_seen_at" timestamptz,
      "admin_notified_at" timestamptz,
      "publisher_notified_at" timestamptz,
      "rating" integer
    );
    create index if not exists "support_conv_aff_idx" on "support_conversation" ("affiliate_id", "last_message_at" desc);
    create index if not exists "support_conv_assignee_idx" on "support_conversation" ("assigned_to", "status");
    create table if not exists "support_message" (
      "id" bigserial primary key,
      "conversation_id" integer not null,
      "sender" text not null,
      "sender_id" text,
      "sender_name" text,
      "body" text not null,
      "internal" boolean not null default false,
      "created_at" timestamptz not null default now()
    );
    create index if not exists "support_message_conv_idx" on "support_message" ("conversation_id", "id");
    create table if not exists "support_saved_reply" (
      "id" serial primary key,
      "title" text not null,
      "body" text not null,
      "topic" text,
      "created_by" text,
      "created_at" timestamptz not null default now()
    );
    create table if not exists "offerwall_review" (
      "offerwall_id" integer primary key,
      "status" text not null default 'pending',
      "note" text,
      "decided_by" text,
      "decided_by_name" text,
      "decided_at" timestamptz,
      "created_at" timestamptz not null default now()
    );
    create table if not exists "announcement" (
      "id" serial primary key,
      "title" text not null,
      "body" text not null,
      "tone" text not null default 'info',
      "audience" text not null default 'all',
      "active" boolean not null default true,
      "created_by" text,
      "created_by_name" text,
      "created_at" timestamptz not null default now(),
      "expires_at" timestamptz
    );
  `)
  // Everyone who was an admin before teams existed keeps full access.
  await db.execute(sql`
    insert into "admin_member" ("user_id", "team")
    select "id", 'owner' from "user" where "role" = 'admin'
    on conflict ("user_id") do nothing
  `)
  // Publishers see a support name, never an admin's real name or email.
  await db.execute(sql`
    alter table "admin_member" add column if not exists "support_name" text;
    alter table "support_message" add column if not exists "public_name" text;
    alter table "support_message" add column if not exists "public_body" text;
  `)
  await assignMissingSupportNames()
  // Publisher programs: level bonuses, referrals.
  await db.execute(sql`
    create table if not exists "conversion_bonus" (
      "conversion_id" integer primary key,
      "affiliate_id" integer not null,
      "level_key" text not null,
      "level_name" text not null,
      "pct" numeric(5, 2) not null,
      "amount" numeric(16, 4) not null,
      "created_at" timestamptz not null default now()
    );
    create index if not exists "conversion_bonus_aff_idx" on "conversion_bonus" ("affiliate_id", "created_at");
    create table if not exists "referral" (
      "referred_id" integer primary key,
      "referrer_id" integer not null,
      "rate" numeric(5, 2) not null,
      "status" text not null default 'active',
      "source" text not null default 'link',
      "ends_at" timestamptz,
      "created_at" timestamptz not null default now(),
      "revoked_at" timestamptz,
      "revoked_by_name" text,
      "revoke_reason" text
    );
    create index if not exists "referral_referrer_idx" on "referral" ("referrer_id");
    create table if not exists "referral_earning" (
      "conversion_id" integer primary key,
      "referrer_id" integer not null,
      "referred_id" integer not null,
      "amount" numeric(16, 4) not null,
      "status" text not null default 'credited',
      "credited_at" timestamptz not null default now(),
      "reversed_at" timestamptz
    );
    create index if not exists "referral_earning_ref_idx" on "referral_earning" ("referrer_id", "credited_at");
    create table if not exists "referral_visit" (
      "id" serial primary key,
      "referrer_id" integer not null,
      "visitor" text not null,
      "created_at" timestamptz not null default now(),
      unique ("referrer_id", "visitor")
    );
    alter table "publisher_meta" add column if not exists "level_override" text;
    alter table "publisher_meta" add column if not exists "referral_blocked" boolean not null default false;

    -- Wallet: each publisher's own payout rules, the payout methods they keep
    -- (every one confirmed by an emailed code when added), and payouts a
    -- publisher asked for early ("Withdraw now"), with the early fee apart.
    alter table "publisher_meta" add column if not exists "auto_payout" boolean not null default true;
    alter table "publisher_meta" add column if not exists "payout_minimum" numeric(12, 2);
    create table if not exists "payout_method_saved" (
      "id" serial primary key,
      "affiliate_id" integer not null,
      "method" text not null,
      "details" text not null,
      "created_at" timestamptz not null default now(),
      unique ("affiliate_id", "method", "details")
    );
    alter table "payout" add column if not exists "kind" text;
    alter table "payout" add column if not exists "early_fee" numeric(12, 2) not null default 0;

    -- Bulk reversals (admin), each one undoable as a whole.
    create table if not exists "reversal_batch" (
      "id" serial primary key,
      "created_by" text,
      "created_by_name" text not null default 'System',
      "source" text not null default 'admin',
      "reason" text not null,
      "filters" jsonb not null default '{}'::jsonb,
      "conversions" integer not null default 0,
      "amount" numeric(16, 4) not null default 0,
      "revenue" numeric(16, 4) not null default 0,
      "status" text not null default 'done',
      "created_at" timestamptz not null default now(),
      "undone_at" timestamptz,
      "undone_by_name" text
    );
    create table if not exists "reversal_batch_item" (
      "batch_id" integer not null,
      "conversion_id" integer not null,
      "prev_status" text not null,
      "amount" numeric(16, 4) not null,
      "chargeback_id" integer,
      primary key ("batch_id", "conversion_id")
    );
    -- Why a conversion was reversed or rejected, shown to the publisher.
    create table if not exists "reversal_note" (
      "conversion_id" integer primary key,
      "reason" text not null,
      "source" text not null default 'admin',
      "batch_id" integer,
      "created_at" timestamptz not null default now()
    );
    -- Auto rules: act when a publisher's or offer's reversal rate gets too high.
    create table if not exists "reversal_rule" (
      "id" serial primary key,
      "scope" text not null,
      "threshold" numeric(6, 2) not null,
      "min_conversions" integer not null default 20,
      "window_days" integer not null default 30,
      "action" text not null,
      "enabled" boolean not null default true,
      "created_by_name" text,
      "created_at" timestamptz not null default now(),
      "last_run_at" timestamptz
    );
    create table if not exists "reversal_rule_hit" (
      "id" serial primary key,
      "rule_id" integer not null,
      "scope" text not null,
      "target_id" integer not null,
      "rate" numeric(6, 2) not null,
      "conversions" integer not null,
      "reversed" integer not null,
      "action" text not null,
      "status" text not null default 'open',
      "created_at" timestamptz not null default now(),
      "cleared_at" timestamptz,
      "cleared_by_name" text
    );
    create index if not exists "reversal_rule_hit_open_idx" on "reversal_rule_hit" ("rule_id", "target_id", "status");
    -- Blocked traffic: no clicks are recorded and new conversions are rejected.
    create table if not exists "traffic_block" (
      "id" serial primary key,
      "kind" text not null,
      "value" text not null,
      "affiliate_id" integer,
      "offer_id" integer,
      "reason" text,
      "created_by_name" text,
      "created_at" timestamptz not null default now(),
      "hits" integer not null default 0,
      "last_hit_at" timestamptz
    );
    create unique index if not exists "traffic_block_uq" on "traffic_block" ("kind", "value", coalesce("affiliate_id", 0), coalesce("offer_id", 0));
    -- Publisher invoices: what OfferZoro owes a publisher for a period, for
    -- all offers or one offer. Lines are frozen when the invoice is made.
    create table if not exists "publisher_invoice" (
      "id" serial primary key,
      "number" text not null unique,
      "affiliate_id" integer not null,
      "period_start" date not null,
      "period_end" date not null,
      "offer_id" integer,
      "offer_name" text,
      "status" text not null default 'issued',
      "lines" jsonb not null default '[]',
      "conversions" integer not null default 0,
      "earnings" numeric(16, 4) not null default 0,
      "referral" numeric(16, 4) not null default 0,
      "total" numeric(16, 4) not null default 0,
      "reversed_count" integer not null default 0,
      "reversed_amount" numeric(16, 4) not null default 0,
      "note" text,
      "bill_to" jsonb not null default '{}',
      "payout_id" integer,
      "paid_reference" text,
      "paid_at" timestamptz,
      "void_reason" text,
      "emailed_at" timestamptz,
      "created_by_name" text,
      "created_at" timestamptz not null default now(),
      "updated_at" timestamptz not null default now()
    );
    create index if not exists "publisher_invoice_aff_idx" on "publisher_invoice" ("affiliate_id", "period_start");
    create unique index if not exists "publisher_invoice_scope_uq" on "publisher_invoice" ("affiliate_id", "period_start", "period_end", coalesce("offer_id", 0)) where "status" <> 'void';
  `)
}
