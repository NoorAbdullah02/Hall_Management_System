# Meal System Testing Guide

## Quick Start: Viewing Meal Times

### For Students:
1. Login to the Hall Management System as a student
2. Navigate to **Meal Management** page
3. Click on the **"Times"** tab (new tab with Clock icon)
4. View today's meal service times:
   - **Breakfast** - shows open/close times
   - **Lunch** - shows open/close times  
   - **Dinner** - shows open/close times

### Visual Indicators:
- 🟢 **Green badge** = Meal is currently open
- 🔴 **Red badge** = Meal is closed
- Shows actual times (e.g., "08:30 AM - 10:00 AM")

---

## API Endpoint: Get Meal Schedules

### Endpoint
```
GET /api/meals/schedules
```

### Query Parameters
- `date` (optional): Date in YYYY-MM-DD format (defaults to today)
- `hallId` (optional): Hall ID to filter by specific hall

### Example Requests

#### Get today's meal times:
```bash
curl -X GET "http://localhost:3001/api/meals/schedules" \
  -H "Authorization: Bearer <token>"
```

#### Get specific date's meal times:
```bash
curl -X GET "http://localhost:3001/api/meals/schedules?date=2026-03-12" \
  -H "Authorization: Bearer <token>"
```

#### Get meal times for specific hall:
```bash
curl -X GET "http://localhost:3001/api/meals/schedules?date=2026-03-12&hallId=<hall-id>" \
  -H "Authorization: Bearer <token>"
```

### Response Format
```json
{
  "success": true,
  "data": {
    "date": "2026-03-11T00:00:00.000Z",
    "schedules": [
      {
        "id": "uuid",
        "hallId": "uuid",
        "date": "2026-03-11T00:00:00.000Z",
        "mealType": "breakfast",
        "openTime": "2026-03-11T08:30:00.000Z",
        "closeTime": "2026-03-11T10:00:00.000Z",
        "openTimeFormatted": "08:30 AM",
        "closeTimeFormatted": "10:00 AM",
        "isOpen": true,
        "mealStatus": "Open",
        "menuItems": ["Bread", "Eggs", "Tea"],
        "description": "Morning breakfast",
        "mealCost": 50,
        "isVegetarian": false,
        "isSpecial": false,
        "adminExtendedUntil": null,
        "closedUntilFormatted": null
      },
      {
        "id": "uuid",
        "hallId": "uuid",
        "date": "2026-03-11T00:00:00.000Z",
        "mealType": "lunch",
        "openTime": "2026-03-11T12:30:00.000Z",
        "closeTime": "2026-03-11T14:00:00.000Z",
        "openTimeFormatted": "12:30 PM",
        "closeTimeFormatted": "02:00 PM",
        "isOpen": true,
        "mealStatus": "Open",
        "menuItems": ["Rice", "Curry", "Vegetables"],
        "description": "Lunch service",
        "mealCost": 80,
        "isVegetarian": false,
        "isSpecial": false,
        "adminExtendedUntil": null,
        "closedUntilFormatted": null
      },
      {
        "id": "uuid",
        "hallId": "uuid",
        "date": "2026-03-11T00:00:00.000Z",
        "mealType": "dinner",
        "openTime": "2026-03-11T19:00:00.000Z",
        "closeTime": "2026-03-11T20:30:00.000Z",
        "openTimeFormatted": "07:00 PM",
        "closeTimeFormatted": "08:30 PM",
        "isOpen": false,
        "mealStatus": "Closed",
        "menuItems": ["Lentils", "Rice", "Salad"],
        "description": "Dinner service",
        "mealCost": 70,
        "isVegetarian": true,
        "isSpecial": false,
        "adminExtendedUntil": null,
        "closedUntilFormatted": null
      }
    ],
    "count": 3
  }
}
```

---

## Fixed Issues

### Issue 1: 400 Bad Request on `/api/student/meal`
**Status:** ✅ **FIXED**

**What was wrong:**
- The validation schema required `mealType` to always be provided
- Frontend was sending requests without `mealType` (for toggling all meals)
- This caused 400 Bad Request errors

**How it's fixed:**
- Updated the validation schema to make `mealType` optional
- Now students can toggle all 3 meals at once or specific meal types

---

## Frontend Integration

### MealManagementPage - New Times Tab
**Location:** `frontend/src/pages/MealManagementPage.tsx`

The new "Times" tab shows:
- Current day's breakfast, lunch, and dinner times
- Open/closed status with color coding
- Menu items for each meal
- Cost per meal
- Special meal indicators

### MealTimesDisplay Component
**Location:** `frontend/src/components/meal/MealTimesDisplay.tsx`

Features:
- Auto-loads meal times for specified date
- Responsive grid layout
- Loading and error states
- Formatted time display (AM/PM)
- Visual status indicators

---

## Database Schema

The `mealSchedules` table includes:
```
- openTime: When meal service opens
- closeTime: When meal service closes
- isOpen: Current open/closed status
- adminExtendedUntil: When admin manually extended the meal until
```

These fields allow:
- Tracking normal meal service hours
- Showing admin extensions (when meals are manually kept open longer)
- Real-time open/closed status for students
