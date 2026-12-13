"""Add MORE demo data on top of `python -m app.seed --demo`.

Run from the backend folder (after the normal seed has been run once):
    python -m app.seed_more

It is safe to run again: accounts that already exist are left alone, and
history is added only once per donor. Fresh open listings are added whenever a
donor has none still open (listings expire), so re-run it right before a demo.

It uses whichever database backend/.env points to.
Every new account has the password   Donor@12345  (donors)  or  Ngo@12345  (NGOs).
"""
from datetime import timedelta

from sqlalchemy import select

import app.models  # noqa: F401
from app.database import Base, engine, SessionLocal
from app.migrate import migrate
from app.models import (Allocation, DonationRequest, Donor, FoodListing, ListingReport, NGO, Organization,
                        PasswordResetRequest, PickupRecord, Review)
from app.models.common import utc_now
from app.seed import NGO_PROFILE, apply_profile, get_or_create

DONOR_PASSWORD = "Donor@12345"
NGO_PASSWORD = "Ngo@12345"

# ---------------------------------------------------------------- donors
def donor(name, email, kind, phone, address, lat, lon, hours, bio):
    return {"name": name, "email": email, "donor_type": kind, "phone": phone, "address": address,
            "lat": lat, "lon": lon, "opening_hours": hours, "bio": bio}


DONORS = [
    donor("Margalla Hills Restaurant", "margalla@shareplate.test", "RESTAURANT", "0301-2223334", "F-10 Markaz, Islamabad",
          33.6975, 73.0125, "Mon - Sun: 12 PM - 12 AM", "Family restaurant that shares leftover dinner service trays every night."),
    donor("Savour Catering", "savour@shareplate.test", "CATERER", "0302-3334445", "Satellite Town, Rawalpindi",
          33.6360, 73.0650, "Mon - Sat: 9 AM - 9 PM", "Event caterer. After weddings and corporate lunches we donate the extra food."),
    donor("Green Basket Grocers", "grocer@shareplate.test", "GROCERY", "0303-4445556", "I-8 Markaz, Islamabad",
          33.6690, 73.0750, "Mon - Sun: 8 AM - 11 PM", "Neighbourhood grocer sharing fresh produce that is still good but past its shelf date."),
    donor("Sunrise Hotel", "hotel@shareplate.test", "HOTEL", "0304-5556667", "Blue Area, Islamabad",
          33.7100, 73.0560, "Open 24 hours", "City hotel donating buffet surplus after breakfast and dinner service."),
    donor("Dera Tikka House", "dera@shareplate.test", "RESTAURANT", "0305-6667778", "F-6 Super Market, Islamabad",
          33.7290, 73.0780, "Mon - Sun: 1 PM - 1 AM", "BBQ restaurant. Unsold grilled platters go to families nearby every night."),
    donor("Baker's Corner", "bakerscorner@shareplate.test", "BAKERY", "0306-7778889", "G-9 Markaz, Islamabad",
          33.6930, 73.0290, "Mon - Sun: 7 AM - 10 PM", "Neighbourhood bakery sharing the day's unsold bread, buns and cakes."),
    donor("Chaye Khana Cafe", "chayekhana@shareplate.test", "RESTAURANT", "0307-8889990", "E-11 Markaz, Islamabad",
          33.6980, 72.9760, "Mon - Sun: 8 AM - 11 PM", "Cafe with breakfast and snack surplus at closing time."),
    donor("Royal Banquet Hall", "banquet@shareplate.test", "EVENT_ORGANIZER", "0308-9990001", "Bahria Town Phase 4, Rawalpindi",
          33.5360, 73.1180, "By booking", "Wedding hall. We pass on the untouched food after every event."),
    donor("Fresh Farm Mart", "farmmart@shareplate.test", "GROCERY", "0309-1112223", "PWD Housing Society, Islamabad",
          33.5780, 73.1350, "Mon - Sun: 9 AM - 10 PM", "Farm produce store sharing fruit and vegetables that will not last another day."),
    donor("Kebabjees Express", "kebabjees@shareplate.test", "RESTAURANT", "0310-2223334", "Saddar, Rawalpindi",
          33.5990, 73.0480, "Mon - Sun: 12 PM - 2 AM", "Busy kebab house. We donate rolls and rice trays at the end of each night."),
    donor("Mehran Sweets", "mehran@shareplate.test", "BAKERY", "0311-3334445", "Gulberg Greens, Islamabad",
          33.6240, 73.1620, "Mon - Sun: 9 AM - 11 PM", "Sweet shop that shares mithai and bakery items that are a day old."),
    donor("Hilltop Canteen", "hilltop@shareplate.test", "OTHER", "0312-4445556", "NUST Campus H-12, Islamabad",
          33.6420, 72.9900, "Mon - Fri: 8 AM - 6 PM", "University canteen sharing lunch trays that were not sold."),
]

