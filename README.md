# Refound | UOL ADBMS Lab Project

A campus lost and found portal for University of Lahore students. The frontend is in `frontend`, the Express API is in `backend`, and MongoDB setup and demonstrations are in `database`.

![Refound home and campus archive](docs/screenshots/home.png)

## Application features

- University SAP ID registration and sign-in, JWT sessions, bcrypt password hashing, and two-step student profile setup.
- Lost/found reporting with optional image uploads, duplicate-report detection, archive search, category/type filtering, pagination and personal activity.
- Text-index-assisted matching and private notifications for possible matches and claim decisions.
- Conversational report intake and search, with guided mode and optional Grok integration.
- Student ownership claims and an administrator review panel that approves or rejects claims, resolves approved reports and displays aggregated statistics.

The application uses Next.js, React, TypeScript, Express, Node.js and MongoDB with a local replica set.

<details>
<summary>See the running application</summary>

| Campus archive | Conversational assistant |
| --- | --- |
| ![Archive and demo records](docs/screenshots/archive.png) | ![Guided assistant with matches](docs/screenshots/assistant.png) |
| **Claim requests** | **Open reports grouped by category** |
| ![Admin review](docs/screenshots/admin-claims.png) | ![Aggregation summary](docs/screenshots/aggregation.png) |
| **Approved claim notification** | |
| ![Private approval notification](docs/screenshots/approval-notification.png) | |

Screenshots use isolated synthetic student accounts and demonstration records.
</details>

## Start the project on Windows

Install Node.js, npm and MongoDB. Run the commands below from the repository root. MongoDB must be running locally with replica-set mode enabled (`rs0`, port 27017).

Before your first setup, copy `backend/.env.example` to `backend/.env`, generate a private JWT secret of at least 32 characters, and add it as `JWT_SECRET`. Use database name `adbms_lab_project`.

PowerShell terminal 1:

```powershell
Set-Location backend
npm.cmd ci
node ../database/replica.js
npm.cmd run db:setup
npm.cmd start
```

The replica helper initializes an already-running local MongoDB service configured with `--replSet rs0`. Check the API and replica set at `http://127.0.0.1:4000/api/health`. Claim review requires a writable replica set.

PowerShell terminal 2:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:3000`. If you have already installed dependencies, you can skip `npm.cmd ci`.

## Enable Grok

Create a key in the [xAI Console](https://console.x.ai/) and put it in the existing `backend/.env` as `XAI_API_KEY`. The default model is `grok-4.7`. Set `XAI_MODEL` to a model that your account can access if needed. Restart the backend after editing the file. The assistant labels its responses **Grok** or **Guided intake** so you can tell which mode ran.

Grok extracts report fields from the message. Express looks up matching MongoDB reports and returns only their title, listing type and location. The assistant asks for missing details and lets the student review or publish a draft. Publishing goes through the same validation and matching path as a manual report. No account data or database records are sent to the provider. Students should keep personal information out of their messages.

## Database demonstration

Run these from `backend`.

```powershell
npm.cmd run db:setup
npm.cmd run db:seed
npm.cmd run db:explain
npm.cmd run db:claims-demo
```

| Feature | Where to see it |
| --- | --- |
| Validation | `database/schema/validators.js`; setup demonstrates rejected insert code 121. |
| Indexes | `database/indexes/indexes.js`; categories use a single field index, the feed uses a compound index, and email and SAP ID are unique. |
| Query optimization | `database/queries/explain.js`; compares document counts and elapsed time. Repeat runs use a forced collection scan for the baseline. |
| Aggregation | The Admin panel shows open reports grouped by category and type, plus claims joined with their reports. |
| Transactions and ACID | A claim approval updates the report and claims and inserts recipient notifications in one MongoDB transaction. The claims demo intentionally rolls back two inserts. |
| Concurrency | The claims demo attempts two approvals together and verifies a single approved claim for the item. |
| Access control | The API checks the stored role on every Admin request. Students have access to their own notification inbox. |
| Large data | `database/seed/seed.js` uses batch `insertMany` for 10,000 labelled sample reports. Discover uses pagination and a projection. |

To demonstrate Admin, create a student account and use `node ../database/setRole.js 12345678@student.uol.edu.pk admin` from `backend`, substituting the demo account email. Sign back in to refresh navigation. Use another student account to submit a claim on an open found report. Sample reports appear in the archive with a demo label and are excluded from assistant matches and claims.

## Verified lab results

The project was run against an isolated local MongoDB replica set with synthetic data on 18 December 2026.

| Demonstration | Observed result |
| --- | --- |
| Schema validation | Invalid insert rejected with MongoDB error 121. |
| Large-data seed | 10,000 labelled sample reports inserted. |
| Query plan | A collection scan examined 10,000 documents and the indexed query examined 1 document and 1 index key. Both returned 1 result. |
| Transaction rollback | Both an item insert and a claim insert were reverted after an intentional exception. |
| Concurrent approvals | Exactly 1 claim was approved, 1 was rejected, the item was resolved and 3 notifications were generated. |
| Access control | Student admin API request returned 403. Admin request succeeded. |
| End-to-end workflow | Registration, onboarding, lost/found reports, matching, guided assistant, browsing, claim submission, approval and private notification were demonstrated in the running application. |

Query plan timing depends on hardware and runtime conditions. The document counts above came from the lab's `explain("executionStats")` run.

Thank you to Sir Moiz for teaching and guiding us throughout the Advanced Database Management Systems lab at the University of Lahore.

