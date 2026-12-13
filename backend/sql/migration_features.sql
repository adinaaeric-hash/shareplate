-- Adds everything the newest features need to an existing SQL Server database. Safe to run more than once.
-- (PostgreSQL/Neon and SQLite are updated automatically when the website starts: python -m app.migrate)

IF COL_LENGTH('FoodListings', 'halal') IS NULL ALTER TABLE FoodListings ADD halal BIT NULL;
IF COL_LENGTH('FoodListings', 'vegetarian') IS NULL ALTER TABLE FoodListings ADD vegetarian BIT NULL;
IF COL_LENGTH('FoodListings', 'needs_refrigeration') IS NULL ALTER TABLE FoodListings ADD needs_refrigeration BIT NULL;
IF COL_LENGTH('FoodListings', 'allergens') IS NULL ALTER TABLE FoodListings ADD allergens NVARCHAR(100) NULL;
IF COL_LENGTH('FoodListings', 'packaging') IS NULL ALTER TABLE FoodListings ADD packaging NVARCHAR(30) NULL;
IF COL_LENGTH('FoodListings', 'ingredients') IS NULL ALTER TABLE FoodListings ADD ingredients NVARCHAR(300) NULL;
IF COL_LENGTH('PickupRecords', 'pickup_code') IS NULL ALTER TABLE PickupRecords ADD pickup_code NVARCHAR(6) NULL;
IF COL_LENGTH('PickupRecords', 'code_attempts') IS NULL ALTER TABLE PickupRecords ADD code_attempts INT NULL;
GO

IF OBJECT_ID('PasswordResetRequests', 'U') IS NULL
CREATE TABLE PasswordResetRequests (
    request_id  INT IDENTITY(1,1) PRIMARY KEY,
    user_id     INT NOT NULL,
    status      NVARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DONE', 'DISMISSED')),
    created_at  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    handled_at  DATETIME2 NULL,
    handled_by  INT NULL,
    FOREIGN KEY (user_id)    REFERENCES Users(user_id),
    FOREIGN KEY (handled_by) REFERENCES Users(user_id)
);
GO

IF OBJECT_ID('AuditLogs', 'U') IS NULL
CREATE TABLE AuditLogs (
    log_id     INT IDENTITY(1,1) PRIMARY KEY,
    actor_id   INT NULL,
    actor_name NVARCHAR(100) NOT NULL,
    action     NVARCHAR(50)  NOT NULL,
    target     NVARCHAR(200) NULL,
    detail     NVARCHAR(300) NULL,
    created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    FOREIGN KEY (actor_id) REFERENCES Users(user_id)
);
GO