# ---------------------------------------------------------------- NGOs
def ngo(name, email, verified, address, lat, lon, capacity, need, reg):
    return {"name": name, "email": email, "verified": verified,
            "org": {"org_name": name, "address": address, "latitude": lat, "longitude": lon,
                    "storage_capacity": capacity, "required_quantity": need, "registration_no": reg}}


NGOS = [
    ngo("Roshni Welfare Foundation", "roshni@shareplate.test", True, "H-8, Islamabad", 33.6820, 73.0480, 150, 50, "REG-2019-0412"),
    ngo("Akhuwat Care Kitchen", "akhuwat@shareplate.test", True, "Committee Chowk, Rawalpindi", 33.6007, 73.0679, 300, 120, "REG-2016-0178"),
    ngo("Hunger Free Pakistan", "hungerfree@shareplate.test", True, "G-11, Islamabad", 33.6680, 72.9870, 220, 80, "REG-2021-0653"),
    ngo("Al-Khidmat Shelter", "khidmat@shareplate.test", False, "I-10, Islamabad", 33.6430, 73.0330, 90, 30, "REG-2022-0891"),
    ngo("Mamta Orphan Home", "mamta@shareplate.test", True, "Chak Shahzad, Islamabad", 33.6950, 73.1350, 120, 45, "REG-2018-0334"),
    ngo("Street Kitchen Rawalpindi", "streetkitchen@shareplate.test", True, "Raja Bazaar, Rawalpindi", 33.6160, 73.0560, 260, 100, "REG-2020-0507"),
    ngo("Rahbar Old Age Home", "rahbar@shareplate.test", True, "F-11, Islamabad", 33.6850, 72.9990, 80, 25, "REG-2017-0246"),
    ngo("Noor Ul Huda Trust", "noorulhuda@shareplate.test", False, "Tarnol, Islamabad", 33.7480, 72.9210, 60, 20, "REG-2023-0975"),
]

# One row per listing: (food, category, boxes, hours until it expires, halal, vegetarian, keep cold, allergens, packaging, ingredients)
def item(food, category, qty, hours, halal=True, veg=False, cold=False, allergens="", packaging="Covered trays", ingredients=""):
    return dict(food=food, category=category, qty=qty, hours=hours, halal=halal, veg=veg, cold=cold,
                allergens=allergens, packaging=packaging, ingredients=ingredients)


