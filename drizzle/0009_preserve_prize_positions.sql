CREATE UNIQUE INDEX `ux_v3_full_prize_entry_position` ON `v3_full_prize_entries` (`draw_date`,`source_hash`,`category`,`position_index`);
--> statement-breakpoint
DROP INDEX `ux_v3_full_prize_entry`;
--> statement-breakpoint
-- Re-fetch the GLO draw whose repeated fifth-prize number was normalized away.
UPDATE `v3_full_prize_backfill`
SET `status`='pending',`attempts`=0,`last_error`=NULL,`completed_at`=NULL
WHERE `draw_date`='2019-08-01' AND `completeness`='SUMMARY_VERIFIED';
