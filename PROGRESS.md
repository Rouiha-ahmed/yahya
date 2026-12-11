# Progress

- Storefront, cart, checkout, order tracking, administration, RBAC, inventory, customers, dynamic categories, shipping, coupons, reviews, analytics, and store settings are implemented.
- PostgreSQL is the single application database.
- Authentication uses persistent signing material outside environment variables.
- Authenticated image uploads use persistent server storage and retain compatibility with existing image URLs.
- External spreadsheet synchronization, its queue, worker, routes, UI, configuration, and dependencies have been removed.
- Environment configuration is limited to the database connection and seed administrator values.