LISTINGS = {
    "margalla@shareplate.test": [
        item("Mutton karahi trays", "Meals", 30, 30, ingredients="Mutton, tomato, ginger, green chilli, spices"),
        item("Naan basket (60 pcs)", "Bakery", 60, 28, veg=True, allergens="Gluten", packaging="Loose items", ingredients="Flour, yoghurt, yeast, salt"),
        item("Daal makhni", "Meals", 45, 36, veg=True, allergens="Dairy", ingredients="Black lentils, butter, cream, tomato, spices"),
        item("Kheer cups", "Dessert", 50, 40, veg=True, cold=True, allergens="Dairy, Nuts", packaging="Sealed packs", ingredients="Milk, rice, sugar, almonds, cardamom"),
        item("Chicken pulao", "Meals", 55, 32, ingredients="Rice, chicken, onion, whole spices"),
    ],
    "savour@shareplate.test": [
        item("Wedding biryani trays", "Meals", 120, 30, allergens="Dairy", ingredients="Rice, chicken, yoghurt, fried onion, spices"),
        item("Chicken qorma", "Meals", 70, 32, allergens="Dairy, Nuts", ingredients="Chicken, yoghurt, cream, cashew, spices"),
        item("Mixed salad boxes", "Fruits and Vegetables", 40, 26, veg=True, cold=True, packaging="Sealed packs", ingredients="Cucumber, tomato, carrot, lettuce, lemon"),
        item("Gulab jamun trays", "Dessert", 80, 44, veg=True, allergens="Dairy, Gluten", ingredients="Milk solids, flour, sugar syrup, cardamom"),
        item("Zarda rice", "Dessert", 60, 40, veg=True, allergens="Nuts", ingredients="Rice, sugar, food colour, almonds, raisins"),
        item("Seekh kebab platters", "Meals", 45, 24, ingredients="Minced beef, onion, coriander, spices"),
    ],
    "grocer@shareplate.test": [
        item("Tomatoes and onions crate", "Fruits and Vegetables", 35, 46, veg=True, packaging="Loose items", ingredients="Tomatoes, onions"),
        item("Banana boxes", "Fruits and Vegetables", 28, 40, veg=True, packaging="Loose items", ingredients="Bananas"),
        item("Packed milk cartons", "Dairy", 90, 36, veg=True, cold=True, allergens="Dairy", packaging="Sealed packs", ingredients="Pasteurised milk"),
        item("Whole wheat bread", "Bakery", 55, 30, veg=True, allergens="Gluten", packaging="Sealed packs", ingredients="Whole wheat flour, yeast, salt, oil"),
        item("Eggs trays (30 each)", "Packaged Food", 25, 44, veg=False, cold=True, allergens="Eggs", packaging="Sealed packs", ingredients="Eggs"),
    ],
    "hotel@shareplate.test": [
        item("Breakfast buffet parathas", "Bakery", 65, 26, veg=True, allergens="Gluten, Dairy", ingredients="Flour, ghee, salt"),
        item("Grilled chicken platters", "Meals", 48, 28, ingredients="Chicken, lemon, garlic, black pepper, oil"),
        item("Fresh fruit platters", "Fruits and Vegetables", 32, 30, veg=True, cold=True, ingredients="Melon, papaya, apple, grapes"),
        item("Fruit yogurt cups", "Dairy", 60, 34, veg=True, cold=True, allergens="Dairy", packaging="Sealed packs", ingredients="Yoghurt, mixed fruit, sugar"),
        item("Club sandwiches", "Meals", 40, 20, cold=True, allergens="Gluten, Eggs, Dairy", packaging="Sealed packs", ingredients="Bread, chicken, egg, lettuce, mayonnaise, cheese"),
    ],
    "dera@shareplate.test": [
        item("Chicken tikka platters", "Meals", 50, 26, allergens="Dairy", ingredients="Chicken, yoghurt, red chilli, lemon, spices"),
        item("Mutton namkeen karahi", "Meals", 25, 28, ingredients="Mutton, tomato, black pepper, salt"),
        item("Roghni naan", "Bakery", 70, 26, veg=True, allergens="Gluten, Sesame", packaging="Loose items", ingredients="Flour, yoghurt, sesame seeds"),
        item("Raita and salad cups", "Dairy", 60, 24, veg=True, cold=True, allergens="Dairy", packaging="Sealed packs", ingredients="Yoghurt, cucumber, mint, salt"),
    ],
    "bakerscorner@shareplate.test": [
        item("Dinner rolls (dozens)", "Bakery", 70, 30, veg=True, allergens="Gluten, Dairy", packaging="Sealed packs", ingredients="Flour, milk, butter, yeast"),
        item("Fruit cake slices", "Dessert", 45, 40, veg=True, allergens="Gluten, Eggs, Nuts", packaging="Sealed packs", ingredients="Flour, eggs, butter, sugar, dried fruit, walnuts"),
        item("Cream buns", "Bakery", 50, 22, veg=True, cold=True, allergens="Gluten, Dairy, Eggs", packaging="Sealed packs", ingredients="Flour, cream, eggs, sugar"),
        item("Brown bread loaves", "Bakery", 40, 34, veg=True, allergens="Gluten", packaging="Sealed packs", ingredients="Whole wheat flour, yeast, salt"),
        item("Chicken patties", "Bakery", 60, 24, allergens="Gluten, Eggs", packaging="Covered trays", ingredients="Puff pastry, chicken, onion, spices"),
    ],
    "chayekhana@shareplate.test": [
        item("Egg paratha rolls", "Meals", 40, 22, allergens="Gluten, Eggs", packaging="Sealed packs", ingredients="Flour, eggs, onion, green chilli"),
        item("Halwa puri breakfast boxes", "Meals", 55, 24, veg=True, allergens="Gluten, Nuts", packaging="Sealed packs", ingredients="Semolina, ghee, sugar, flour, chickpeas, potato"),
        item("Samosas (50 pcs)", "Packaged Food", 50, 26, veg=True, allergens="Gluten", packaging="Covered trays", ingredients="Flour, potato, peas, spices"),
        item("Banana walnut cake", "Dessert", 30, 40, veg=True, allergens="Gluten, Eggs, Nuts", packaging="Sealed packs", ingredients="Banana, flour, eggs, walnuts, sugar"),
    ],
    "banquet@shareplate.test": [
        item("Event chicken karahi", "Meals", 140, 28, allergens="Dairy", ingredients="Chicken, tomato, ginger, green chilli, spices"),
        item("Beef nihari trays", "Meals", 90, 30, ingredients="Beef shank, flour, ginger, spices"),
        item("Event naan (200 pcs)", "Bakery", 200, 26, veg=True, allergens="Gluten", packaging="Loose items", ingredients="Flour, yoghurt, yeast"),
        item("Kheer and firni cups", "Dessert", 110, 36, veg=True, cold=True, allergens="Dairy, Nuts", packaging="Sealed packs", ingredients="Milk, rice, sugar, pistachio, cardamom"),
        item("Vegetable pulao", "Meals", 100, 30, veg=True, ingredients="Rice, carrot, peas, onion, whole spices"),
    ],
    "farmmart@shareplate.test": [
        item("Seasonal fruit crates", "Fruits and Vegetables", 50, 48, veg=True, packaging="Loose items", ingredients="Oranges, apples, guava"),
        item("Spinach and coriander bunches", "Fruits and Vegetables", 40, 24, veg=True, cold=True, packaging="Loose items", ingredients="Spinach, coriander"),
        item("Potato and carrot sacks", "Fruits and Vegetables", 30, 60, veg=True, packaging="Loose items", ingredients="Potatoes, carrots"),
        item("Packed daal and rice bags", "Packaged Food", 45, 70, veg=True, packaging="Sealed packs", ingredients="Lentils, rice"),
    ],
    "kebabjees@shareplate.test": [
        item("Chicken roll wraps", "Meals", 60, 20, allergens="Gluten, Eggs, Dairy", packaging="Sealed packs", ingredients="Flour paratha, chicken, mint chutney, mayonnaise"),
        item("Beef bun kebabs", "Meals", 50, 20, allergens="Gluten, Eggs", packaging="Sealed packs", ingredients="Beef patty, bun, egg, onion, spices"),
        item("Egg fried rice trays", "Meals", 45, 26, allergens="Eggs, Soy", ingredients="Rice, eggs, soy sauce, spring onion, carrot"),
        item("Chana chaat cups", "Packaged Food", 40, 22, veg=True, cold=True, packaging="Sealed packs", ingredients="Chickpeas, tamarind, onion, tomato, spices"),
    ],
    "mehran@shareplate.test": [
        item("Assorted mithai boxes", "Dessert", 60, 48, veg=True, allergens="Dairy, Nuts, Gluten", packaging="Sealed packs", ingredients="Milk solids, sugar, pistachio, flour, ghee"),
        item("Jalebi trays", "Dessert", 50, 30, veg=True, allergens="Gluten", ingredients="Flour, sugar syrup, saffron"),
        item("Rusk and biscuit packs", "Packaged Food", 80, 70, veg=True, allergens="Gluten, Eggs", packaging="Sealed packs", ingredients="Flour, sugar, butter, eggs"),
        item("Pineapple pastries", "Bakery", 45, 26, veg=True, cold=True, allergens="Gluten, Eggs, Dairy", packaging="Sealed packs", ingredients="Flour, cream, pineapple, eggs"),
    ],
    "hilltop@shareplate.test": [
        item("Chicken biryani lunch boxes", "Meals", 80, 20, allergens="Dairy", packaging="Sealed packs", ingredients="Rice, chicken, yoghurt, spices"),
        item("Vegetable daal chawal", "Meals", 70, 22, veg=True, packaging="Sealed packs", ingredients="Lentils, rice, onion, garlic, spices"),
        item("Chicken sandwiches", "Meals", 55, 18, cold=True, allergens="Gluten, Eggs", packaging="Sealed packs", ingredients="Bread, chicken, mayonnaise, lettuce"),
        item("Fruit chaat cups", "Fruits and Vegetables", 45, 18, veg=True, cold=True, packaging="Sealed packs", ingredients="Apple, banana, grapes, orange, chaat masala"),
    ],
}

