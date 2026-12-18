# Refound

A campus lost and found portal for University of Lahore students. The frontend is in `frontend`, the Express API is in `backend`, and MongoDB setup and demonstrations are in `database`.

## Start the project on Windows

Prerequisites: Node.js, npm, and a running local MongoDB replica set named `rs0` (default port 27017). Run these commands from the repository root.

PowerShell terminal 1:

```powershell
Set-Location backend
npm.cmd ci
npm.cmd run db:setup
npm.cmd start
```

Before the first setup, copy `backend/.env.example` to `backend/.env` and generate a private JWT secret of at least 32 characters. Use the database name `adbms_lab_project`. Check the API and replica set at `http://127.0.0.1:4000/api/health`. Claim review requires a writable replica set. The local project uses `rs0`.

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
| Transactions | A claim approval updates its report and claims and inserts a notification in one session. The claims demo intentionally rolls back two inserts. |
| Concurrency | The claims demo attempts two approvals together and verifies a single approved claim for the item. |
| Access control | The API checks the stored role on every Admin request. Students have access to their own notification inbox. |
| Large data | `database/seed/seed.js` uses batch `insertMany` for 10,000 labelled sample reports. Discover uses pagination and a projection. |

To demonstrate Admin, create a student account and use `node ../database/setRole.js 12345678@student.uol.edu.pk admin` from `backend`, substituting the demo account email. Sign back in to refresh navigation. Use another student account to submit a claim on an open found report. Sample reports appear in the archive with a demo label and are excluded from assistant matches and claims.

