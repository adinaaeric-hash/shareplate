-- SharePlate database schema (Microsoft SQL Server)
-- Run this whole file in SSMS. It creates the shareplate database if needed.

IF DB_ID('shareplate') IS NULL CREATE DATABASE shareplate;
GO
USE shareplate;
GO

IF OBJECT_ID('ListingReports', 'U')   IS NOT NULL DROP TABLE ListingReports;
IF OBJECT_ID('Notifications', 'U')    IS NOT NULL DROP TABLE Notifications;
IF OBJECT_ID('PickupRecords', 'U')    IS NOT NULL DROP TABLE PickupRecords;
IF OBJECT_ID('Allocations', 'U')      IS NOT NULL DROP TABLE Allocations;
IF OBJECT_ID('DonationRequests', 'U') IS NOT NULL DROP TABLE DonationRequests;
IF OBJECT_ID('FoodListings', 'U')     IS NOT NULL DROP TABLE FoodListings;
IF OBJECT_ID('Organizations', 'U')    IS NOT NULL DROP TABLE Organizations;
IF OBJECT_ID('Users', 'U')            IS NOT NULL DROP TABLE Users;
GO

CREATE TABLE Users (
    user_id       INT IDENTITY(1,1) PRIMARY KEY,
    name          NVARCHAR(100) NOT NULL,
    email         NVARCHAR(150) NOT NULL UNIQUE,
    password_hash NVARCHAR(255) NOT NULL,
    role          NVARCHAR(20)  NOT NULL
                  CHECK (role IN ('DONOR', 'NGO', 'ADMIN')),
    donor_type    NVARCHAR(30)  NULL,
    phone         NVARCHAR(20)  NULL,
    address       NVARCHAR(250) NULL,
    bio           NVARCHAR(500) NULL,
    opening_hours NVARCHAR(100) NULL,
    website       NVARCHAR(150) NULL,
    image_url     NVARCHAR(300) NULL,
    avatar_url    NVARCHAR(300) NULL,
    avatar_image  VARBINARY(MAX) NULL,
    cover_image   VARBINARY(MAX) NULL,
    is_active     BIT           NOT NULL DEFAULT 1,
    created_at    DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME()
);
GO

CREATE TABLE Organizations (
    org_id              INT IDENTITY(1,1) PRIMARY KEY,
    user_id             INT NOT NULL UNIQUE,
    org_name            NVARCHAR(150) NOT NULL,
    registration_no     NVARCHAR(50)  NULL,
    address             NVARCHAR(250) NULL,
    latitude            DECIMAL(9,6)  NULL,
    longitude           DECIMAL(9,6)  NULL,
    storage_capacity    INT NULL CHECK (storage_capacity > 0),
    required_quantity   INT NULL CHECK (required_quantity > 0),
    category_prefs      NVARCHAR(200) NULL,
    verification_status NVARCHAR(20)  NOT NULL DEFAULT 'UNVERIFIED'
                        CHECK (verification_status IN ('UNVERIFIED', 'VERIFIED', 'REJECTED')),
    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);
GO

CREATE TABLE FoodListings (
    listing_id         INT IDENTITY(1,1) PRIMARY KEY,
    donor_id           INT NOT NULL,
    food_name          NVARCHAR(120) NOT NULL,
    category           NVARCHAR(50)  NOT NULL,
    quantity           INT NOT NULL CHECK (quantity > 0),
    available_quantity INT NOT NULL CHECK (available_quantity >= 0),
    prepared_at        DATETIME2 NOT NULL,
    expires_at         DATETIME2 NOT NULL,
    pickup_address     NVARCHAR(250) NULL,
    latitude           DECIMAL(9,6)  NULL,
    longitude          DECIMAL(9,6)  NULL,
    status             NVARCHAR(20)  NOT NULL DEFAULT 'AVAILABLE'
                       CHECK (status IN ('AVAILABLE', 'FULLY_ALLOCATED', 'EXPIRED', 'REMOVED')),
    created_at         DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    image_url          NVARCHAR(300) NULL,
    image_data         VARBINARY(MAX) NULL,
    FOREIGN KEY (donor_id) REFERENCES Users(user_id),
    CONSTRAINT CK_Listing_Available CHECK (available_quantity <= quantity),
    CONSTRAINT CK_Listing_Times CHECK (expires_at > prepared_at)
);
GO

CREATE TABLE DonationRequests (
    request_id         INT IDENTITY(1,1) PRIMARY KEY,
    listing_id         INT NOT NULL,
    org_id             INT NOT NULL,
    requested_quantity INT NOT NULL CHECK (requested_quantity > 0),
    status             NVARCHAR(20) NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
    reason             NVARCHAR(250) NULL,
    created_at         DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    decided_at         DATETIME2 NULL,
    FOREIGN KEY (listing_id) REFERENCES FoodListings(listing_id),
    FOREIGN KEY (org_id) REFERENCES Organizations(org_id)
);
GO

CREATE TABLE Allocations (
    allocation_id      INT IDENTITY(1,1) PRIMARY KEY,
    request_id         INT NOT NULL UNIQUE,
    allocated_quantity INT NOT NULL CHECK (allocated_quantity > 0),
    status             NVARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                       CHECK (status IN ('ACTIVE', 'CANCELLED', 'COMPLETED')),
    allocated_at       DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    FOREIGN KEY (request_id) REFERENCES DonationRequests(request_id)
);
GO

CREATE TABLE PickupRecords (
    pickup_id     INT IDENTITY(1,1) PRIMARY KEY,
    allocation_id INT NOT NULL UNIQUE,
    status        NVARCHAR(20) NOT NULL DEFAULT 'SCHEDULED'
                  CHECK (status IN ('SCHEDULED', 'READY', 'COLLECTED', 'CANCELLED')),
    scheduled_at  DATETIME2 NULL DEFAULT SYSUTCDATETIME(),
    collected_at  DATETIME2 NULL,
    FOREIGN KEY (allocation_id) REFERENCES Allocations(allocation_id)
);
GO

CREATE TABLE Notifications (
    notification_id INT IDENTITY(1,1) PRIMARY KEY,
    user_id         INT NOT NULL,
    type            NVARCHAR(30)  NOT NULL,
    message         NVARCHAR(300) NOT NULL,
    is_read         BIT NOT NULL DEFAULT 0,
    created_at      DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    FOREIGN KEY (user_id) REFERENCES Users(user_id)
);
GO

CREATE TABLE ListingReports (
    report_id   INT IDENTITY(1,1) PRIMARY KEY,
    listing_id  INT NOT NULL,
    reported_by INT NOT NULL,
    reason      NVARCHAR(250) NOT NULL,
    status      NVARCHAR(20)  NOT NULL DEFAULT 'OPEN'
                CHECK (status IN ('OPEN', 'REVIEWED')),
    created_at  DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    FOREIGN KEY (listing_id) REFERENCES FoodListings(listing_id),
    FOREIGN KEY (reported_by) REFERENCES Organizations(org_id)
);
GO

CREATE INDEX IX_Listings_Status_Expiry ON FoodListings(status, expires_at);
CREATE INDEX IX_Requests_Listing_Status ON DonationRequests(listing_id, status);
CREATE INDEX IX_Notifications_User ON Notifications(user_id, is_read, created_at);
CREATE UNIQUE INDEX UX_One_Pending_Request
    ON DonationRequests(listing_id, org_id) WHERE status = 'PENDING';
GO

SELECT name AS table_created FROM sys.tables ORDER BY name;