# Items from the first demo seed (python -m app.seed --demo) so those listings get the same details
EXTRA_INFO = {
    "Fresh bread loaves": dict(halal=True, veg=True, cold=False, allergens="Gluten", packaging="Sealed packs", ingredients="Flour, yeast, salt, oil"),
    "Chicken biryani trays": dict(halal=True, veg=False, cold=False, allergens="Dairy", packaging="Covered trays", ingredients="Rice, chicken, yoghurt, spices"),
    "Assorted pastries": dict(halal=True, veg=True, cold=True, allergens="Gluten, Dairy, Eggs", packaging="Sealed packs", ingredients="Flour, butter, cream, eggs, sugar"),
    "Vegetable rice": dict(halal=True, veg=True, cold=False, allergens="", packaging="Covered trays", ingredients="Rice, carrot, peas, onion, spices"),
    "Fresh vegetable crates": dict(halal=True, veg=True, cold=False, allergens="", packaging="Loose items", ingredients="Mixed seasonal vegetables"),
}

# (months ago, boxes, food, category) per donor - gives the charts some history
HISTORY = {
    "margalla@shareplate.test": [(5, 30, "Chicken karahi", "Meals"), (3, 45, "Daal chawal", "Meals"),
                                 (1, 35, "Naan baskets", "Bakery"), (0, 40, "Kheer cups", "Dessert"),
                                 (2, 38, "Mutton pulao", "Meals")],
    "savour@shareplate.test": [(4, 110, "Event biryani", "Meals"), (3, 90, "Wedding qorma", "Meals"),
                               (2, 120, "Event rice trays", "Meals"), (0, 100, "Gulab jamun", "Dessert"),
                               (5, 80, "Corporate lunch boxes", "Meals"), (1, 95, "Mixed grill trays", "Meals")],
    "grocer@shareplate.test": [(5, 40, "Potatoes crate", "Fruits and Vegetables"),
                               (2, 55, "Seasonal fruit crates", "Fruits and Vegetables"),
                               (1, 60, "Milk cartons", "Dairy"), (3, 35, "Bread loaves", "Bakery")],
    "hotel@shareplate.test": [(4, 50, "Breakfast parathas", "Bakery"), (2, 65, "Buffet dinner trays", "Meals"),
                              (0, 45, "Fruit platters", "Fruits and Vegetables"), (5, 42, "Lunch buffet rice", "Meals"),
                              (1, 58, "Dessert buffet", "Dessert")],
    "dera@shareplate.test": [(4, 40, "Tikka platters", "Meals"), (2, 55, "Roghni naan", "Bakery"),
                             (1, 48, "BBQ rice trays", "Meals"), (0, 35, "Raita cups", "Dairy")],
    "bakerscorner@shareplate.test": [(5, 60, "Dinner rolls", "Bakery"), (4, 45, "Fruit cake", "Dessert"),
                                     (3, 55, "Brown bread", "Bakery"), (2, 50, "Cream buns", "Bakery"),
                                     (1, 65, "Patties", "Bakery"), (0, 40, "Cake slices", "Dessert")],
    "chayekhana@shareplate.test": [(3, 30, "Paratha rolls", "Meals"), (2, 45, "Samosas", "Packaged Food"),
                                   (0, 38, "Breakfast boxes", "Meals")],
    "banquet@shareplate.test": [(5, 150, "Wedding karahi", "Meals"), (4, 130, "Event nihari", "Meals"),
                                (3, 180, "Event naan", "Bakery"), (2, 140, "Wedding pulao", "Meals"),
                                (1, 160, "Dessert cups", "Dessert"), (0, 120, "Reception dinner", "Meals")],
    "farmmart@shareplate.test": [(5, 45, "Orange crates", "Fruits and Vegetables"), (3, 50, "Vegetable sacks", "Fruits and Vegetables"),
                                 (1, 40, "Apple crates", "Fruits and Vegetables")],
    "kebabjees@shareplate.test": [(4, 55, "Chicken rolls", "Meals"), (2, 50, "Fried rice trays", "Meals"),
                                  (0, 48, "Bun kebabs", "Meals")],
    "mehran@shareplate.test": [(5, 50, "Mithai boxes", "Dessert"), (3, 60, "Jalebi trays", "Dessert"),
                               (1, 55, "Pastries", "Bakery")],
    "hilltop@shareplate.test": [(4, 75, "Lunch boxes", "Meals"), (3, 70, "Daal chawal", "Meals"),
                                (1, 80, "Sandwiches", "Meals"), (0, 65, "Fruit cups", "Fruits and Vegetables")],
}


