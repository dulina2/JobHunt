-- Add linkedin_id to users table for LinkedIn OpenID Connect authentication
ALTER TABLE users ADD COLUMN linkedin_id VARCHAR(128) UNIQUE NULL AFTER role;
