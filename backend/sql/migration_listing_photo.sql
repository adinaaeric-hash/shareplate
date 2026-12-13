-- Run once on a database created before listing photos existed
-- (or run:  python -m app.migrate  from the backend folder).
USE shareplate;
GO
IF COL_LENGTH('FoodListings', 'image_url') IS NULL ALTER TABLE FoodListings ADD image_url NVARCHAR(300) NULL;
IF COL_LENGTH('FoodListings', 'image_data') IS NULL ALTER TABLE FoodListings ADD image_data VARBINARY(MAX) NULL;
GO
