CREATE TABLE `intake_rate` (
	`key_hash` text NOT NULL,
	`minute` integer NOT NULL,
	`hits` integer NOT NULL,
	PRIMARY KEY(`key_hash`, `minute`)
);
