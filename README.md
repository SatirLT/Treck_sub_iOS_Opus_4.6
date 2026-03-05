# Treck Subscriptions

Self-hosted iOS subscription management system — replacement for Apphud.

## Components

### 1. iOS SDK (`ios-sdk/`)
Swift Package for handling StoreKit 2 subscriptions natively with built-in analytics and server sync.

### 2. Backend Server (`backend/`)
Node.js server that receives subscription events, validates receipts, stores analytics data, and forwards events to trackers (Adjust, AppsFlyer, Facebook, TikTok, etc.).

### 3. Web Dashboard (`dashboard/`)
React-based analytics dashboard for monitoring subscription metrics: MRR, trials, conversions, churn, revenue.

## Quick Start

### Backend
```bash
cd backend
npm install
cp .env.example .env  # Configure your settings
npm run migrate
npm start
```

### Dashboard
```bash
cd dashboard
npm install
npm start
```

### iOS SDK
Add to your Xcode project via Swift Package Manager:
```
https://github.com/SatirLT/Treck_sub_iOS_Opus_4.6
```

## Architecture

```
iOS App (StoreKit 2)
    │
    ▼
Treck iOS SDK
    │ POST /api/events
    ▼
Treck Backend Server ──► Trackers (Adjust, AppsFlyer, Facebook, etc.)
    │
    ▼
PostgreSQL Database
    │
    ▼
Web Dashboard (React)
```
