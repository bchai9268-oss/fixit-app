ALTER TABLE `repair_jobs` ADD `delivery_method` text DEFAULT 'store' NOT NULL;
--> statement-breakpoint
ALTER TABLE `repair_jobs` ADD `return_address` text;
--> statement-breakpoint
CREATE TABLE `news_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`content` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`published_at` integer
);
--> statement-breakpoint
CREATE INDEX `idx_news_posts_status_published_at` ON `news_posts` (`status`,`published_at`);
--> statement-breakpoint
PRAGMA optimize;
