# Requirements Document

## 1. Application Overview

**Application Name**: SKY HIGH Business Hub

**Application Description**: A dual-zone business management system for managing two separate businesses under one platform: a Restaurant (food and beverage operations) and a Gamezone (thrill adventure activities including VR, bowling, arcade). Each zone operates independently with its own user accounts, sales tracking, expense management, cash book, employee advances, and activity monitoring.

## 2. Users and Usage Scenarios

### 2.1 Target Users

- **Owner**: Has access to both zones, can switch between Restaurant and Gamezone, manages employees, approves change requests, views all data
- **Employee**: Zone-specific access (either Restaurant or Gamezone), performs daily operations, submits data entries, manages assigned tasks

### 2.2 Core Usage Scenarios

- Owner monitors daily sales and expenses across both zones
- Employees record daily sales entries, expenses, and cash handling
- Owner and employees track cash flow through cash book
- Owner manages employee advance payments and repayments
- Employees request permission to edit locked entries
- Owner manages inventory for Restaurant zone
- Users receive real-time notifications for important events

## 3. Page Structure and Functionality

### 3.1 Page Hierarchy

```
SKY HIGH Business Hub
├── Login Page
├── Zone Selection Page (Owner only)
├── Dashboard
├── Daily Entry Management
├── Monthly Summary
├── Cash Book
├── History
├── Employee Advance Management
├── Notification Center
├── Activity Log
├── Inventory Management (Restaurant only)
└── Settings
    └── User Management (Owner only)
```

### 3.2 Login Page

**Purpose**: User authentication and zone selection

**Functionality**:
- User selects role type: Employee or Owner
- User enters employee ID and password
- Owner selects business zone after successful login (Restaurant or Gamezone)
- Employee is automatically assigned to their designated zone
- System validates credentials and grants access
- Failed login attempts are tracked and limited

### 3.3 Zone Selection Page

**Purpose**: Allow owner to choose which business zone to manage

**Functionality**:
- Display two zone options: Restaurant and Gamezone
- Owner selects desired zone
- System loads zone-specific data and interface
- Owner can switch zones at any time

### 3.4 Dashboard

**Purpose**: Overview of daily business performance

**Functionality**:
- Select date to view data
- Display key performance indicators:
  - Total Sale (sum of all sales)
  - Cash Sale (physical cash received)
  - Digital Sale (UPI and online payments)
  - Total Expense (sum of all expenses)
  - Net Cash (cash sale minus expenses)
- Show cash denomination breakdown (notes and handover)
- Display expense breakdown by category
- Show sales trend chart for last 7 days
- All data is zone-specific

### 3.5 Daily Entry Management

**Purpose**: Record and manage daily sales, expenses, and cash handling

**Functionality**:
- Select date for entry
- Record sales data:
  - Store Sale
  - School Trip Sale
  - Other Sale
  - UPI Payment
  - Online Payment (Razorpay)
- Add multiple expense entries with type and amount
- Record cash notes breakdown by denomination and count
- Record cash handover breakdown by denomination and count
- Add remark/notes for the day
- Upload supporting documents or images
- Save entry data
- View last edited information (user and time)
- Entry locking rules:
  - Employees cannot edit entries older than 2 days
  - Employees can request permission to edit locked entries
  - Owner can edit any entry at any time

### 3.6 Monthly Summary

**Purpose**: View aggregated monthly business data

**Functionality**:
- Select month and year
- Display table with all daily entries for selected month
- Show columns: Date, Store Sale, School Trip, Other Sale, UPI, Razorpay, Total Sale, Total Expense, Net Cash
- Display totals row at bottom
- Export summary as PDF document

### 3.7 Cash Book

**Purpose**: Track all cash inflows and outflows

**Functionality**:
- View list of all cash transactions
- Add new cash entry:
  - Select type: Cash In or Cash Out
  - Enter amount
  - Select or create category
  - Enter payer name (for Cash In)
  - Add notes
  - Record date and time
