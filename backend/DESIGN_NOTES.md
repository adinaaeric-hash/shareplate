# Design notes: where the code differs from the SDS

Use this list in the "changes since Assignment 3" section of the final report.

1. **SystemNotification** was added to the Notification hierarchy (type SYSTEM). The administrator's decisions (NGO verified or rejected, listing removed) need a plain message that the four original notification types do not fit.
2. **NGO organisation details** (name, capacity, location, verification) live in the `Organizations` table. The `NGO` class reads them through properties such as `org_name` and `free_capacity()`, so the class diagram attributes are still available.
3. **Admin.admin_level** from the class diagram is not stored: the Users table has no such column, and the system has only one kind of administrator.
4. **User is abstract by convention:** `get_dashboard_data()` and `get_permissions()` raise `NotImplementedError` in the base class and every role overrides both. (A Python `ABC` cannot be combined with SQLAlchemy's declarative base.)
5. **Missing coordinates:** if a listing or an NGO has no latitude/longitude, the distance is unknown. The listing is still shown, its distance score is 0, and it is not excluded.
6. **Login lockout and logged-out tokens are kept in memory.** They work for one server process and are reset when the server restarts. A production system would store them in the database or a cache.
7. **UrgencyFirstStrategy** scores 0.8 x urgency + 0.2 x distance, so food closest to expiry comes first and distance breaks near-ties.
8. **Datetimes** are sent to the API as UTC and shown to users in Pakistan time (UTC+5).
