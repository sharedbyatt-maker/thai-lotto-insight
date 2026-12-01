CREATE TABLE `v3_push_devices` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `token` TEXT NOT NULL UNIQUE,
  `platform` TEXT NOT NULL CHECK (`platform` IN ('web','android')),
  `device_id` TEXT NOT NULL,
  `user_agent` TEXT,
  `active` INTEGER NOT NULL DEFAULT 1,
  `created_at` TEXT NOT NULL,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_v3_push_devices_platform_active` ON `v3_push_devices` (`platform`,`active`);
--> statement-breakpoint
CREATE TABLE `v3_push_campaigns` (
  `id` TEXT PRIMARY KEY NOT NULL,
  `title` TEXT NOT NULL,
  `body` TEXT NOT NULL,
  `target` TEXT NOT NULL CHECK (`target` IN ('all','web','android')),
  `link` TEXT,
  `image_url` TEXT,
  `status` TEXT NOT NULL,
  `sent_count` INTEGER NOT NULL DEFAULT 0,
  `failed_count` INTEGER NOT NULL DEFAULT 0,
  `created_at` TEXT NOT NULL,
  `sent_at` TEXT
);
--> statement-breakpoint
CREATE INDEX `idx_v3_push_campaigns_created` ON `v3_push_campaigns` (`created_at`);
--> statement-breakpoint
CREATE TABLE `v3_mobile_ad_config` (
  `id` INTEGER PRIMARY KEY NOT NULL CHECK (`id` = 1),
  `enabled` INTEGER NOT NULL DEFAULT 0,
  `test_mode` INTEGER NOT NULL DEFAULT 1,
  `app_id` TEXT,
  `banner_unit_id` TEXT,
  `native_unit_id` TEXT,
  `interstitial_unit_id` TEXT,
  `rewarded_unit_id` TEXT,
  `rewarded_interstitial_unit_id` TEXT,
  `app_open_unit_id` TEXT,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `v3_mobile_ad_config` (`id`,`enabled`,`test_mode`,`updated_at`) VALUES (1,0,1,CURRENT_TIMESTAMP);
--> statement-breakpoint
CREATE TABLE `v3_push_settings` (
  `id` INTEGER PRIMARY KEY NOT NULL CHECK (`id` = 1),
  `api_key` TEXT,
  `auth_domain` TEXT,
  `project_id` TEXT,
  `storage_bucket` TEXT,
  `messaging_sender_id` TEXT,
  `app_id` TEXT,
  `vapid_key` TEXT,
  `updated_at` TEXT NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `v3_push_settings` (`id`,`updated_at`) VALUES (1,CURRENT_TIMESTAMP);
