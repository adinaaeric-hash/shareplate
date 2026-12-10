from sqlalchemy import Column, Integer, String, Numeric, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base


class Organization(Base):
    __tablename__ = "Organizations"

    UNVERIFIED = "UNVERIFIED"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"

    org_id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey("Users.user_id"), nullable=False, unique=True)
    org_name = Column(String(150), nullable=False)
    registration_no = Column(String(50))
    address = Column(String(250))
    latitude = Column(Numeric(9, 6))
    longitude = Column(Numeric(9, 6))
    storage_capacity = Column(Integer)
    required_quantity = Column(Integer)
    category_prefs = Column(String(200))
    verification_status = Column(String(20), nullable=False, default=UNVERIFIED)

    user = relationship("NGO", back_populates="organization")
    requests = relationship("DonationRequest", back_populates="organization")
    reports = relationship("ListingReport", back_populates="reporter")

    def __init__(self, **kwargs):
        super().__init__(**kwargs)
        if self.verification_status is None:
            self.verification_status = self.UNVERIFIED
