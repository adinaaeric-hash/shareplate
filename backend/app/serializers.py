"""Turn model objects into plain dictionaries for the JSON responses."""


def iso(value):
    return value.isoformat() + "Z" if value is not None else None


def num(value):
    return float(value) if value is not None else None


def user_to_dict(user):
    data = {"user_id": user.user_id, "name": user.name, "email": user.email, "role": user.role,
            "phone": user.phone, "donor_type": user.donor_type, "is_active": user.is_active,
            "address": user.address, "bio": user.bio, "opening_hours": user.opening_hours,
            "website": user.website, "image_url": user.image_url, "avatar_url": user.avatar_url,
            "created_at": iso(user.created_at)}
    if user.role == "NGO" and user.organization is not None:
        data["organization"] = org_to_dict(user.organization)
    return data


def org_to_dict(org):
    return {"org_id": org.org_id, "user_id": org.user_id, "org_name": org.org_name,
            "registration_no": org.registration_no, "address": org.address,
            "latitude": num(org.latitude), "longitude": num(org.longitude),
            "storage_capacity": org.storage_capacity, "required_quantity": org.required_quantity,
            "category_prefs": org.category_prefs, "verification_status": org.verification_status}


def org_review_dict(org):
    """An organization plus what its contact person entered at sign-up, for the admin's verification window."""
    data = org_to_dict(org)
    user = org.user
    data["contact"] = None if user is None else {
        "name": user.name, "email": user.email, "phone": user.phone, "website": user.website,
        "opening_hours": user.opening_hours, "bio": user.bio, "is_active": user.is_active,
        "avatar_url": user.avatar_url, "image_url": user.image_url, "created_at": iso(user.created_at)}
    return data


def listing_to_dict(listing):
    return {"listing_id": listing.listing_id, "donor_id": listing.donor_id,
            "donor_name": listing.donor.name if listing.donor else None,
            "food_name": listing.food_name, "category": listing.category,
            "quantity": listing.quantity, "available_quantity": listing.available_quantity,
            "prepared_at": iso(listing.prepared_at), "expires_at": iso(listing.expires_at),
            "pickup_address": listing.pickup_address, "latitude": num(listing.latitude),
            "longitude": num(listing.longitude), "status": listing.status,
            "created_at": iso(listing.created_at), "image_url": listing.image_url}


def request_to_dict(request):
    allocation = request.allocation
    return {"request_id": request.request_id,
            "listing": {"listing_id": request.listing.listing_id, "food_name": request.listing.food_name,
                        "category": request.listing.category},
            "ngo": {"org_id": request.organization.org_id, "org_name": request.organization.org_name},
            "requested_quantity": request.requested_quantity, "status": request.status,
            "reason": request.reason, "created_at": iso(request.created_at),
            "decided_at": iso(request.decided_at),
            "allocation_id": allocation.allocation_id if allocation else None,
            "pickup_id": allocation.pickup.pickup_id if allocation and allocation.pickup else None,
            "pickup_status": allocation.pickup.status if allocation and allocation.pickup else None}


def pickup_to_dict(pickup):
    allocation = pickup.allocation
    request = allocation.request
    return {"pickup_id": pickup.pickup_id, "status": pickup.status,
            "scheduled_at": iso(pickup.scheduled_at), "collected_at": iso(pickup.collected_at),
            "allocated_quantity": allocation.allocated_quantity, "allocation_status": allocation.status,
            "request_id": request.request_id, "food_name": request.listing.food_name,
            "donor_name": request.listing.donor.name, "ngo_name": request.organization.org_name,
            "pickup_address": request.listing.pickup_address}


def notification_to_dict(n):
    return {"notification_id": n.notification_id, "type": n.type, "message": n.message,
            "is_read": n.is_read, "created_at": iso(n.created_at)}


def report_to_dict(report):
    return {"report_id": report.report_id, "listing_id": report.listing_id,
            "food_name": report.listing.food_name, "reported_by": report.reporter.org_name,
            "reason": report.reason, "status": report.status, "created_at": iso(report.created_at)}


def match_to_dict(match):
    data = listing_to_dict(match["listing"])
    data.update({"match_score": round(match["score"], 1),
                 "distance_km": None if match["distance_km"] is None else round(match["distance_km"], 1),
                 "hours_left": round(match["hours_left"], 1),
                 "score_details": {k: round(v, 1) for k, v in match["scores"].items()}})
    return data
