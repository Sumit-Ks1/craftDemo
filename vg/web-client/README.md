# VG Global Logistics - Web Client

React + TypeScript + Vite web application for VG Global Logistics.

## Structure

```
web-client/
├── src/
│   ├── components/      # UI components
│   │   ├── layout/      # Layout components
│   │   └── ui/          # shadcn/ui components
│   ├── hooks/           # Custom React hooks
│   ├── lib/             # Utilities and API client
│   │   ├── api/         # API client modules
│   │   ├── api-client.ts # Base HTTP client
│   │   ├── auth.tsx     # Auth context
│   │   ├── supabase.ts  # Supabase client (storage/realtime only)
│   │   └── utils.ts     # Utility functions
│   ├── pages/           # Page components
│   │   ├── admin/       # Admin dashboard pages
│   │   ├── agent/       # Agent pages
│   │   ├── business/    # Business customer pages
│   │   └── customer/    # Individual customer pages
│   ├── App.tsx          # Root component with routing
│   ├── main.tsx         # Application entry point
│   └── index.css        # Global styles
├── package.json
├── vite.config.ts
└── tailwind.config.ts
```

## Setup

1. Install dependencies:
   ```bash
   cd web-client
   npm install
   ```

2. Create `.env` file:
   ```bash
   cp .env.example .env
   ```

3. Configure environment variables:
   ```env
   VITE_API_URL=http://localhost:3001/api
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

4. Run development server:
   ```bash
   npm run dev
   ```

5. Build for production:
   ```bash
   npm run build
   ```

## API Client Usage

The API client provides type-safe methods for all backend endpoints:

```typescript
import { authApi, bookingApi, verificationApi } from '@/lib/api';

// Authentication
const response = await authApi.signIn(email, password);
await authApi.signOut();
const { user, profile, role } = await authApi.getMe();

// Bookings
const bookings = await bookingApi.getMyBookings();
const newBooking = await bookingApi.create({
  pickupAddress: '...',
  dropoffAddress: '...',
  vehicleType: 'van',
  paymentMethod: 'cash',
});

// Documents
const docs = await verificationApi.getMyDocuments();
await verificationApi.createDocument({
  entityType: 'customer',
  entityId: userId,
  documentType: 'ID',
  fileName: 'id.pdf',
  fileUrl: 'https://...',
});
```

## Authentication Flow

The app uses JWT tokens stored in localStorage:

1. User signs in → Backend returns access + refresh tokens
2. API client automatically adds `Authorization: Bearer <token>` header
3. On 401 response, client attempts to refresh token
4. If refresh fails, user is redirected to login

## Deployment

### Static Hosting (Vercel, Netlify, etc.)

1. Build the application:
   ```bash
   npm run build
   ```

2. Deploy the `dist` folder

3. Configure environment variables in your hosting platform:
   ```
   VITE_API_URL=https://your-backend-api.com/api
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

### Nginx Configuration

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/web-client/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://backend:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```
