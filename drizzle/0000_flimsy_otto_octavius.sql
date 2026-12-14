CREATE TABLE `crm_records` (
	`scope` text NOT NULL,
	`id` text NOT NULL,
	`module` text NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`scope`, `id`),
	FOREIGN KEY (`scope`) REFERENCES `workspaces`(`scope`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `workspaces` (
	`scope` text PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`write_id` text NOT NULL,
	`preferences` text NOT NULL
);
