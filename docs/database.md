# Database

PostgreSQL with Prisma. The schema is in [schema.prisma](../backend/prisma/schema.prisma): 36 tables that all five modules share.

GitHub shows the diagrams below. In VS Code, use the extension **Markdown Preview Mermaid Support**. Reading the lines: `||--o{` means one to many, `||--o|` one to at most one, and `|o` that the link can be empty.

## Overview

All tables and how they are connected.

```mermaid
erDiagram
  Role ||--o{ RolePermission : "gives"
  Permission ||--o{ RolePermission : "is in"
  Role ||--o{ User : "gives"
  User ||--o| CustomerProfile : "has"
  User ||--o{ Address : "has"
  User ||--o{ Session : "has"
  User |o--o{ LoginAttempt : "has"
  User ||--o{ PasswordResetToken : "has"
  User |o--o{ AuditLog : "has"
  Category ||--o{ Product : "has"
  Product |o--o{ Product : "matches"
  Product ||--o{ ProductImage : "has"
  Product ||--o| Inventory : "has"
  Product ||--o{ StockMovement : "has"
  Supplier |o--o{ StockMovement : "has"
  Order |o--o{ StockMovement : "has"
  User |o--o{ StockMovement : "has"
  User ||--o| Cart : "has"
  Cart ||--o{ CartItem : "has"
  Product ||--o{ CartItem : "has"
  User ||--o{ Order : "has"
  DiscountCode |o--o{ Order : "has"
  Order ||--o{ OrderItem : "has"
  Product ||--o{ OrderItem : "has"
  Order ||--o{ OrderStatusHistory : "has"
  User |o--o{ OrderStatusHistory : "has"
  Order ||--o| Delivery : "has"
  User ||--o{ Review : "has"
  Product ||--o{ Review : "has"
  User |o--o{ Review : "moderates"
  Order ||--o{ Payment : "has"
  User |o--o{ Payment : "verifies"
  Payment |o--o{ PaymentEvent : "has"
  Payment ||--o| GatewayTransaction : "has"
  Product |o--o{ Promotion : "has"
  Category |o--o{ Promotion : "has"
  User |o--o{ ImportedFile : "uploads"
  ImportedFile ||--o{ ImportRow : "has"
  Product |o--o{ ImportRow : "has"
  Product ||--o{ HistoricalSalesRecord : "has"
  ImportedFile ||--o{ HistoricalSalesRecord : "has"
  User |o--o{ PredictionModel : "trains"
  PredictionModel ||--o{ PredictionResult : "has"
  Product ||--o{ PredictionResult : "has"
```

## Accounts and security

Mainly used by: System Administrator. `Session` makes it possible to sign somebody out at once. `PasswordResetToken` stores only a hash, never the link itself.

```mermaid
erDiagram
  Role ||--o{ RolePermission : "gives"
  Permission ||--o{ RolePermission : "is in"
  Role ||--o{ User : "gives"
  User ||--o| CustomerProfile : "has"
  User ||--o{ Address : "has"
  User ||--o{ Session : "has"
  User |o--o{ LoginAttempt : "has"
  User ||--o{ PasswordResetToken : "has"
  User |o--o{ AuditLog : "has"
  Role {
    Int id PK
    RoleCode code UK
    String name
    String description
    Int level
  }
  Permission {
    Int id PK
    String code UK
    String description
    String module
  }
  RolePermission {
    Int roleId PK, FK
    Int permissionId PK, FK
  }
  User {
    Int id PK
    String name
    String email UK
    String passwordHash
    String phone
    Int roleId FK
    AccountStatus status
    Int failedLoginAttempts
    DateTime lockedUntil
    DateTime lastLoginAt
    DateTime createdAt
    DateTime updatedAt
  }
  CustomerProfile {
    Int id PK
    Int userId FK, UK
    DateTime dateOfBirth
    DateTime ageConfirmedAt
  }
  Address {
    Int id PK
    Int userId FK
    String label
    String recipientName
    String phone
    String line1
    String line2
    String city
    String district
    Boolean isDefault
    DateTime createdAt
  }
  Session {
    String id PK
    Int userId FK
    String ipAddress
    String userAgent
    DateTime createdAt
    DateTime lastSeenAt
    DateTime expiresAt
    DateTime revokedAt
  }
  LoginAttempt {
    Int id PK
    Int userId FK
    String email
    Boolean success
    String reason
    String ipAddress
    DateTime createdAt
  }
  PasswordResetToken {
    Int id PK
    Int userId FK
    String tokenHash UK
    DateTime expiresAt
    DateTime usedAt
    DateTime createdAt
  }
  AuditLog {
    Int id PK
    Int userId FK
    String action
    String entity
    String entityId
    Json oldValues
    Json newValues
    String ipAddress
    DateTime createdAt
  }
  SystemSetting {
    String key PK
    String value
    Boolean isSecret
    DateTime updatedAt
  }
```

