# Contract Management PWA

## Overview

A Progressive Web Application (PWA) for comprehensive contract lifecycle management, client relationship management, and document template generation. The system facilitates generating contracts from customizable HTML templates, collecting digital signatures, and managing client data. It is a full-stack TypeScript application with a mobile-first design, targeting professional business workflows. Key capabilities include role-based access control, multi-module architecture (Team, CRM, Planner), and company-wide settings with SMTP integration.

## User Preferences

Preferred communication style: Simple, everyday language.
Preferred language: Polish (Polski) - ALWAYS communicate in Polish.

## System Architecture

### Frontend Architecture

The frontend is built with React 18, TypeScript, and Vite. It uses Wouter for routing, TanStack Query for server state management, and Zustand for local authentication state. The UI is built with Shadcn/ui (Radix UI primitives) and styled using Tailwind CSS, adhering to a mobile-first responsive design. Custom CSS variables enable theming, and a design system inspired by Material Design and modern productivity tools is employed. Key design decisions include PWA capabilities, mobile bottom navigation, desktop sidebar navigation, Inter and JetBrains Mono fonts, and a consistent spacing system. Form state is managed with React Hook Form and Zod validation.

### Backend Architecture

The backend is an Express.js server, fully in TypeScript, using ESM modules. It has separate development and production entry points. RESTful APIs are exposed under `/api`, secured with JWT-based authentication and role-based authorization. Authentication uses Bcrypt for password hashing and JWT tokens.

### Role-Based Permission System

The system uses a modular permission matrix with 7 actions per module:
- **viewOwn** - Can view their own items
- **viewAll** - Can view all items
- **canCreate** - Can create new items
- **editOwn** - Can edit their own items
- **editAll** - Can edit all items
- **deleteOwn** - Can delete their own items
- **deleteAll** - Can delete all items

These actions apply to 4 modules: `contracts`, `clients`, `templates`, `users`.

Three default system roles are configured:
- **Admin** - Full access to all modules and system settings
- **Manager** - Can manage users and view all contracts, cannot edit templates or delete all
- **Handlowiec (Sales)** - Can only manage their own contracts and clients

User data structure uses `firstName` and `lastName` instead of `fullName`.

### Data Layer

Drizzle ORM is used for type-safe database interactions with PostgreSQL via Neon's serverless driver, including WebSocket support for connection pooling. A schema-first approach ensures shared types between client and server. The database schema includes `company_settings`, `roles`, `users`, `clients`, `templates`, and `contracts`. Contracts follow a status flow:
- `DRAFT` - Initial state, contract can be edited
- `PENDING_MANUAL_SIGNATURE` - Prepared for paper signing
- `PENDING_REMOTE_SIGNATURE` - Remote signing link sent, awaiting client signature
- `SIGNED_DIGITAL` - Signed electronically on-site
- `SIGNED_MANUAL` - Signed on paper, scan uploaded
- `SIGNED_REMOTE` - Signed remotely via email link

The system supports variable substitution in templates using `{{variable_name}}` placeholders, which are parsed and filled during contract generation.

### UI/UX Decisions

- **Color Schemes:** Supports light/dark mode via custom CSS variables.
- **Templates:** Customizable HTML document templates with variable placeholders.
- **Design Approaches:** Mobile-first, responsive design with clear navigation patterns (bottom nav for mobile, sidebar for desktop).
- **Font Stack:** Inter for UI, JetBrains Mono for technical data.
- **Spacing System:** Based on Tailwind units (2, 4, 6, 8, 12, 16).

### Technical Implementations

- **WYSIWYG Editor:** CKEditor 5 is integrated for professional template creation, supporting rich text, tables, and custom variable insertion buttons.
- **PDF Generation:** Puppeteer and Chromium are used to generate PDFs from contract HTML, including embedded signatures. PDFs are stored on the file system.
- **Digital Signatures:** `react-signature-canvas` captures digital signatures, which are validated by checking base64 data URL length.
- **Remote Electronic Signature:** Three-step process: (1) Generate secure link with configurable security (none, email+NIP verification, custom password), (2) Send email to client, (3) Client verifies, reviews contract, signs, and downloads PDF once. Token-based authentication with 7-day expiration. Public route `/public/sign/:token` accessible without login.
- **Auto-Sign Feature:** Users can save a signature and enable auto-signing for contracts.
- **Email Sending:** `nodemailer` is used for SMTP integration, supporting both company-wide and per-user SMTP configurations.
- **Module System:** Designed for future expansion with activatable modules (Team, CRM, Planner) controlled via `company_settings`.
- **Type Sharing:** Shared types between client and server via `@shared` path alias, utilizing Drizzle schema and Zod for validation.
- **Object Storage:** Replit Object Storage is used for file uploads (company logos). Files are uploaded via presigned URLs and served via `/objects/` endpoint. Logo URLs are persisted as absolute URLs in the database.
- **Document Variables:** Template placeholders support `{{logo_firmy}}` for company logo (with optional date display) and `{{stopka_firmy}}` for document footer HTML.

## External Dependencies

- **Database:** `@neondatabase/serverless` (PostgreSQL driver), `drizzle-orm`
- **Authentication:** `bcrypt`, `jsonwebtoken`
- **UI Components:** `@radix-ui/*`, `tailwindcss`, `class-variance-authority`, `lucide-react`
- **Forms & Validation:** `zod`, `react-hook-form`, `@hookform/resolvers`
- **WYSIWYG Editor:** `ckeditor5`, `@ckeditor/ckeditor5-react`
- **Digital Signature:** `react-signature-canvas`
- **Email:** `nodemailer`
- **PDF Generation:** `puppeteer`, `chromium`
- **Development Tools:** `tsx`, `esbuild`, `drizzle-kit`