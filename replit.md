# Overview

This project is a pnpm workspace monorepo written in TypeScript, designed to manage a reservation and repair service platform. It comprises an API server, an admin panel, an expert mobile application, and a customer mobile application. The platform aims to streamline the repair service process from reservation to payment and notification, focusing on an intuitive user experience for both service providers and customers.

**Key Capabilities:**
- **Reservation Management**: Customers can book repair services, and experts can manage these reservations through various statuses (pending, confirmed, in-progress, completed).
- **Escrow Payment System**: Secure payment processing with escrow functionality, allowing customers to pay and funds to be held until service completion.
- **Real-time Notifications**: A comprehensive notification system informs users and experts about reservation updates, payment requests, and repair progress.
- **Chat Functionality**: Integrated chat allows direct communication between customers and experts.
- **Repair Progress Tracking**: Experts can update repair steps, and customers can track the progress of their service.
- **Review and Dispute System**: Customers can leave reviews, and experts can dispute unfair ratings.
- **Admin Panel**: A web-based interface for managing shops, experts, users, memberships, and platform content.

The project's vision is to become a leading platform for connecting users with qualified repair services, offering transparency, convenience, and security throughout the service lifecycle.

# User Preferences

I prefer clear and concise communication. When making changes, please prioritize the established architectural patterns and design decisions. For any major modifications or new feature implementations, please ask for confirmation before proceeding. I value iterative development and detailed explanations for complex solutions. Please avoid making changes to any files within the `artifacts/admin` directory unless explicitly instructed.

# System Architecture

The project is structured as a pnpm workspace monorepo, enforcing a modular and scalable architecture.

**Core Technologies**:
- **Monorepo Tool**: pnpm workspaces
- **Backend**: Node.js 24, Express 5, PostgreSQL, Drizzle ORM
- **Frontend (Admin)**: React, Vite
- **Frontend (Mobile Apps)**: Expo React Native
- **TypeScript**: Version 5.9 across all packages
- **API Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API Codegen**: Orval (from OpenAPI spec)
- **Bundling**: esbuild (CJS bundle for API server)

**Monorepo Structure**:
- `artifacts/`: Contains deployable applications (API server, Admin, Expert App, Customer App).
- `lib/`: Houses shared libraries like `api-spec`, `api-client-react`, `api-zod`, and `db`.
- `scripts/`: Holds utility scripts for various development and maintenance tasks.

**Database Design**:
- PostgreSQL is used with Drizzle ORM.
- A single schema file (`lib/db/src/schema/index.ts`) defines all tables: `shops`, `experts`, `memberships`, `serviceTemplates`, `reservations`, `inquiries`, `users`, `reviews`, `expertServices`, `favorites`, `chatRooms`, `messages`, `userAddresses`, `notices`, `expertSchedules`, `reviewDisputes`, `payment_requests`, and `user_notifications`.
- Key tables have specific fields for managing reservations (`totalPrice`, `repairStep`, `completionDate`), expert profiles (`careerStartYear`, `bio`, `schedulingInterval`, `businessHoursJson`), and payment requests (`basePrice`, `extraAmount`, `extraReason`, `totalAmount`, `status`).

**API Design**:
- **`api-server`**: Express 5 based, with routes separated for admin and application-specific functionalities.
- **Authentication**: Admin panel uses session-based authentication. Mobile applications use JWT-based authentication with role-based access control (user/expert).
- **Validation**: Requests and responses are validated using Zod schemas generated from an OpenAPI specification.
- **File Uploads**: Supports image uploads with static serving from the API server.

**SMS Authentication (다날 연동)**:
- 다날 SMS 인증 API 연동 완료 (`artifacts/api-server/src/lib/danal-sms.ts`)
- 환경변수: `DANAL_CPID`, `DANAL_CP_PWD`, `DANAL_SENDER_NUMBER`, `DANAL_SMS_URL`
- `DANAL_SMS_URL` 기본값: `https://sms.goni.me/` (다날 포털에서 제공하는 정확한 엔드포인트로 교체 필요)
- 회원가입 `send-otp` 라우트: 다날 설정 시 실제 SMS 발송, 미설정 시 개발 모드 fallback
- 전화번호 중복 체크 (`checkDuplicate: true`) 기능 추가

