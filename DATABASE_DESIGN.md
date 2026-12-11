# Glow Database Design

PostgreSQL is the only application database.

| Domain            | Main models                                                                           |
| ----------------- | ------------------------------------------------------------------------------------- |
| Identity and RBAC | User, Role, Permission, UserRole, RolePermission, LoginAttempt                        |
| Catalog           | Product, ProductImage, ProductVariant, Brand, Category, ProductCategory               |
| Commerce          | Customer, Address, Order, OrderItem, Coupon, CouponUsage                              |
| Inventory         | InventoryMovement, StockReservation                                                   |
| Store operations  | ShippingZone, ShippingProvider, Review, StoreSettings, Banner, Notification, AuditLog |

Orders store immutable name, SKU, price, and cost snapshots. Checkout, reservations, inventory movements, and status transitions use Prisma transactions. Migrations are forward-only and must never reset production data.