def ensure_accounts(db):
    donors, orgs = {}, []
    for d in DONORS:
        data = {"name": d["name"], "email": d["email"], "password": DONOR_PASSWORD,
                "donor_type": d["donor_type"], "phone": d["phone"]}
        donor = get_or_create(db, Donor, data)
        apply_profile(donor, {"address": d["address"], "opening_hours": d["opening_hours"], "bio": d["bio"]})
        donor._lat, donor._lon = d["lat"], d["lon"]          # only used below, not stored on the user
        donors[d["email"]] = donor
    for n in NGOS:
        data = {"name": n["name"], "email": n["email"], "password": NGO_PASSWORD}
        ngo = get_or_create(db, NGO, data)
        if ngo.organization is None:
            db.add(Organization(user_id=ngo.user_id, **n["org"],
                                verification_status="VERIFIED" if n["verified"] else "UNVERIFIED"))
            db.flush()
            db.refresh(ngo)
        apply_profile(ngo, NGO_PROFILE)
        if n["verified"]:
            orgs.append(ngo.organization)
    return donors, orgs


def add_open_listings(db, donors):
    """Open listings for every donor. A listing is added only if that donor has no open one with the same name,
    so running this again right before a demo refreshes the ones that expired."""
    now = utc_now()
    made = []
    for email, items in LISTINGS.items():
        donor = donors[email]
        open_names = {n for n in db.scalars(select(FoodListing.food_name).where(
            FoodListing.donor_id == donor.user_id, FoodListing.expires_at > now,
            FoodListing._available_quantity > 0, FoodListing.status == "AVAILABLE"))}
        for it in items:
            if it["food"] in open_names:
                continue
            listing = FoodListing(donor_id=donor.user_id, food_name=it["food"], category=it["category"], quantity=it["qty"],
                                  prepared_at=now - timedelta(hours=1), expires_at=now + timedelta(hours=it["hours"]),
                                  pickup_address=donor.address, latitude=donor._lat, longitude=donor._lon,
                                  halal=it["halal"], vegetarian=it["veg"], needs_refrigeration=it["cold"],
                                  allergens=it["allergens"] or None, packaging=it["packaging"],
                                  ingredients=it["ingredients"] or None)
            db.add(listing)
            made.append(listing)
    db.flush()
    if made:
        print(f"Created {len(made)} open listings")
    return made


