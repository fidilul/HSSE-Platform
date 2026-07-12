# Radial - Construction Management Platform

## Overview

Radial is a bilingual (English/Arabic) construction management Single Page Application (SPA) built for managing construction projects, safety violations, work permits, and manpower tracking. The platform features role-based access control with four distinct user roles: Project Manager, Safety Manager, Safety Officer, and Subcontractor. Each role gets a tailored dashboard view.

The application flow follows: Project Selection → User Identity (Main Contractor vs Subcontractor) → Login (with role selection for Main Contractors) → Role-specific Dashboard.

Key features include:
- **Project Manager**: Progress bars, manpower stats, delay alerts
- **Safety Manager**: Admin view for managing engineers and approving deductions
- **Safety Officer**: Mobile-optimized violation reporting with photo capture
- **Subcontractor Portal**: Permit Center (PTW + Gate Pass with vehicle/driver details), Observations, Violations/Penalties
- Full RTL/LTR support with instant language switching

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React with TypeScript, using Vite as the build tool
- **Routing**: Wouter (lightweight client-side router)
- **State Management**: Zustand for auth state (persisted to localStorage), TanStack React Query for server state/caching
- **UI Components**: shadcn/ui (new-york style) with Radix UI primitives, styled with Tailwind CSS
- **Charts**: Recharts for dashboard visualizations
- **Animations**: Framer Motion for page transitions
- **Fonts**: Google Fonts - Outfit (display/headings), Cairo (Arabic text support)
- **Internationalization**: Custom React context (`use-language` hook) with inline translation dictionary supporting English and Arabic, including RTL layout direction switching
- **Path aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Backend
- **Runtime**: Node.js with Express 5
- **Language**: TypeScript, compiled with tsx (dev) and esbuild (production)
- **API Design**: RESTful JSON API, routes defined in `shared/routes.ts` with Zod schemas for input validation and response typing. The `api` object in shared/routes acts as a typed API contract between client and server.
- **Storage Layer**: `IStorage` interface in `server/storage.ts` with `DatabaseStorage` implementation using Drizzle ORM. This abstraction allows swapping storage backends.

### Database
- **Database**: PostgreSQL (required, connection via `DATABASE_URL` environment variable)
- **ORM**: Drizzle ORM with `drizzle-zod` for schema-to-Zod validation
- **Schema**: Defined in `shared/schema.ts` — tables include `users`, `projects`, `violations`, `permits`, `manpower_logs`, `observations`
- **Migrations**: Managed via `drizzle-kit push` (`npm run db:push`)
- **Session Store**: connect-pg-simple available for session management

### Shared Code
The `shared/` directory contains code used by both client and server:
- `schema.ts`: Drizzle table definitions, insert schemas, and TypeScript types
- `routes.ts`: API route definitions with paths, methods, Zod input/output schemas — serves as a typed contract

### Build & Deploy
- **Dev**: `npm run dev` runs tsx with Vite dev server middleware (HMR enabled)
- **Production Build**: `npm run build` runs Vite for client → `dist/public/`, esbuild for server → `dist/index.cjs`
- **Production Start**: `npm start` serves the built assets with Express static file serving and SPA fallback

### Authentication
- Simple username/password authentication (no hashing currently — passwords stored in plain text)
- Client-side auth state persisted via Zustand with localStorage
- Role-based access: roles are `project_manager`, `safety_manager`, `safety_officer`, `subcontractor`
- Main contractor login flow includes a role dropdown selector; subcontractor flow is direct login

## External Dependencies

### Required Services
- **PostgreSQL Database**: Must be provisioned and connected via `DATABASE_URL` environment variable. Used for all persistent data storage.

### Key NPM Packages
- **drizzle-orm** + **drizzle-kit**: Database ORM and migration tooling
- **express**: HTTP server framework (v5)
- **zod** + **drizzle-zod**: Runtime validation and schema generation
- **@tanstack/react-query**: Server state management and caching
- **zustand**: Client-side state management (auth)
- **wouter**: Client-side routing
- **recharts**: Dashboard chart components
- **framer-motion**: UI animations
- **date-fns**: Date formatting utilities
- **shadcn/ui ecosystem**: Radix UI primitives, class-variance-authority, clsx, tailwind-merge, lucide-react icons
- **react-hook-form** + **@hookform/resolvers**: Form handling with Zod validation

### Replit-specific
- `@replit/vite-plugin-runtime-error-modal`: Runtime error overlay in development
- `@replit/vite-plugin-cartographer` and `@replit/vite-plugin-dev-banner`: Dev-only Replit integration plugins