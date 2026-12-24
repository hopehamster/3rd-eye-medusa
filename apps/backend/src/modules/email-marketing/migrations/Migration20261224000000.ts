import { Migration } from "@medusajs/framework/mikro-orm/migrations"

/**
 * Hand-written, following the Oracle module's migration pattern.
 * Re-run `medusa db:generate email_marketing` in a normal environment
 * before first deploy to confirm parity with the EmailSubscriber model.
 *
 * Creates the email_subscriber table for the email-marketing module.
 * Email uniqueness is enforced in the service (idempotent subscribe),
 * not with a unique index, so a re-subscribe can never fail on a race
 * with a duplicate-key error surfacing to the shopper.
 */
export class Migration20261224000000 extends Migration {
  async up(): Promise<void> {
    this.addSql(
      `create table if not exists "email_subscriber" (` +
        `"id" text not null, ` +
        `"email" text not null, ` +
        `"source" text not null default 'footer', ` +
        `"status" text not null default 'subscribed', ` +
        `"metadata" jsonb null default '{}', ` +
        `"created_at" timestamptz not null default now(), ` +
        `"updated_at" timestamptz not null default now(), ` +
        `"deleted_at" timestamptz null, ` +
        `constraint "email_subscriber_pkey" primary key ("id"));`
    )
    this.addSql(
      `create index if not exists "IDX_email_subscriber_email" on "email_subscriber" ("email");`
    )
  }

  async down(): Promise<void> {
    this.addSql(`drop table if exists "email_subscriber" cascade;`)
  }
}
