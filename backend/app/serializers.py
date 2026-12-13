"""Turn model objects into plain dictionaries for the JSON responses."""


def iso(value):
    return value.isoformat() + "Z" if value is not None else None


def num(value):
    return float(value) if value is not None else None


def display_name(user):
    """An NGO is known by its organization name, everyone else by their own name."""
    if user is None:
        return None
    org = getattr(user, "organization", None)
    return org.org_name if org is not None else user.name


def rating_of(user):
    """Average stars and number of ratings a user has received."""
    ratings = [r.rating for r in user.reviews_received] if user is not None else []
    return {"average": round(sum(ratings) / len(ratings), 1) if ratings else None, "count": len(ratings)}


def review_to_dict(review, include_report=False):
    data = {"review_id": review.review_id, "pickup_id": review.pickup_id, "rating": review.rating,
            "comment": review.comment, "created_at": iso(review.created_at),
            "reviewer_id": review.reviewer_id, "reviewer_name": display_name(review.reviewer),
            "reviewer_role": review.reviewer.role, "reviewee_id": review.reviewee_id,
            "reviewee_name": display_name(review.reviewee), "reviewee_role": review.reviewee.role,
            "food_name": review.pickup.allocation.request.listing.food_name}
    if include_report:     # only the reviewer and the administrator may see the problem report
        data.update({"reported": review.report_status is not None, "report_reason": review.report_reason,
                     "report_status": review.report_status})
    return data


def pickup_code_info(pickup, user):
    """The NGO sees the 4-digit code while the pickup is open; the donor only learns that a code is needed."""
    active = pickup.status in ("SCHEDULED", "READY")
    if user.role == "NGO":
        return {"pickup_code": pickup.pickup_code if active else None}
    return {"needs_code": bool(pickup.pickup_code) and pickup.status == "READY"}


def reset_to_dict(item):
    user = item.user
    return {"request_id": item.request_id, "status": item.status, "created_at": iso(item.created_at),
            "handled_at": iso(item.handled_at), "user_id": user.user_id, "name": display_name(user),
            "contact_name": user.name, "email": user.email, "phone": user.phone, "role": user.role}


def audit_to_dict(entry):
    return {"log_id": entry.log_id, "actor_name": entry.actor_name, "action": entry.action,
            "target": entry.target, "detail": entry.detail, "created_at": iso(entry.created_at)}


def pickup_review_info(pickup, user):
    """What the pickup tables need to show the rate button, the other side's stars and my own review."""
    request = pickup.allocation.request
    other = request.organization.user if user.role == "DONOR" else request.listing.donor
    mine = next((r for r in pickup.reviews if r.reviewer_id == user.user_id), None)
    return {"other_name": display_name(other), "other_rating": rating_of(other),
            "can_review": pickup.status == "COLLECTED" and mine is None,
            "my_review": review_to_dict(mine, include_report=True) if mine is not None else None}


def user_to_dict(user):
    data = {"user_id": user.user_id, "name": user.name, "email": user.email, "role": user.role,
            "phone": user.phone, "donor_type": user.donor_type, "is_active": user.is_active,
            "address": user.address, "bio": user.bio, "opening_hours": user.opening_hours,
            "website": user.website, "image_url": user.image_url, "avatar_url": user.avatar_url,
            "created_at": iso(user.created_at), "rating": rating_of(user)}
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
            "created_at": iso(listing.created_at), "image_url": listing.image_url,
            "donor_rating": rating_of(listing.donor), "halal": bool(listing.halal),
            "vegetarian": bool(listing.vegetarian), "needs_refrigeration": bool(listing.needs_refrigeration),
            "allergens": listing.allergens, "packaging": listing.packaging,
            "ingredients": listing.ingredients}


def request_to_dict(request):
    allocation = request.allocation
    return {"request_id": request.request_id,
            "listing": {"listing_id": request.listing.listing_id, "food_name": request.listing.food_name,
                        "category": request.listing.category},
            "ngo": {"org_id": request.organization.org_id, "org_name": request.organization.org_name,
                    "rating": rating_of(request.organization.user)},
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