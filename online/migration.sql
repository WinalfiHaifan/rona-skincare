CREATE TABLE `assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`token_digest` text NOT NULL,
	`reviewer` text,
	`issued_at` text NOT NULL,
	`expires` text NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `assignments_token_digest_unique` ON `assignments` (`token_digest`);--> statement-breakpoint
CREATE TABLE `controls` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `feedback` (
	`response_id` text PRIMARY KEY NOT NULL,
	`consent_at` text NOT NULL,
	`answers` text NOT NULL,
	`tasks` text NOT NULL,
	`score` real NOT NULL,
	`language` text NOT NULL,
	`version` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` text PRIMARY KEY NOT NULL,
	`nickname` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`salt` text,
	`iv` text,
	`write_ref` text,
	`synced_at` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `snapshot_parts` (
	`member_id` text NOT NULL,
	`part` integer NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`member_id`, `part`),
	FOREIGN KEY (`member_id`) REFERENCES `members`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`assignment_id` text NOT NULL,
	`position` integer NOT NULL,
	`ingredient_a` text NOT NULL,
	`ingredient_b` text NOT NULL,
	`decision` text NOT NULL,
	`context` text NOT NULL,
	`reference` text NOT NULL,
	`reviewed_at` text NOT NULL,
	PRIMARY KEY(`assignment_id`, `position`),
	FOREIGN KEY (`assignment_id`) REFERENCES `assignments`(`id`) ON UPDATE no action ON DELETE cascade
);
