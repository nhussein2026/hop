ALTER TABLE `habit_completions` ADD `skipped` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `habit_completions` ADD `reason` text;--> statement-breakpoint
ALTER TABLE `habits` ADD `skippable` integer DEFAULT false NOT NULL;