## Products and stock

Mainly used by: Inventory Manager. `Inventory` holds the present quantities. `StockMovement` explains how they came about and is never changed afterwards.

```mermaid
erDiagram
  Category ||--o{ Product : "has"
  Product |o--o{ Product : "matches"
  Product ||--o{ ProductImage : "has"
  Product ||--o| Inventory : "has"
  Product ||--o{ StockMovement : "has"
  Supplier |o--o{ StockMovement : "has"
  Category {
    Int id PK
    String name UK
    String slug UK
    ProductKind kind
    String description
  }
  Product {
    Int id PK
    String sku UK
    String slug UK
    String name
    String description
    String type
    Int volumeMl
    Int capacityMl
    Decimal price
    Boolean isActive
    Boolean isFeatured
    Int categoryId FK
    Int pairedGlassId FK
    DateTime createdAt
    DateTime updatedAt
  }
  ProductImage {
    Int id PK
    Int productId FK
    String url
    String altText
    Int sortOrder
  }
  Inventory {
    Int productId PK, FK
    Int onHand
    Int reserved
    Int reorderLevel
    DateTime updatedAt
  }
  StockMovement {
    Int id PK
    Int productId FK
    StockMovementType type
    Int onHandChange
    Int reservedChange
    Int onHandAfter
    Int reservedAfter
    AdjustmentReason reason
    String note
    Int supplierId FK
    Decimal unitCost
    String referenceNo
    Int orderId FK
    Int userId FK
    DateTime createdAt
  }
  Supplier {
    Int id PK
    String name UK
    String contactPerson
    String phone
    String email
    String address
    String notes
    Boolean isActive
    DateTime createdAt
  }
```

## Cart, orders and reviews

Mainly used by: Customer and Sales / Order Staff. `OrderItem` keeps a copy of the name and price at the time of the order.

```mermaid
erDiagram
  Cart ||--o{ CartItem : "has"
  Order ||--o{ OrderItem : "has"
  Order ||--o{ OrderStatusHistory : "has"
  Order ||--o| Delivery : "has"
  Cart {
    Int id PK
    Int userId FK, UK
    DateTime updatedAt
  }
  CartItem {
    Int id PK
    Int cartId FK
    Int productId FK
    Int quantity
  }
  Order {
    Int id PK
    String orderNumber UK
    Int userId FK
    OrderStatus status
    PaymentMethod paymentMethod
    PaymentStatus paymentStatus
    Decimal subtotal
    Decimal discountAmount
    Decimal deliveryFee
    Decimal totalAmount
    Int discountCodeId FK
    String recipientName
    String phone
    String addressLine1
    String addressLine2
    String city
    String district
    String customerNote
    DateTime ageConfirmedAt
    String cancelReason
    String returnReason
    DateTime createdAt
    DateTime confirmedAt
    DateTime updatedAt
  }
  OrderItem {
    Int id PK
    Int orderId FK
    Int productId FK
    String productName
    String sku
    Decimal listPrice
    Decimal unitPrice
    Int quantity
    Decimal lineTotal
  }
  OrderStatusHistory {
    Int id PK
    Int orderId FK
    OrderStatus fromStatus
    OrderStatus toStatus
    String note
    Int userId FK
    DateTime createdAt
  }
  Delivery {
    Int id PK
    Int orderId FK, UK
    String courierName
    String trackingNumber
    DateTime dispatchedAt
    DateTime deliveredAt
    String note
  }
  Review {
    Int id PK
    Int userId FK
    Int productId FK
    Int rating
    String comment
    ReviewStatus status
    Int moderatedById FK
    DateTime moderatedAt
    DateTime createdAt
    DateTime updatedAt
  }
  ContactMessage {
    Int id PK
    String name
    String email
    String phone
    String subject
    String message
    DateTime handledAt
    DateTime createdAt
  }
```

## Payments

