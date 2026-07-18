# Worker Tracking & Multi-Skill System - Implementation Plan

## Overview
This document outlines the plan to implement a comprehensive worker tracking system that allows:
- **Multi-Skill Assignment**: Each worker can have multiple skills (Embroidery, Handwork, Tailor, Applique, Scald, etc.)
- **Work Tracking**: Track how much work each worker completes per day/week/month
- **Salary Sync**: Auto-calculate salary based on actual work completed + base salary + skill-specific rates

---

## Current State Analysis

### Existing Tables:
1. **workers** - Stores basic worker info
2. **masters** - Similar to workers with salary_type and rate_per_piece
3. **salaries** - Payment records with worker_name (currently just text)
4. **services** - All work items linked to bills
5. **bills** - Main bill records with master_id

### Problem:
- Workers don't have skills assigned
- Services aren't linked to workers (only to bills)
- Salary is manually entered, not calculated from work done
- No way to track how much each worker contributed to a bill

---

## Proposed Database Schema

### New/Modified Tables:

#### 1. **workers** (Updated)
```sql
-- Keep existing fields and add:
skill_ids: UUID[] -- Array of skill IDs
base_salary: NUMERIC -- Fixed monthly salary
is_active: BOOLEAN
created_at, updated_at
```

#### 2. **worker_skills** (New)
```sql
CREATE TABLE worker_skills (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  worker_id UUID REFERENCES workers(id),
  skill_type TEXT -- "Embroidery", "Handwork", "Tailor", "Applique", "Scald", etc.
  rate_per_unit NUMERIC -- Payment per unit of this skill
  unit_type TEXT -- "piece", "hour", "meter", etc.
  created_at TIMESTAMP
);
```

#### 3. **bill_items** (New - Detailed work tracking)
```sql
CREATE TABLE bill_items (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  bill_id UUID REFERENCES bills(id),
  service_type TEXT -- "Embroidery", "Handwork", etc.
  worker_id UUID REFERENCES workers(id) -- WHO did this
  quantity NUMERIC -- How many units
  unit_type TEXT -- "piece", "meter", "hour"
  base_rate NUMERIC -- Rate per unit
  amount NUMERIC -- Total (quantity * rate)
  status TEXT -- "pending", "in_progress", "completed"
  assigned_date TIMESTAMP
  completed_date TIMESTAMP
  created_at TIMESTAMP
);
```

#### 4. **worker_earnings** (New - Auto-generated from completed work)
```sql
CREATE TABLE worker_earnings (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  worker_id UUID REFERENCES workers(id),
  date DATE,
  skill_type TEXT,
  quantity NUMERIC,
  unit_rate NUMERIC,
  earnings NUMERIC,
  bill_id UUID REFERENCES bills(id) -- Link back to source
  created_at TIMESTAMP
);
```

#### 5. **salaries** (Updated)
```sql
-- Link to worker_id instead of worker_name
-- Calculate based on:
  -- base_salary (fixed) 
  -- + SUM(worker_earnings for the month)
  -- + bonuses/deductions
```

---

## UI/Flow Implementation

### 1. **Workers Page** (New)
- **List all workers** with their active skills
- **Add Worker**:
  - Name
  - Phone
  - Base Salary
  - Select multiple skills (checkboxes/pills):
    - Embroidery
    - Handwork
    - Tailor
    - Applique
    - Scald
    - Hanging
    - Alteration
    - Custom skills
  - For each skill: Set rate_per_unit and unit_type
- **Worker Detail Card**: Show:
  - Skills badges
  - Total earnings this month
  - Work completed this month
  - Base salary
  - Upcoming salary

### 2. **Bills Page Updates**
- **Add Worker Assignment Section**:
  ```
  ┌─────────────────────────────────┐
  │ Assign Work to Workers          │
  ├─────────────────────────────────┤
  │ Service: [Embroidery        ▼]  │
  │ Worker:  [Select Worker     ▼]  │
  │ Quantity: [2  pieces    ▼]       │
  │ Rate: ₹500 (auto-filled)        │
  │ Total: ₹1,000                   │
  │ Status: [Pending ▼]             │
  │ [+ Add More Assignments]        │
  └─────────────────────────────────┘
  ```

- When you select a service type (Embroidery, Handwork, etc.):
  - Show only workers with that skill
  - Auto-populate rate from worker_skills
  - Can adjust quantity
  - Status can be: Pending → In Progress → Completed