- Edit existing entry
- Delete entry
- Display running balance
- Filter entries by date range
- Manage categories:
  - Add new category
  - Edit category name
  - Delete category
- Export cash book as PDF

### 3.8 History

**Purpose**: View and search historical daily entries

**Functionality**:
- Display paginated list of all daily entries (20 entries per page)
- Filter entries by:
  - Date range
  - Sales amount range
  - Expense amount range
- Search entries by remark text
- Sort entries by date or amount
- View entry details

### 3.9 Employee Advance Management

**Purpose**: Track employee advance payments and repayments

**Functionality**:
- View list of employee profiles with advance balances
- Create new employee advance profile:
  - Enter employee ID
  - Enter employee name
  - Enter role
- View employee advance details:
  - Total advance amount
  - List of all advance records
  - Repayment status
- Add new advance record:
  - Enter amount
  - Enter reason
  - Record date and time
- Mark advance as repaid
- Delete advance record
- Filter records by:
  - Repayment status (All/Pending/Repaid)
  - Date range
- Export employee advance report as PDF

### 3.10 Notification Center

**Purpose**: Receive and manage system notifications

**Functionality**:
- Display notification count badge
- View list of all notifications
- Notification types:
  - Data change alerts
  - Change request submissions
  - Change request approvals/rejections
  - System updates
- Mark individual notification as read
- Mark all notifications as read
- Delete notifications
- For change requests:
  - View request details (date, reason, requester)
  - Approve request (Owner only)
  - Reject request (Owner only)

### 3.11 Activity Log

**Purpose**: Track all user actions in the system

**Functionality**:
- Display chronological list of all activities
- Show activity details:
  - User name
  - Action performed
  - Field modified
  - New value
  - Date and time
- Filter activities by:
  - User
  - Action type
  - Date range
- Clear all logs (Owner only)

### 3.12 Inventory Management (Restaurant Zone Only)

**Purpose**: Manage food and beverage inventory

**Functionality**:
- View list of all inventory items
- Display item information:
  - Name
  - Category
  - Current quantity
  - Unit of measurement
  - Minimum quantity threshold
  - Cost per unit
  - Status indicator (sufficient/low stock)
- Add new inventory item:
  - Enter name
  - Select category
  - Enter initial quantity
  - Select unit
  - Set minimum quantity alert level
  - Enter cost per unit
- Edit item details
- Delete item
- Restock item:
  - Enter quantity added
  - Add notes
- Record stock usage:
  - Enter quantity used
  - Select usage type
  - Add notes
- View usage history for each item
- Filter items by:
  - Category
  - Stock status
- Export inventory report as PDF

### 3.13 User Management (Owner Only)

**Purpose**: Manage employee accounts and permissions

**Functionality**:
- View list of all users
- Add new employee:
  - Generate or enter employee ID
  - Enter name
  - Set initial password
  - Assign zone (Restaurant or Gamezone)
  - Set role (Employee)
- Edit user permissions:
  - Toggle access to specific features/pages
- Enable or disable user account
- Change user password
- Delete user account
- Filter users by zone

## 4. Business Rules and Logic

### 4.1 Zone Separation

- Each zone (Restaurant and Gamezone) maintains completely separate data
- Users are assigned to specific zones (except Owner)
- Owner can access both zones but views one zone at a time
- Data from one zone is never visible when viewing another zone

### 4.2 Entry Locking and Change Requests

- Daily entries are automatically locked after 2 days for employees
- Locked entries cannot be edited by employees
- Employees can submit change request with reason to edit locked entry
- Owner receives notification of change request
- Owner can approve or reject change request
- Upon approval, the specific date is temporarily unlocked for the requesting employee
- Owner can edit any entry at any time without restrictions

### 4.3 Cash Calculations

