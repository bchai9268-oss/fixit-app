CREATE TABLE IF NOT EXISTS `line_chat_turns` (
	`id` integer PRIMARY KEY NOT NULL,
	`chat_key` text NOT NULL,
	`question` text NOT NULL,
	`answer` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_line_chat_recent` ON `line_chat_turns` (`chat_key`,`id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_line_chat_expiry` ON `line_chat_turns` (`created_at`);
