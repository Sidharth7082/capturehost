-- Phase 8, Decision 99: a project may keep its state in exactly one named volume.
--
-- Applications still get no bind mounts and no host paths. This flag turns on a
-- single Docker *named* volume, capturehost-appdata-<projectId>, built by
-- buildContainerCreateOptions from the row id and re-validated on the finished
-- payload. Docker creates it on first start; CaptureHost never deletes it —
-- not when the project is deleted, not when this flag is turned off. Purging is
-- a manual `docker volume rm` the UI names explicitly.
--
-- Default 0 keeps every existing project exactly as it is today: no mounts.

ALTER TABLE projects ADD COLUMN data_volume INTEGER NOT NULL DEFAULT 0;
