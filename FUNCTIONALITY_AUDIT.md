# Functionality Audit

| Area                            | State      | Persistence                                                     |
| ------------------------------- | ---------- | --------------------------------------------------------------- |
| Admin authentication and RBAC   | Functional | PostgreSQL identities plus persistent file-based signing secret |
| Products and images             | Functional | PostgreSQL metadata plus persistent `public/uploads` media      |
| Categories and subcategories    | Functional | PostgreSQL                                                      |
| Orders, checkout, and inventory | Functional | PostgreSQL transactions                                         |
| Customers and cart              | Functional | PostgreSQL and browser cart state                               |
| Dashboard and analytics         | Functional | PostgreSQL queries                                              |

The retired external-integration subsystem has no runtime routes, services, jobs, navigation, or active schema models. Existing remote image URLs remain supported while new files use local persistent storage.