def backfill_details(db):
    """Give listings from the older seeds (no ingredients yet) the same food details."""
    info = {it["food"]: it for items in LISTINGS.values() for it in items}
    info.update(EXTRA_INFO)
    fixed = 0
    for listing in db.scalars(select(FoodListing).where(FoodListing.ingredients.is_(None))):
        it = info.get(listing.food_name)
        if it is None:
            continue
        listing.halal, listing.vegetarian = it["halal"], it.get("veg", False)
        listing.needs_refrigeration = it.get("cold", False)
        listing.allergens, listing.packaging = (it["allergens"] or None), it["packaging"]
        listing.ingredients = it["ingredients"]
        fixed += 1
    if fixed:
        print(f"Added food details to {fixed} older listings")


def add_history(db, donors, orgs):
    """Completed donations over six months, spread across the verified NGOs (each row is added once)."""
    now = utc_now()
    count = 0
    for email, rows in HISTORY.items():
        donor = donors[email]
        for i, (months_ago, boxes, name, category) in enumerate(rows):
            if db.scalars(select(FoodListing).where(FoodListing.donor_id == donor.user_id,
                                                    FoodListing.food_name == name,
                                                    FoodListing.status == "FULLY_ALLOCATED")).first():
                continue
            org = orgs[(i + len(email)) % len(orgs)]
            when = now - timedelta(days=30 * months_ago + 3 + (i * 2) % 9)
            listing = FoodListing(donor_id=donor.user_id, food_name=name, category=category, quantity=boxes,
                                  _available_quantity=0, prepared_at=when - timedelta(hours=2),
                                  expires_at=when + timedelta(hours=8), pickup_address=donor.address,
                                  latitude=donor._lat, longitude=donor._lon, status="FULLY_ALLOCATED",
                                  created_at=when, halal=True, vegetarian=category in ("Dessert", "Bakery", "Dairy"),
                                  packaging="Covered trays")
            db.add(listing)
            db.flush()
            request = DonationRequest(listing_id=listing.listing_id, org_id=org.org_id,
                                      requested_quantity=boxes, status="APPROVED", created_at=when,
                                      decided_at=when)
            db.add(request)
            db.flush()
            allocation = Allocation(request_id=request.request_id, allocated_quantity=boxes,
                                    status="COMPLETED", allocated_at=when)
            db.add(allocation)
            db.flush()
            db.add(PickupRecord(allocation_id=allocation.allocation_id, status="COLLECTED",
                                scheduled_at=when, collected_at=when + timedelta(hours=3)))
            count += 1
    if count:
        print(f"Created {count} completed donations")


