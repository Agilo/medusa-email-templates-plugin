import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261208000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "email_design_configuration" ("id" text not null, "configuration_key" text not null default 'default', "active_preset" text not null default 'default', "theme_options" jsonb not null, "header_content" jsonb null, "footer_content" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "email_design_configuration_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_email_design_configuration_deleted_at" ON "email_design_configuration" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_email_design_configuration_configuration_key_unique" ON "email_design_configuration" ("configuration_key") WHERE deleted_at IS NULL;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "email_design_configuration" cascade;`);
  }
}
