# Abuqelemsis — Library Management System

Abuqelemsis is a lightweight library management system with two experiences:

- **Public Catalog (no login):** a read-only catalog that anyone can open (e.g., via a QR code).
- **Staff Portal (login required):** tools for librarians/admins to manage books, lending, inventory counts, and service logs.

## For Public Users (Public Catalog)

Public users can:

- **Search the library catalog** by title, author, or book code.
- **Browse and filter** by *Section* and *Content* (read-only browsing).
- **See availability at a glance** (e.g., available vs. borrowed / on-hold / damaged / missing).
- **Open the catalog from a share link or QR code** provided by the library.

## For Librarians & Admins (Staff Portal)

### Catalog & Organization

Staff can:

- **Add, edit, and manage books** (metadata like code, title, author, publisher, year, translator, donor, price, age range, etc.).
- **Manage book copies** and track copy-level status (available, borrowed, damaged, lost/missing).
- **Organize the collection** using **Sections** and **Contents**.
- **Import / export “Main Data” as Excel** for bulk updates and backups.
- **Generate printable library materials** (e.g., book cards and book pockets).

### Lending Management

Staff can:

- **Register and manage borrowers** (search, contact info, authorization/active status).  
  Note: borrower registration is restricted to **Admin/Super Admin** users.
- **Record book loans** with issue date and optional due date.
- **Mark returns** and keep a complete loan history (who issued/returned and when).
- **Record and resolve book incidents** (damaged, ripped, missing, other) with notes/action taken.  
  Unresolved incidents place affected copies **on hold** for lending until resolved.

### Inventory Counts

Staff can:

- **Start an inventory count** for a chosen section and date.
- **Count items progressively** (save progress) and add notes per item.
- **See expected vs. actual counts** with automatic difference/missing/increased calculations.
- **Export an inventory report to Excel** for records and follow-up.

### Librarian Journal & Attendance (Service Operations)

Staff can:

- **Assign serving-time slots** to librarians for each day/time window.
- **Log attendance** (arrival/opening/leave times) and service events/notes.
- **Capture journal entries** using configurable templates/fields (e.g., user/visitor metrics).
- **Review analytics** such as service coverage, punctuality/late arrivals, and traffic patterns (peak day/hour, trends).

### Users & Access Control

Admins can:

- **Create and manage portal users** with roles: **Super Admin**, **Admin**, **Librarian**.
- **Activate/deactivate accounts**, reset passwords, and remove users when needed.

## UI & Language

- **English and Amharic** UI.
- **Light/Dark theme** toggle.

