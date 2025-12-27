# Data Storage Analysis - Boutique Luxe Manager

## Overview
This document details how data is stored and managed in the Boutique Luxe Manager application.

## Backend: Supabase (PostgreSQL)

The application uses **Supabase** as the backend, which provides:
- PostgreSQL database for data persistence
- Built-in authentication system
- Row Level Security (RLS) for data protection
- Real-time subscriptions (if needed)

## Database Tables

### 1. **settings** - Shop Configuration
Stores shop metadata and configuration for each user.

```sql
- id (UUID): Primary key
- user_id (UUID): Reference to auth.users(id)
- shop_name (TEXT): Name of the boutique
- shop_phone (TEXT): Contact phone number
- shop_address (TEXT): Shop address
- logo_url (TEXT): Logo image URL
- created_at (TIMESTAMP): Creation timestamp
- updated_at (TIMESTAMP): Last update timestamp
```

**Usage**: Displays shop name and details in the dashboard and invoices.

---

### 2. **bills** - Customer Bills/Invoices
Tracks all customer invoices and payment status.

```sql
- id (UUID): Primary key
- user_id (UUID): Reference to auth.users(id)
- bill_number (TEXT): Unique bill identifier
- customer_name (TEXT): Customer name
- customer_phone (TEXT): Customer contact
- date (DATE): Bill creation date
- delivery_date (DATE): Expected delivery date
- status (TEXT): 'paid', 'unpaid', or 'advance'
- payment_mode (TEXT): Payment method (cash, card, etc.)
- advance_amount (NUMERIC): Amount received in advance
- total_amount (NUMERIC): Total bill amount
- created_at (TIMESTAMP): Creation timestamp
- updated_at (TIMESTAMP): Last update timestamp
```

**Usage**: Core billing records, displayed in Bills and Dashboard pages.

---

### 3. **services** - Bill Services/Line Items
Tracks services/items linked to each bill.

```sql
- id (UUID): Primary key
- user_id (UUID): Reference to auth.users(id)
- bill_id (UUID): Reference to bills(id) - ON DELETE CASCADE
- service_type (TEXT): Type of service (e.g., "Saree Stitching")
- amount (NUMERIC): Service cost
- created_at (TIMESTAMP): Creation timestamp
```

**Usage**: Breaks down bill amounts into individual services.

---

### 4. **dupattas** - Dupatta Orders
Tracks orders for dupattas (traditional shawls).

```sql
- id (UUID): Primary key
- user_id (UUID): Reference to auth.users(id)
- order_number (TEXT): Unique order identifier
- customer_name (TEXT): Customer name
- customer_phone (TEXT): Customer contact
- order_date (DATE): Order creation date
- delivery_date (DATE): Expected delivery date
- status (TEXT): 'pending', 'completed', or 'cancelled'
- amount (NUMERIC): Order amount
- payment_mode (TEXT): Payment method
- notes (TEXT): Additional notes
- created_at (TIMESTAMP): Creation timestamp
- updated_at (TIMESTAMP): Last update timestamp
```

**Usage**: Separate tracking system for dupatta orders, displayed in Dupattas page.

---

### 5. **salaries** - Employee Salaries
Records employee salary payments.

```sql
- id (UUID): Primary key
- user_id (UUID): Reference to auth.users(id)
- worker_name (TEXT): Employee name
- amount (NUMERIC): Salary amount
- date (DATE): Payment date
- notes (TEXT): Additional information
- created_at (TIMESTAMP): Creation timestamp
```

**Usage**: Track payroll history, displayed in Salaries page.

---

### 6. **expenses** - Business Expenses
Records miscellaneous business expenses.

```sql
- id (UUID): Primary key
- user_id (UUID): Reference to auth.users(id)
- description (TEXT): Expense description
- category (TEXT): Expense category
- amount (NUMERIC): Expense amount
- date (DATE): Expense date
- created_at (TIMESTAMP): Creation timestamp
```

**Usage**: Track all business expenses by category, displayed in Expenses page.

---

## Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                        │
│                                                                 │
│  Pages: Dashboard, Bills, Dupattas, Salaries, Expenses, etc.   │
└────────────────────────┬────────────────────────────────────────┘
                         │
              ┌──────────┴──────────┐
              │                     │
        ┌─────▼─────┐        ┌─────▼──────┐
        │ TanStack   │        │ React Hook │
        │   Query    │        │    Form    │
        │ (caching)  │        │ (validation)
        └─────┬─────┘        └─────┬──────┘
              │                     │
              └──────────┬──────────┘
                         │
            ┌────────────▼────────────┐
            │  Supabase Client SDK    │
            │  (@supabase/supabase-js)
            └────────────┬────────────┘
                         │
         ┌───────────────┼───────────────┐
         │               │               │
    ┌────▼────┐    ┌─────▼──────┐   ┌───▼────┐
    │PostgreSQL│    │ Auth       │   │ RLS    │
    │ Database │    │ System     │   │ Policies
    │          │    │            │   │        │
    │ Tables   │    │ JWT Tokens │   │ Row-   │
    │ + RLS    │    │ Sessions   │   │ level  │
    └──────────┘    └────────────┘   │ access │
                                      └────────┘
```

---

## Frontend Data Management

### 1. **State Management with TanStack Query**
- Caches API responses from Supabase
- Automatically refetches data when needed
- Handles loading and error states
- Used in: Dashboard KPIs, Bills list, etc.

### 2. **Client-Side Form Handling**
- React Hook Form with validation
- Stores form data temporarily in component state
- Submits to Supabase on form submission
- Used in: Create/Edit bills, expenses, etc.

### 3. **Local Storage**
- Stores Supabase authentication tokens
- Maintains user session across page refreshes
- Configured in Supabase client initialization

---

## Security & Data Privacy

### Row Level Security (RLS)
Every table has RLS policies ensuring:
- Users can only **SELECT** their own records (`WHERE auth.uid() = user_id`)
- Users can only **INSERT** records with their own `user_id`
- Users can only **UPDATE** their own records
- Users can only **DELETE** their own records

### Example RLS Policy
```sql
CREATE POLICY "Users can view their own bills"
ON public.bills
FOR SELECT
USING (auth.uid() = user_id);
```

### Authentication Flow
1. User logs in via Supabase Auth
2. JWT token stored in localStorage
3. All API requests include JWT token
4. Supabase validates token and enforces RLS
5. User can only access/modify their own data

---

## Data Relationships

```
User (from Supabase Auth)
  │
  ├─── settings (1:1)
  │
  ├─── bills (1:N)
  │      └─── services (1:N, cascade delete)
  │
  ├─── dupattas (1:N)
  │
  ├─── salaries (1:N)
  │
  └─── expenses (1:N)
```

---

## Cascading Deletes
- **bills → services**: When a bill is deleted, all linked services are automatically deleted (ON DELETE CASCADE)
- This prevents orphaned records in the database

---

## Environment Variables
The application requires these environment variables in `.env.local`:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
```

These are loaded at runtime and used to initialize the Supabase client.

---

## Data Persistence
- **Automatic**: All data changes are persisted to Supabase immediately
- **Validation**: Client-side validation before submission
- **Error Handling**: Failed requests show toast notifications to users
- **Offline**: Without internet, the app won't be able to sync data

---

## Summary
The Boutique Luxe Manager uses a **cloud-first architecture** with Supabase PostgreSQL as the single source of truth. All data is secured with JWT authentication and Row Level Security policies, ensuring each user's data remains completely isolated.
