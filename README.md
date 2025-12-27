# Boutique Luxe Manager

A comprehensive web-based management system for boutiques to track bills, dupattas (shawls), employee salaries, and expenses. Built with React, TypeScript, and Supabase.

## Features

- **Bill Management**: Create and track customer bills with services and payments
- **Dupatta Tracking**: Manage dupatta orders with order dates and delivery status
- **Salary Management**: Keep track of worker salaries and payment history
- **Expense Tracking**: Record and categorize business expenses
- **Dashboard**: View key performance indicators (KPIs) and recent activity
- **Insights**: Analyze business metrics and trends
- **User Authentication**: Secure login with Supabase Auth
- **Multi-user Support**: Each user has isolated data

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite
- **UI Components**: Shadcn/ui, Radix UI, Tailwind CSS
- **State Management**: TanStack Query (React Query)
- **Backend**: Supabase (PostgreSQL + Auth)
- **Form Handling**: React Hook Form
- **Styling**: Tailwind CSS + PostCSS

## Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or bun

### Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/boutique-luxe-manager.git
   cd boutique-luxe-manager
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env.local` file in the root directory:
   ```
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```
   The application will be available at `http://localhost:8080`

## Available Scripts

- `npm run dev` - Start the development server
- `npm run build` - Build the application for production
- `npm run build:dev` - Build in development mode
- `npm run lint` - Run ESLint to check code quality
- `npm run preview` - Preview the production build locally

## Project Structure

```
src/
├── components/       # Reusable React components
│   ├── dashboard/   # Dashboard-specific components
│   ├── invoice/     # Invoice printing components
│   ├── layout/      # Layout components (Sidebar, MainLayout)
│   └── ui/          # Shadcn/ui components
├── pages/           # Page components for routing
├── hooks/           # Custom React hooks
├── integrations/    # External service integrations (Supabase)
├── lib/             # Utility functions
└── App.tsx          # Main application component
```

## Database Schema

The application uses Supabase PostgreSQL with the following tables:

- **settings**: Shop configuration and metadata
- **bills**: Customer bills and invoices
- **services**: Services linked to bills
- **dupattas**: Dupatta orders and tracking
- **salaries**: Employee salary records
- **expenses**: Business expenses

All tables include Row Level Security (RLS) policies to ensure users can only access their own data.

## Authentication

The application uses Supabase Authentication with email/password login. User sessions are stored in localStorage and automatically refreshed.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is open source and available under the MIT License.
