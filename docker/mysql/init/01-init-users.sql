-- ==============================================================================
-- JobHunt MySQL Initialization Script
-- Runs once on fresh container volume initialization.
-- Enforces least-privilege separation between runtime queries and migrations.
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `jobhunt`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Runtime application user: DML only (no DDL, no DROP, no SUPER)
CREATE USER IF NOT EXISTS 'jobhunt_app'@'%' IDENTIFIED BY 'jobhunt_app_dev';
REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'jobhunt_app'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON `jobhunt`.* TO 'jobhunt_app'@'%';

-- Migration user: DDL + DML on jobhunt database only
CREATE USER IF NOT EXISTS 'jobhunt_migrator'@'%' IDENTIFIED BY 'jobhunt_migrator_dev';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, ALTER, INDEX, REFERENCES
  ON `jobhunt`.* TO 'jobhunt_migrator'@'%';

FLUSH PRIVILEGES;
