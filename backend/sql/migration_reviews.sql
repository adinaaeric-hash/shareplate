-- Adds the Reviews table (ratings and problem reports after a pickup) to an existing SQL Server database.
-- Safe to run more than once. Other databases get it automatically when the app starts.

IF OBJECT_ID('Reviews', 'U') IS NULL
BEGIN
CREATE TABLE Reviews (
    review_id     INT IDENTITY(1,1) PRIMARY KEY,
    pickup_id     INT NOT NULL,
    reviewer_id   INT NOT NULL,
    reviewee_id   INT NOT NULL,
    rating        INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment       NVARCHAR(300) NULL,
    report_reason NVARCHAR(250) NULL,
    report_status NVARCHAR(20)  NULL
                  CHECK (report_status IS NULL OR report_status IN ('OPEN', 'REVIEWED')),
    created_at    DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT uq_review_pickup_reviewer UNIQUE (pickup_id, reviewer_id),
    FOREIGN KEY (pickup_id)   REFERENCES PickupRecords(pickup_id),
    FOREIGN KEY (reviewer_id) REFERENCES Users(user_id),
    FOREIGN KEY (reviewee_id) REFERENCES Users(user_id)
);
END
GO
