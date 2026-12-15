# Hospital Management System - Frontend

React-based frontend for the Hospital Management System.

## Features

- **Authentication**: JWT-based login with token management
- **Protected Routes**: Role-based access control
- **API Integration**: Axios with request/response interceptors
- **TypeScript**: Full TypeScript support for type safety
- **Responsive Design**: Mobile-optimized UI components

## Project Structure

```
frontend/
├── public/
│   └── index.html              # HTML entry point
├── src/
│   ├── components/
│   │   └── auth/
│   │       ├── Login.tsx        # Login form component
│   │       ├── Login.module.css # Login styling
│   │       └── ProtectedRoute.tsx # Route guard
│   ├── context/
│   │   └── AuthContext.tsx      # Authentication context
│   ├── hooks/
│   │   └── useAuth.ts           # Auth context hook
│   ├── pages/
│   │   ├── LoginPage.tsx        # Login page wrapper
│   │   └── DashboardPage.tsx    # Dashboard (protected)
│   ├── services/
│   │   └── api.service.ts       # Axios API client
│   ├── App.tsx                  # Main app component
│   └── index.tsx                # React entry point
├── package.json
├── tsconfig.json
└── README.md
```

## Setup

### Prerequisites

- Node.js 16+ or npm 8+
- Backend API running on `http://localhost:3000`

### Installation

```bash
cd frontend
npm install
```

### Environment Variables

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
```

Configure the API URL:

```
REACT_APP_API_URL=http://localhost:3000
```

### Running the App

**Development Mode** (with hot reload):

```bash
npm start
```

Opens [http://localhost:3000](http://localhost:3000) in the browser.

**Build for Production**:

```bash
npm run build
```

## Authentication Flow

### 1. Login Page

- User navigates to `/login` or is redirected if not authenticated
- Enters email and password
- Form validates inputs (email format, required fields)
- Submits credentials to `/api/auth/login`

### 2. Token Management

- Backend returns `accessToken` and user data
- Both stored in `localStorage` by `AuthContext`
- Token automatically injected in subsequent API requests

### 3. Protected Routes

- Routes wrapped with `<ProtectedRoute>` component
- If not authenticated → redirect to `/login`
- If authenticated but insufficient role → show access denied
- Otherwise → render protected content

### 4. Logout

- User clicks logout button in dashboard
- State and localStorage cleared
- Redirect to `/login`

### 5. Token Expiration

- API returns 401 → response interceptor handles it
- User automatically logged out
- Redirect to `/login`

## API Service

The `api.service.ts` provides an Axios instance with:

### Request Interceptor

```typescript
// Auto-injects Bearer token
Authorization: `Bearer ${token}`
```

### Response Interceptor

```typescript
// Handles 401 responses
- Clear localStorage
- Redirect to /login
```

### Logging

All requests and responses logged to browser console for debugging.

### Usage Example

```typescript
import apiClient from '../../services/api.service';

// GET request
const response = await apiClient.get('/api/patients');

// POST request
const response = await apiClient.post('/api/visits', {
  patientId: 1,
  doctorId: 2,
  visitDate: '2024-01-15',
  visitTime: '09:00'
});

// Error handling
try {
  const data = await apiClient.get('/api/data');
} catch (error) {
  // Handle error
}
```

## Components

### AuthContext

Manages global authentication state:

```typescript
interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
}
```

### useAuth Hook

Access auth context in any component:

```typescript
const { user, isAuthenticated, login, logout } = useAuth();
```

### Login Component

Login form with validation and error handling:

- Email/password inputs
- Show/hide password toggle
- Form validation
- Error display
- Loading state

### ProtectedRoute Component

Wraps routes to enforce authentication and roles:

```typescript
<ProtectedRoute requiredRoles={['DOCTOR', 'HEAD_DOCTOR']}>
  <SomeProtectedComponent />
</ProtectedRoute>
```

## Testing Authentication

### Demo Credentials

The login form displays demo credentials:

```
Email: doctor@hospital.com
Password: password123
```

### Manual Testing

1. Start the backend: `cd backend && npm run dev`
2. Start the frontend: `cd frontend && npm start`
3. Navigate to `http://localhost:3000`
4. Login with demo credentials
5. Verify dashboard loads with user info
6. Test logout functionality
7. Verify redirect to login when accessing protected routes while logged out

## Troubleshooting

### CORS Errors

- Ensure backend CORS is configured: `frontend URL in backend CORS whitelist`
- Backend default: `http://localhost:3000` (frontend port 3000)

### Token Not Persisting

- Check browser localStorage (`F12 → Application → Storage → Local Storage`)
- Verify `accessToken` and `user` keys are set
- Clear cache and try again

### API Requests Failing

- Check browser console for API errors
- Verify backend is running on `REACT_APP_API_URL`
- Check network tab to see request details

### Login Not Working

- Verify email/password format in backend
- Check backend `/api/auth/login` endpoint
- See backend logs for authentication errors

## Next Steps

- Implement patient management pages
- Implement doctor management pages
- Implement ward management pages
- Implement admission pages
- Implement visit scheduling pages
- Implement exam management pages
- Implement reports and analytics dashboard
- Add user profile page
- Add settings page
- Add notification system