def add_live_pickups(db, listings, orgs):
    """Approved requests that are still on their way, so pickup codes and the pickup pages have something to show."""
    now = utc_now()
    count = 0
    demo_ngo = db.scalar(select(NGO).where(NGO.email == "ngo@shareplate.test"))
    demo_org = demo_ngo.organization if demo_ngo is not None else None
    targets = ([demo_org] if demo_org else []) + orgs[:3]
    for org in targets:
        busy = db.scalars(select(PickupRecord).join(Allocation, PickupRecord.allocation_id == Allocation.allocation_id)
                          .join(DonationRequest, Allocation.request_id == DonationRequest.request_id)
                          .where(DonationRequest.org_id == org.org_id,
                                 PickupRecord.status.in_(("SCHEDULED", "READY")))).first()
        if busy is not None:
            continue
        mine = [l for l in listings if l.available_quantity >= 12 and l.expires_at > now + timedelta(hours=8)]
        for j, listing in enumerate(mine[count % 7: count % 7 + 2]):
            qty = min(15, listing.available_quantity // 2)
            listing.reserve(qty)
            request = DonationRequest(listing_id=listing.listing_id, org_id=org.org_id, requested_quantity=qty,
                                      status="APPROVED", reason="Dinner for the families we serve today.",
                                      decided_at=now)
            db.add(request)
            db.flush()
            allocation = Allocation(request_id=request.request_id, allocated_quantity=qty)
            db.add(allocation)
            db.flush()
            db.add(PickupRecord(allocation_id=allocation.allocation_id, status="READY" if j else "SCHEDULED",
                                scheduled_at=now + timedelta(hours=2 + j)))
            count += 1
    if count:
        print(f"Created {count} approved pickups that are still to be collected")


def add_pending_requests(db, listings, orgs):
    """Waiting requests, so the donors have something to approve in the demo."""
    reasons = ["We are serving dinner to families tonight.", "Our shelter has 60 guests and a low stock of food.",
               "Needed for a community iftar and ration drive.", "Meals for the children at our school this week."]
    count = 0
    for i, listing in enumerate(listings):
        if i % 2 != 0 or not orgs or listing.available_quantity < 6:
            continue
        org = orgs[i % len(orgs)]
        qty = max(1, min(listing.available_quantity // 3, 25))
        db.add(DonationRequest(listing_id=listing.listing_id, org_id=org.org_id, requested_quantity=qty,
                               status="PENDING", reason=reasons[i % len(reasons)]))
        count += 1
    if count:
        print(f"Created {count} pending requests")


def add_reports(db, listings, orgs):
    """A couple of reported listings and a password request, so the admin tabs are not empty."""
    made = 0
    if orgs and not db.scalars(select(ListingReport)).first() and len(listings) > 6:
        for listing, reason in ((listings[2], "The sender listed this food as fresh but it was expired."),
                                (listings[9], "The pickup address does not match the location on the map.")):
            db.add(ListingReport(listing_id=listing.listing_id, reported_by=orgs[made % len(orgs)].org_id, reason=reason))
            made += 1
    pending = db.scalar(select(NGO).where(NGO.email == "noorulhuda@shareplate.test"))
    if pending is not None and not db.scalars(select(PasswordResetRequest)).first():
        db.add(PasswordResetRequest(user_id=pending.user_id))
        made += 1
    if made:
        print(f"Created {made} admin items (reports / password request)")


def add_reviews(db):
    """Star ratings for finished pickups, so the ratings have something to show."""
    ngo_says = ["Fresh food and an easy pickup.", "Generous portions, friendly staff.", None,
                "Packed well and ready on time.", "Very helpful, thank you!", None, "Everything was hot and well packed.",
                "Great quantity, the kids loved it."]
    donor_says = ["Punctual and respectful.", None, "Well organised, thank you.", None, "Always on time.", None]
    ngo_stars, donor_stars = [5, 5, 4, 5, 4, 3, 5, 4, 5, 5, 4], [5, 4, 5, 5, 4, 5, 3]
    added = 0
    pickups = db.scalars(select(PickupRecord).where(PickupRecord.status == "COLLECTED")
                         .order_by(PickupRecord.pickup_id)).all()
    for i, pickup in enumerate(pickups):
        if db.scalars(select(Review).where(Review.pickup_id == pickup.pickup_id)).first() is not None:
            continue
        request = pickup.allocation.request
        donor, ngo = request.listing.donor, request.organization.user
        about_donor = dict(rating=ngo_stars[i % len(ngo_stars)], comment=ngo_says[i % len(ngo_says)])
        if i % 17 == 5:                     # one reported problem to look at in the admin panel
            about_donor = dict(rating=2, comment="Some of the food was cold.",
                               report_reason="The food was not kept at the right temperature.", report_status="OPEN")
        db.add(Review(pickup_id=pickup.pickup_id, reviewer_id=ngo.user_id, reviewee_id=donor.user_id, **about_donor))
        db.add(Review(pickup_id=pickup.pickup_id, reviewer_id=donor.user_id, reviewee_id=ngo.user_id,
                      rating=donor_stars[i % len(donor_stars)], comment=donor_says[i % len(donor_says)]))
        added += 1
    if added:
        print(f"Created ratings for {added} finished pickups")


def seed_more():
    Base.metadata.create_all(engine)
    migrate()
    db = SessionLocal()
    try:
        donors, orgs = ensure_accounts(db)
        listings = add_open_listings(db, donors)
        backfill_details(db)
        add_history(db, donors, orgs)
        db.flush()
        add_reviews(db)
        add_live_pickups(db, listings, orgs)
        add_pending_requests(db, listings, orgs)
        add_reports(db, listings, orgs)
        db.commit()
    finally:
        db.close()
    print("More demo data finished.")


if __name__ == "__main__":
    seed_more()