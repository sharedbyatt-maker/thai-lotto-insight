CREATE TABLE `v3_admin_users` (
  `id` TEXT PRIMARY KEY NOT NULL CHECK (`id` = 'primary'),
  `email` TEXT NOT NULL UNIQUE,
  `password_hash` TEXT NOT NULL,
  `password_salt` TEXT NOT NULL,
  `password_iterations` INTEGER NOT NULL,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE `v3_admin_sessions` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `admin_id` TEXT NOT NULL REFERENCES `v3_admin_users`(`id`) ON DELETE CASCADE,
  `token_hash` TEXT NOT NULL UNIQUE,
  `expires_at` TEXT NOT NULL,
  `created_at` TEXT NOT NULL,
  `revoked_at` TEXT
);
--> statement-breakpoint
CREATE INDEX `idx_v3_admin_sessions_expiry` ON `v3_admin_sessions` (`expires_at`);
--> statement-breakpoint
CREATE TABLE `v3_admin_login_attempts` (
  `rate_key` TEXT PRIMARY KEY NOT NULL,
  `failures` INTEGER NOT NULL DEFAULT 0,
  `window_started_at` TEXT NOT NULL,
  `locked_until` TEXT
);
--> statement-breakpoint
CREATE TABLE `v3_admin_audit_events` (
  `id` INTEGER PRIMARY KEY AUTOINCREMENT,
  `admin_id` TEXT REFERENCES `v3_admin_users`(`id`) ON DELETE SET NULL,
  `event_type` TEXT NOT NULL,
  `details` TEXT,
  `created_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_v3_admin_audit_created` ON `v3_admin_audit_events` (`created_at`);
--> statement-breakpoint
CREATE TABLE `v3_ads_settings` (
  `id` INTEGER PRIMARY KEY NOT NULL CHECK (`id` = 1),
  `ads_enabled` INTEGER NOT NULL DEFAULT 0,
  `direct_ads_enabled` INTEGER NOT NULL DEFAULT 1,
  `adsense_enabled` INTEGER NOT NULL DEFAULT 0,
  `adsense_publisher_id` TEXT,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `v3_ads_settings` (`id`,`ads_enabled`,`direct_ads_enabled`,`adsense_enabled`,`adsense_publisher_id`,`updated_at`)
VALUES (1,0,1,0,NULL,CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE `v3_ads` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `title` TEXT NOT NULL,
  `provider` TEXT NOT NULL CHECK (`provider` IN ('banner','adsense')),
  `placement` TEXT NOT NULL CHECK (`placement` IN ('site_top','home_inline','results_inline','site_footer')),
  `status` TEXT NOT NULL DEFAULT 'draft' CHECK (`status` IN ('draft','active','paused','archived')),
  `image_url` TEXT,
  `target_url` TEXT,
  `alt_text` TEXT,
  `adsense_slot` TEXT,
  `device_target` TEXT NOT NULL DEFAULT 'all' CHECK (`device_target` IN ('all','mobile','desktop')),
  `starts_at` TEXT,
  `ends_at` TEXT,
  `priority` INTEGER NOT NULL DEFAULT 0,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_v3_ads_delivery` ON `v3_ads` (`status`,`placement`,`priority`);
