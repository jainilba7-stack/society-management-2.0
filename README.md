# SocietyOS AI — Society Management System 2.0

A full-stack, AI-powered residential society management platform built with **React.js**, **Node.js**, **Express 5**, **MongoDB**, **Razorpay**, **Cloudinary**, **Nodemailer**, and **Google Gemini AI (`@google/genai`)**.

## Key Features

- **Role-Based Access Control (RBAC):**
  - **Main Secretary (Admin):** Manage Blocks A–M, assign Block Secretaries, issue society/block/flat maintenance & electricity bills, view analytics charts, export CSV reports, and inspect activity audit logs.
  - **Block Secretary:** Strictly scoped to their assigned block — manage flats & residents, forward society announcements, resolve block complaints, and track dues.
  - **Resident:** View flat info, pay maintenance online via Razorpay, download/print receipts, track electricity meter bills, submit complaints with image uploads, and vacate/release flat ownership.
- **Gemini AI Integration (`gemini-3.1-flash-lite` via `@google/genai`):**
  - **SocietyAI Copilot & Workspace:** Role-scoped chat assistant grounded in live MongoDB records.
  - **AI Notice Writer:** Auto-drafts announcement title, description, and priority.
  - **AI Complaint Triage & Resolution Drafter:** Auto-detects complaint category/priority for residents and drafts resolution notes for managers.
  - **AI Executive Insights:** Generates operational and financial summaries from live stats.

## Project Structure

```text
├── backend/       # Node.js + Express 5 + Mongoose + @google/genai REST API
├── frontend/      # React 18 + Vite + Tailwind CSS + Recharts SPA
└── package.json   # Root helper scripts
```

## Getting Started

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```

2. **Configure environment variables:**
   Copy `backend/.env.example` to `backend/.env` and fill in your MongoDB, JWT, SMTP, Cloudinary, Razorpay, and Gemini `AI_API_KEY` values.

3. **Seed demo data (optional):**
   ```bash
   npm run seed
   ```

4. **Run in development mode:**
   ```bash
   # Terminal 1 (Backend on http://localhost:5000)
   npm run dev:backend

   # Terminal 2 (Frontend on http://localhost:5173)
   npm run dev:frontend
   ```

5. **Build & run production:**
   ```bash
   npm run build
   npm start
   ```
