# plan-to-tutor

Monorepo managed by Turborepo with Next.js frontend and FastAPI backend.

## Structure

```
plan-to-tutor/
├── apps/
│   ├── frontend/    # Next.js application
│   └── backend/     # FastAPI application
├── package.json
└── turbo.json
```

## Development

```bash
# Install dependencies (already done during setup)
npm install

# Start all services
npm run dev

# Start frontend only
npm run dev:frontend

# Start backend only  
npm run dev:backend
```

## Tech Stack

**Frontend**
- Next.js 16 with App Router
- React 19
- TypeScript
- Tailwind CSS
- React Compiler

**Backend**
- FastAPI
- SQLAlchemy + Alembic
- DSPy
- uv for dependency management

```
