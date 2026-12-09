import { Migration } from '@medusajs/framework/mikro-orm/migrations';

export class Migration20261209000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      'alter table "email_template" add column if not exists "section_options" jsonb null;',
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      'alter table "email_template" drop column if exists "section_options";',
    );
  }
}
