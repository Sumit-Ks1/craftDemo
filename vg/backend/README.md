# VG Global Logistics - Backend Server

Express.js backend server with MVC architecture that interfaces with Supabase.

## Structure

```
backend/
├── src/
│   ├── config/          # Environment configuration with Zod validation
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Auth, error handling, validation
│   ├── models/          # Zod schemas and validators
│   ├── routes/          # API route definitions
│   ├── services/        # Business logic and Supabase operations
│   └── index.ts         # Express server entry point
├── supabase/
│   ├── config.toml      # Supabase project configuration
│   ├── functions/       # Supabase Edge Functions (Deno)
│   │   ├── send-phone-otp/
│   │   └── verify-phone-otp/
│   └── migrations/      # PostgreSQL database migrations
├── package.json
├── tsconfig.json
└── .env.example
```

## Setup

1. Install dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Create `.env` file from example:
   ```bash
   cp .env.example .env
   ```

3. Configure environment variables:
   ```env
   PORT=3001
   NODE_ENV=development
   FRONTEND_URL=http://localhost:5173
   
   # Supabase
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your-anon-key
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   
   # Twilio (for OTP)
   TWILIO_ACCOUNT_SID=your-account-sid
   TWILIO_AUTH_TOKEN=your-auth-token
   TWILIO_MESSAGING_SERVICE_SID=your-messaging-service-sid
   ```

4. Run in development:
   ```bash
   npm run dev
   ```

5. Build for production:
   ```bash
   npm run build
   npm start
   ```

## Supabase CLI Commands

The Supabase folder is located inside the backend for industry-standard monorepo structure.

```bash
# Link to your Supabase project (first time setup)
npm run supabase:link

# Push database migrations to remote Supabase
npm run db:push:linked

# Create a new migration
npm run db:migrate:new <migration-name>

# View migration status
npm run db:status

# Deploy Edge Functions
npm run functions:deploy

# Serve Edge Functions locally
npm run functions:serve

# Start local Supabase (requires Docker)
npm run supabase:start

# Stop local Supabase
npm run supabase:stop
```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/signin` - Sign in
- `POST /api/auth/signout` - Sign out (requires auth)
- `POST /api/auth/refresh` - Refresh access token
- `GET /api/auth/me` - Get current user (requires auth)

### OTP Verification
- `POST /api/otp/send` - Send OTP to phone (requires auth)
- `POST /api/otp/verify` - Verify OTP code (requires auth)

### Bookings
- `GET /api/bookings` - Get all bookings (admin only)
- `GET /api/bookings/my` - Get user's bookings (requires auth)
- `GET /api/bookings/:id` - Get booking by ID (requires auth)
- `POST /api/bookings` - Create booking (requires auth)
- `PATCH /api/bookings/:id/status` - Update status (admin only)
- `DELETE /api/bookings/:id` - Delete booking (admin only)

### Verifications
- `GET /api/verifications/documents` - Get all documents (admin only)
- `GET /api/verifications/documents/my` - Get user's documents (requires auth)
- `POST /api/verifications/documents` - Upload document (requires auth)
- `PATCH /api/verifications/documents/:id/status` - Update status (admin only)
- `GET /api/verifications/requests` - Get all requests (admin only)
- `POST /api/verifications/requests` - Create request (requires auth)
- `PATCH /api/verifications/requests/:id/status` - Update status (admin only)

### Drivers (admin/agent only)
- `GET /api/drivers`
- `GET /api/drivers/:id`
- `POST /api/drivers`
- `PATCH /api/drivers/:id`
- `DELETE /api/drivers/:id`

### Vehicles (admin/agent only)
- `GET /api/vehicles`
- `GET /api/vehicles/available`
- `GET /api/vehicles/:id`
- `POST /api/vehicles`
- `PATCH /api/vehicles/:id`
- `DELETE /api/vehicles/:id`

### Trips (admin/agent only)
- `GET /api/trips`
- `GET /api/trips/:id`
- `POST /api/trips`
- `PATCH /api/trips/:id/status`
- `PATCH /api/trips/:id/assign`
- `DELETE /api/trips/:id`

### Payments (admin only)
- `GET /api/payments`
- `GET /api/payments/:id`
- `POST /api/payments`
- `PATCH /api/payments/:id/status`
- `DELETE /api/payments/:id`

### Profiles
- `GET /api/profiles/me` - Get own profile (requires auth)
- `PATCH /api/profiles/me` - Update own profile (requires auth)
- `GET /api/profiles` - Get all profiles (admin only)
- `PATCH /api/profiles/:id/status` - Update status (admin only)

## Deployment

### Docker

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/index.js"]
```

### Environment Variables for Production

```env
PORT=3001
NODE_ENV=production
FRONTEND_URL=https://your-frontend-domain.com
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_MESSAGING_SERVICE_SID=your-messaging-service-sid
```
