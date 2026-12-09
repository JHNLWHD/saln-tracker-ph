CREATE TABLE `legacy_source_link_corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`capture_sha256` text NOT NULL,
	`document_id` text NOT NULL,
	`record_index` integer NOT NULL,
	`revision` integer NOT NULL,
	`previous_correction_id` text,
	`root_correction_id` text NOT NULL,
	`canonical_payload` text NOT NULL,
	`digest` text NOT NULL,
	`applied_at` text NOT NULL,
	FOREIGN KEY (`previous_correction_id`) REFERENCES `legacy_source_link_corrections`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`root_correction_id`) REFERENCES `legacy_source_link_corrections`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "legacy_source_links_capture" CHECK(length("legacy_source_link_corrections"."capture_sha256") = 64 and "legacy_source_link_corrections"."capture_sha256" not glob '*[^0-9a-f]*'),
	CONSTRAINT "legacy_source_links_index" CHECK(typeof("legacy_source_link_corrections"."record_index") = 'integer' and "legacy_source_link_corrections"."record_index" between 0 and 9007199254740991),
	CONSTRAINT "legacy_source_links_revision" CHECK(typeof("legacy_source_link_corrections"."revision") = 'integer' and "legacy_source_link_corrections"."revision" <= 9007199254740991 and (("legacy_source_link_corrections"."revision" = 1 and "legacy_source_link_corrections"."previous_correction_id" is null) or ("legacy_source_link_corrections"."revision" > 1 and "legacy_source_link_corrections"."previous_correction_id" is not null and "legacy_source_link_corrections"."previous_correction_id" != "legacy_source_link_corrections"."id"))),
	CONSTRAINT "legacy_source_links_payload" CHECK(json_valid("legacy_source_link_corrections"."canonical_payload") and json_type("legacy_source_link_corrections"."canonical_payload") = 'object'),
	CONSTRAINT "legacy_source_links_digest" CHECK(length("legacy_source_link_corrections"."digest") = 64 and "legacy_source_link_corrections"."digest" not glob '*[^0-9a-f]*')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `legacy_source_links_target_revision` ON `legacy_source_link_corrections` (`capture_sha256`,`document_id`,`record_index`,`revision`);--> statement-breakpoint
CREATE UNIQUE INDEX `legacy_source_links_predecessor` ON `legacy_source_link_corrections` (`previous_correction_id`);