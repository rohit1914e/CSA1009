# System Architecture

## 1. Frontend Structure
The frontend is built as a Single Page Application (SPA) utilizing React and Vite. It heavily enforces component modularity and strict role-based route protection.

```text
src/
├── assets/          # Static assets (images, fonts)
├── components/      # Reusable UI components
│   ├── common/      # Navbars, Modals, Loaders
│   ├── project/     # Project cards (Faculty vs Student variants)
│   ├── team/        # Team workspace components
│   └── upload/      # File upload interface
├── context/         # React Context providers (Auth, Toast)
├── hooks/           # Custom React hooks
├── pages/           # Route-level view components
├── services/        # Supabase API interaction layer
└── utils/           # Utility functions and Supabase client
```

## 2. Service Layer Design
Instead of making raw Supabase calls inside UI components, all database interactions are abstracted into dedicated service modules (e.g., `teamService.js`, `projectService.js`). 
This guarantees:
- Separation of Concerns.
- Reusable logic across different pages.
- Centralized error handling and mapping.

## 3. Upload Lifecycle
1. **Selection:** Student selects a `.zip` artifact via `<UploadArea />`.
2. **Validation:** Frontend verifies size limits and file extension (`.zip` only).
3. **Storage Push:** `storageService.js` uploads the file to the `project-files` Supabase bucket, utilizing the `project_id/team_id/timestamp` path structure to prevent collisions.
4. **Metadata Transaction:** Upon successful storage, `submissionService.js` upserts a record in the `submissions` table (creating or updating a `DRAFT`) and logs the artifact in the `file_versions` table.
5. **Finalization:** The team leader can securely "Lock" the submission, moving the status to `SUBMITTED`, freezing further uploads.

## 4. Auth Flow & Role-Based Access
1. Users authenticate via `AuthContext.jsx`.
2. The user's metadata role (`faculty` or `student`) dictates routing.
3. `<ProtectedRoute />` components wrap sensitive routes. If a student attempts to access a faculty URL, they are immediately redirected to the student dashboard.
4. Row Level Security (RLS) policies on the backend prevent rogue API calls from bypassing frontend routing restrictions.

## 5. Transaction Safety Strategy
Since Supabase JavaScript client does not support multi-statement explicit transactions via REST, the application employs a **compensating transaction** pattern and strict database-level constraints:
- **Duplicate Prevention:** A `UNIQUE(team_id, project_id)` constraint guarantees a team can never spawn multiple active submission workflows simultaneously.
- **Cascading Deletes:** Deleting a root entity (like a Team) securely delegates cleanup to `ON DELETE CASCADE` triggers on the database to prevent orphaned files or evaluations. (Note: For demo simulation purposes, manual UI fallbacks are also implemented).
- **Validation Priorities:** Service functions strictly validate business rules (e.g., verifying a user isn't already in a team) *before* attempting writes.
