"""Shapes of the JSON bodies the API accepts. Business rules are checked in the services."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel


class RegisterIn(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    phone: Optional[str] = None
    donor_type: Optional[str] = None
    # NGO details
    org_name: Optional[str] = None
    registration_no: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    storage_capacity: Optional[int] = None
    required_quantity: Optional[int] = None
    category_prefs: Optional[str] = None


class LoginIn(BaseModel):
    email: Optional[str] = None
    password: Optional[str] = None


class ChangePasswordIn(BaseModel):
    current_password: Optional[str] = None
    new_password: Optional[str] = None


class PhotoIn(BaseModel):
    data: Optional[str] = None      # a data: URL such as data:image/jpeg;base64,....


class ProfileIn(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    donor_type: Optional[str] = None
    address: Optional[str] = None
    bio: Optional[str] = None
    opening_hours: Optional[str] = None
    website: Optional[str] = None
    image_url: Optional[str] = None


class OrganizationIn(BaseModel):
    org_name: Optional[str] = None
    registration_no: Optional[str] = None
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    storage_capacity: Optional[int] = None
    required_quantity: Optional[int] = None
    category_prefs: Optional[str] = None


class ListingIn(BaseModel):
    food_name: Optional[str] = None
    category: Optional[str] = None
    quantity: Optional[int] = None
    prepared_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    pickup_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image: Optional[str] = None          # a new photo, as a data: URL (already resized by the browser)
    remove_image: Optional[bool] = None  # true = delete the current photo
    halal: Optional[bool] = None
    vegetarian: Optional[bool] = None
    needs_refrigeration: Optional[bool] = None
    allergens: Optional[str] = None      # comma separated, e.g. "Nuts, Dairy"
    packaging: Optional[str] = None
    ingredients: Optional[str] = None    # what is in the food, e.g. "Rice, chicken, spices"


class RequestIn(BaseModel):
    listing_id: Optional[int] = None
    quantity: Optional[int] = None


class ReasonIn(BaseModel):
    reason: Optional[str] = None


class VerifyIn(BaseModel):
    decision: Optional[str] = None


class PickupStatusIn(BaseModel):
    status: Optional[str] = None
    code: Optional[str] = None           # the 4-digit pickup code, needed to mark COLLECTED


class ReviewIn(BaseModel):
    rating: Optional[int] = None
    comment: Optional[str] = None
    report_reason: Optional[str] = None


class ForgotPasswordIn(BaseModel):
    email: Optional[str] = None