### 3. **Salary Calculation Page** (Update)
Instead of:
```
Worker Name: [text input]
Amount: [manual entry]
```

Change to:
```
Worker: [Dropdown - Select from workers list]
Month: [January 2026]

═════════════════════════════════════
SALARY BREAKDOWN:
───────────────────────────────────── 
Base Salary:                    ₹10,000
Embroidery (12 pieces × ₹500):  ₹ 6,000
Handwork (5 pieces × ₹800):     ₹ 4,000
Tailor (10 pieces × ₹300):      ₹ 3,000
                               ───────────
Total Earnings:                 ₹23,000
Advance Given:                 (₹5,000)
                               ───────────
Due:                            ₹18,000
═════════════════════════════════════

[Pay] [Save as Pending]
```

### 4. **Dashboard Updates**
- **Worker Widget**: Show top 5 workers by work this month
  ```
  Worker Name    | Embroidery | Handwork | Total Earnings
  ─────────────────────────────────────────────────────
  Raj (Tailor)   | 12 pcs     | 5 hrs    | ₹23,000
  Priya (Emb)    | 25 pcs     | -        | ₹12,500
  ```

- **Work In Progress**: Show which bills/items are assigned to which workers

---

## Implementation Steps

### Step 1: Database Schema (Migration)
- Add worker_skills table
- Add bill_items table
- Add worker_earnings table
- Update workers table with base_salary
- Add worker_id to salaries table
- Create RLS policies

### Step 2: Create Workers Management Page
- Component: `WorkersPage.tsx`
- Features:
  - List workers with skills
  - Add/Edit worker with multi-skill selection
  - Delete worker
  - View worker performance

### Step 3: Modify Bills Page
- Add bill_items form section
- Worker assignment for each service
- Track work completion status

### Step 4: Update Salary Calculation
- Fetch worker_earnings for date range
- Auto-calculate from completed bill_items
- Show breakdown by skill
- Allow manual adjustments

### Step 5: Dashboard Updates
- Show worker workload widget
- Show earnings by worker

---

## Work Types/Skills Reference

### Standard Skills:
- **Embroidery** (Embroidery work) - unit: pieces, meters
- **Handwork** (Hand stitching, beading) - unit: pieces, hours
- **Tailor** (Stitching alterations) - unit: pieces
- **Applique** (Applique work) - unit: pieces, meters
- **Scald** (Beading/scaling) - unit: pieces, hours
- **Hanging** (Hanging hemming) - unit: pieces
- **Alteration** (Alterations) - unit: pieces
- **Custom**: Allow users to add custom skills

### Per Worker Example:
**Worker: Rajesh**
- Tailor: ₹300/piece
- Embroidery: ₹500/piece  
- Applique: ₹400/meter
- Base Salary: ₹10,000

**Worker: Priya**
- Embroidery: ₹500/piece
- Handwork: ₹800/piece
- Base Salary: ₹12,000

---

## Data Flow Example

1. **Create Bill**:
   - Add services: "Embroidery 2pcs for ₹1000"
   
2. **Assign to Worker**:
   - Assign Embroidery work to Rajesh (₹500/piece)
   - Status: Pending
   
3. **Mark as Completed**:
   - When Rajesh completes: Status → Completed
   - Auto-creates entry in worker_earnings: "Embroidery, 2pcs, ₹1000"

4. **Salary Calculation**:
   - When processing salary: Fetch all worker_earnings for month
   - Show: Base ₹10,000 + Embroidery ₹2,000 + Tailor ₹1,500 = ₹13,500
   - Pay the amount (or mark pending)

---

## Benefits

1. ✅ **Transparency**: See exactly how much work each worker did
2. ✅ **Fair Compensation**: Pay based on actual work, not guesses
3. ✅ **Multi-Skilled Workers**: One person can do multiple types of work
4. ✅ **Work Tracking**: Know who did what job, when
5. ✅ **Salary Automation**: Calculate salaries automatically
6. ✅ **Performance Metrics**: Track worker productivity
7. ✅ **Audit Trail**: Complete history of who did what work

---

## Priority Order

**Phase 1 (Essential):**
- Worker skills table
- Update Bills to assign workers to services
- Update Salary page with auto-calculation

**Phase 2 (Important):**
- Bill items detailed tracking
- Worker performance dashboard
- Worker management page

**Phase 3 (Nice to Have):**
- Export reports
- Advanced analytics
- Worker efficiency ratings
