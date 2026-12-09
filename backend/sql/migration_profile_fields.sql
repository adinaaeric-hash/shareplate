-- Run once on a database that was created from the older schema.sql
-- (or run:  python -m app.migrate  from the backend folder).
USE shareplate;
GO
IF COL_LENGTH('Users', 'address') IS NULL ALTER TABLE Users ADD address NVARCHAR(250) NULL;
IF COL_LENGTH('Users', 'bio') IS NULL ALTER TABLE Users ADD bio NVARCHAR(500) NULL;
IF COL_LENGTH('Users', 'opening_hours') IS NULL ALTER TABLE Users ADD opening_hours NVARCHAR(100) NULL;
IF COL_LENGTH('Users', 'website') IS NULL ALTER TABLE Users ADD website NVARCHAR(150) NULL;
IF COL_LENGTH('Users', 'image_url') IS NULL ALTER TABLE Users ADD image_url NVARCHAR(300) NULL;
IF COL_LENGTH('Users', 'avatar_url') IS NULL ALTER TABLE Users ADD avatar_url NVARCHAR(300) NULL;
IF COL_LENGTH('Users', 'avatar_image') IS NULL ALTER TABLE Users ADD avatar_image VARBINARY(MAX) NULL;
IF COL_LENGTH('Users', 'cover_image') IS NULL ALTER TABLE Users ADD cover_image VARBINARY(MAX) NULL;
GO