**UI/UX Decisions**:
- **Expert App**: Complete UI redesign implemented across 19 Figma screens. Primary color scheme changed to green (#2DB25E) for consistency with the customer app.
- **Customer App**: Features a 5-tab bottom navigation with intuitive screens for home, map, favorites, reservations, and profile.
  - **Desktop View (768px+)**: Full desktop layout redesign across all major pages:
    - `DesktopNav` (fixed GNB): logo → inline search bar → nav links → bell/cart/avatar actions, with a secondary category quicklinks bar (가방/시계/신발/의류/안경/주얼리/리폼)
    - `DESKTOP_NAV_HEIGHT = 92px` (56px nav row + 36px category bar)
    - `DesktopNav` rendered at root `_layout.tsx` level, appearing on all pages (tabs + non-tab)
    - `shop/[shopId].tsx`: 2-column desktop layout with hero banner + left info/reviews + right sticky experts sidebar
    - `search.tsx`: left category filter sidebar + right 2-column search results with thumbnail cards
    - `booking.tsx`: 2-column form (left: date/time/note, right: sticky order summary + submit)
    - Other pages (favorites, reservations, my, category, expert, cart, map) retain existing desktop layouts
    - Mobile layouts (<768px) are unchanged throughout
    - Reusable components: `components/desktop/DesktopShell.tsx` (wraps page content with DesktopNav), `lib/desktopStyles.ts` (shared D_TOKENS, dCard, dLoginBox tokens)
    - Deleted: `DesktopSidebar.tsx`, `DesktopLoginGate.tsx`, 5 panel files (all logic now inlined per-page)
- **Shared Components**: Utilizes shared components like `Header` for consistency across applications.
- **Notifications**: Integrated notification screens with icons and swipe-to-delete functionality.
- **Payment Flow**: Dedicated sections for payment requests and detailed payment information in both expert and customer apps.

**Key Feature Specifications**:
- **Escrow Payment**: `payment_requests` table tracks payment lifecycle (PENDING, HELD, RELEASED, CANCELLED, REFUNDED). API endpoints facilitate creation, cancellation, and payment of requests.
- **Customer Notifications**: `user_notifications` table stores various notification types (reservation confirmed/canceled, repair step changed, payment requested, repair completed). API endpoints for listing, reading, and deleting notifications.
- **Repair Result**: `reservationsTable` includes `repairContent` (text) and `repairImageUrls` (JSONB string array). API supports saving repair results with multiple images.
- **Expert Scheduling**: `expertSchedulesTable` manages per-date slot availability, including holidays and available slots.
- **Chat System**: Real-time chat with polling for message updates in the expert app.
- **Settlement Flow**: Experts can request settlement via `/api/app/reservations/:id/payment/request-settlement`. Admin can approve at `/api/reservations/:id/payment/release`. `settlementRequestedAt` tracks request time.
- **Shop Application System**: `shop_applications` table stores franchise applications from the landing website. Public endpoint `POST /api/public/shop-apply` (no auth). Admin manages via `GET/PATCH /api/shop-applications`. Dashboard shows `pendingApplications` count.
- **Landing Website** (`artifacts/website`): React+Vite landing page at `/website/` with Hero, Features, How-It-Works, App Download, and Application Form sections. Primary color: #2DB25E.

# External Dependencies

- **PostgreSQL**: Primary database for all persistent data.
- **Drizzle ORM**: Object-Relational Mapper for interacting with PostgreSQL.
- **Express**: Web application framework for the API server.
- **React**: JavaScript library for building user interfaces (Admin panel).
- **Expo React Native**: Framework for building universal native apps (Expert and Customer apps).
- **Zod**: TypeScript-first schema declaration and validation library.
- **Orval**: OpenAPI to client code generator.
- **bcryptjs**: Library for hashing passwords.
- **jsonwebtoken**: Library for implementing JSON Web Tokens for authentication.
- **S3-compatible storage**: Used for storing uploaded images (implied by image upload functionality).