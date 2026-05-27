# Stitch: Academic Collaboration Platform

Stitch is a professional, realistic academic collaboration platform built designed to bridge the gap between simple CRUD prototypes and fully-featured Learning Management Systems (LMS). It handles course provisioning, team formation, automated version control for student uploads, and a comprehensive faculty evaluation pipeline.

## Features

- **Faculty Workspaces:** Secure portals for instructors to create courses, publish project milestones, and monitor student submissions.
- **Student Collaboration:** Students can join courses, form teams via secure invite codes, and collaborate inside isolated team workspaces.
- **Strict Data Integrity:** Database-level uniqueness constraints prevent duplicate submissions, ensure secure team capacities, and govern deletion behaviors securely.
- **Version Control Uploads:** Project artifacts are stored in Supabase buckets with a transparent file version history, protecting previous drafts.
- **Evaluation Pipeline:** Faculty can securely lock submissions, grade artifacts, and publish feedback directly to the team.
- **Intelligent Dashboards:** Real-time skeleton loaders, urgency indicators for due dates, and empty-state rehydration.

## Tech Stack

- **Frontend Framework:** React + Vite
- **Styling:** TailwindCSS
- **Routing:** React Router DOM
- **Backend/Database:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth (Email/Password)
- **Storage:** Supabase Storage Buckets
- **Testing:** Playwright (End-to-End simulation)

## Architecture

Please refer to our architecture documentation:
- [Architecture Overview](file:///docs/architecture.md)
- [Database Schema & RLS](file:///docs/database-schema.md)

## Installation

1. **Clone the Repository:**
   ```bash
   git clone <repository_url>
   cd stitch-app
   ```

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Environment Setup:**
   Create a `.env` file in the root directory:
   ```env
   VITE_SUPABASE_URL=your_supabase_project_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

4. **Run Development Server:**
   ```bash
   npm run dev
   ```

## Workflow & Testing

Stitch includes a fully automated End-to-End simulation script built on Playwright. This script completely simulates a realistic academic semester workflow.

**To run the simulation:**
```bash
npx playwright test tests/simulation.spec.js
```

### Simulated Workflows:
1. **Faculty Flow:** Faculty authenticates, provisions courses, creates project deliverables, and verifies strict deletion safeguards.
2. **Student Flow:** Students authenticate, enroll via secure invite codes, test duplicate-join rejections, provision workspaces, and upload version-controlled artifact payloads.
3. **Evaluation Flow:** Faculty grades submitted payloads and permanently cleans up the test data, testing the backend `ON DELETE CASCADE` integrity rules.

## Future Roadmap

- **WebSocket Integration:** Transitioning from long-polling to true real-time activity feeds utilizing Supabase Realtime subscriptions.
- **Extended Feedback Loops:** Inline PDF annotation and code review tools embedded directly into the faculty evaluation center.
- **Analytics Dashboards:** Heatmaps for student engagement and class-wide performance metrics.