- Total Sale = Store Sale + School Trip Sale + Other Sale + UPI Payment + Razorpay Payment
- Cash Sale = Store Sale + School Trip Sale + Other Sale
- Digital Sale = UPI Payment + Razorpay Payment
- Net Cash = Cash Sale - Total Expense
- Cash Book Balance = Sum of all Cash In entries - Sum of all Cash Out entries

### 4.4 Inventory Alerts (Restaurant Only)

- System monitors inventory quantity against minimum quantity threshold
- When current quantity falls below minimum quantity, item status changes to \"Low Stock\"
- Low stock items are highlighted in inventory list

### 4.5 User Permissions

- Owner has full access to all features in both zones
- Employee permissions are configurable per user
- Default employee permissions include: Dashboard, Daily Entry, Cash Book, Advance Management, Notifications
- Owner-only features: User Management, Activity Log clearing, Change Request approval
- Restaurant-only feature: Inventory Management

### 4.6 Real-time Data Synchronization

- When any user makes a change, all other users viewing the same zone see updates immediately
- Synchronization applies to: Daily entries, Cash book, Advances, Notifications, Inventory, User accounts
- System displays connection status indicator (Connected/Syncing/Offline)

### 4.7 Activity Logging

- All user actions are automatically logged
- Logged actions include: Login, Data entry, Edit, Delete, Approval, Rejection
- Each log entry records: User, Action, Field, Value, Date, Time
- System automatically maintains most recent 500 log entries per zone

## 5. Exceptions and Edge Cases

| Scenario | Handling |
|----------|----------|
| User enters invalid credentials | Display error message, increment failed attempt counter, lock account after 5 failed attempts |
| Employee attempts to edit locked entry | Display lock message, show \"Request Change\" button |
| Owner approves change request | Unlock specified date for requesting employee, send notification |
| Owner rejects change request | Send rejection notification with reason |
| User loses internet connection | Display offline indicator, queue changes locally, sync when reconnected |
| Multiple users edit same entry simultaneously | Last save wins, notify other users of conflict |
| Inventory quantity becomes negative | Prevent usage transaction, display error message |
| User attempts to delete entry with dependencies | Display warning, require confirmation |
| File upload exceeds size limit | Display error message, reject upload |
| User session expires | Redirect to login page, preserve unsaved changes in local storage |
| Owner deletes user account | Deactivate account, preserve historical data, reassign logged activities to \"Deleted User\" |
| Date selection is in future | Allow selection for planning purposes, mark as draft entry |
| Cash denomination count is inconsistent with total | Display warning, require user confirmation |

## 6. Acceptance Criteria

1. Owner logs in, selects Restaurant zone, views dashboard showing today's sales summary
2. Employee logs in, navigates to Daily Entry page, enters sales data and expenses for current date, saves entry
3. Owner navigates to Notification Center, views change request from employee, approves request
4. Employee navigates to Cash Book, adds new Cash Out entry with category and amount, views updated balance
5. Owner switches to Gamezone zone, views separate dashboard with Gamezone-specific data
6. Owner navigates to User Management, adds new employee account with specific permissions
7. Employee (Restaurant) navigates to Inventory, records stock usage for an item, views updated quantity
8. Owner navigates to Monthly Summary, selects previous month, exports summary as PDF

## 7. Out of Scope for Current Release

- Multi-language support
- Mobile native applications (iOS/Android)
- Customer-facing features (online ordering, reservations, booking)
- Integration with external accounting software
- Payroll management
- Supplier management
- Purchase order system
- Recipe management
- Table management for restaurant
- Game machine monitoring for gamezone
- Customer loyalty program
- Marketing campaign management
- Multi-location support
- Franchise management
- Advanced analytics and business intelligence dashboards
- Automated backup and restore functionality
- Custom report builder
- Email notifications
- SMS notifications
- Biometric authentication
- Two-factor authentication
- Audit trail export
- Data import from external sources
- API for third-party integrations