Mainly used by: Customer, Sales and Administrator. One order can have several payment attempts. `GatewayTransaction` belongs to the VINT Pay sandbox, not to the shop. `gatewayEventId` is unique, so one callback can never count twice. There is no column for card data.

```mermaid
erDiagram
  Payment |o--o{ PaymentEvent : "has"
  Payment ||--o| GatewayTransaction : "has"
  Payment {
    Int id PK
    Int orderId FK
    PaymentMethod method
    PaymentStatus status
    String transactionRef UK
    Decimal amount
    String currency
    String slipFile
    DateTime slipUploadedAt
    String rejectionReason
    String failureReason
    Int verifiedById FK
    DateTime verifiedAt
    DateTime paidAt
    String refundNote
    DateTime refundedAt
    DateTime createdAt
    DateTime updatedAt
  }
  PaymentEvent {
    Int id PK
    Int paymentId FK
    String type
    String gatewayEventId UK
    CallbackStatus callbackStatus
    String message
    Json payload
    DateTime createdAt
  }
  GatewayTransaction {
    String id PK
    Int paymentId FK, UK
    String sessionToken UK
    String merchantRef UK
    String merchantId
    Decimal amount
    String currency
    GatewayStatus status
    String resultCode
    String resultMessage
    Json response
    DateTime expiresAt
    DateTime completedAt
    DateTime createdAt
    DateTime updatedAt
  }
```

## Promotions, history and prediction

Mainly used by: Business Manager. `ImportRow` is the waiting room: rows move to `HistoricalSalesRecord` only when they are correct. `isSample` separates invented from real sales.

```mermaid
erDiagram
  ImportedFile ||--o{ ImportRow : "has"
  ImportedFile ||--o{ HistoricalSalesRecord : "has"
  PredictionModel ||--o{ PredictionResult : "has"
  Promotion {
    Int id PK
    String name
    DiscountType type
    Decimal value
    Int productId FK
    Int categoryId FK
    DateTime startsAt
    DateTime endsAt
    Boolean isActive
    DateTime createdAt
  }
  DiscountCode {
    Int id PK
    String code UK
    DiscountType type
    Decimal value
    Decimal minOrderAmount
    Int maxUses
    DateTime startsAt
    DateTime endsAt
    Boolean isActive
    DateTime createdAt
  }
  DeliveryCharge {
    Int id PK
    String district UK
    Decimal fee
    Boolean isActive
    Boolean isConfirmed
    DateTime updatedAt
  }
  ImportedFile {
    Int id PK
    String originalName
    String storedName
    ImportSource source
    ImportStatus status
    Boolean isSample
    Decimal ocrConfidence
    String extractedText
    String errorMessage
    Int uploadedById FK
    DateTime createdAt
    DateTime importedAt
  }
  ImportRow {
    Int id PK
    Int fileId FK
    Int rowNumber
    String rawText
    String orderDate
    String productText
    Int productId FK
    String quantity
    String amount
    String orderReference
    String_list errors
    String_list warnings
    Boolean isProductChosen
    Boolean allowDuplicate
    Boolean isExcluded
  }
  HistoricalSalesRecord {
    Int id PK
    DateTime orderDate
    Int productId FK
    Int quantity
    Decimal amount
    String orderReference
    Boolean isSample
    Int fileId FK
    DateTime createdAt
  }
  PredictionModel {
    Int id PK
    String version UK
    String algorithm
    DateTime trainedFrom
    DateTime trainedTo
    Int trainingMonths
    Int holdoutMonths
    Int horizonMonths
    Decimal mae
    Decimal baselineMae
    Boolean usesSampleData
    String_list warnings
    Json details
    Int trainedById FK
    DateTime createdAt
  }
  PredictionResult {
    Int id PK
    Int modelId FK
    Int productId FK
    PredictionKind kind
    DateTime month
    Decimal predictedQuantity
    Int actualQuantity
  }
```

## Rules

- Money uses `DECIMAL(10,2)`, never a floating number.
- Times are stored in UTC.
- Products, accounts and orders are not deleted. They are hidden, suspended or cancelled.
- Frequent searches have an index, for example order status with date.
- Change the schema only with a migration. [contributing.md](contributing.md#changing-the-database) explains how.

## Sample data

`npm run db:seed` creates roles, permissions, nine products, districts and one account for each role. `npm run db:seed:demo` adds invented orders with numbers that begin with `DEMO-`. Use the demo data only for presentations.
