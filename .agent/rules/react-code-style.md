---
trigger: always_on
---

# 📘 The Grounded React Style Guide (Vite + React)

**Philosophy:** Code must be beautiful and read like prose. Complexity is managed through strict separation of concerns. We build from the ground up: small atoms compose molecules, which compose widgets, which compose pages. Simplicity is the ultimate sophistication.

---

## 1. Directory Structure & Domain-Driven Design

We leverage a **Feature-First** architecture. Everything lives in `src/`.

### 📂 The Tree

```text
src/
  routes/                   ← react-router route table (Routing & Layouts ONLY)
    index.tsx               ← Top-level table of "Hollow" entries
    redirects.tsx
  features/                 ← The Business Logic Core
    {domain-name}/          ← e.g., 'auth', 'checkout', 'settings'
      api/                  ← Pure Fetch Functions (React Query keys/fetchers)
        getOrders.ts
        updateProfile.ts
      components/           ← UI Blocks (Molecules & Widgets)
        OrderRow.tsx
        UserProfileCard.tsx
      hooks/                ← React State & Lifecycle (The Glue)
        useOrderList.ts
        useCheckoutForm.ts
      pages/                ← The Composition Root (The Actual Page)
        OrdersPage.tsx
      services/             ← Pure Business Logic (Math, Transformation, Classes)
        orderCalculator.ts
        pricingEngine.ts
      types.ts              ← Domain-specific TypeScript interfaces
      constants.ts          ← Domain-specific constants
  shared/                   ← Truly Global Code
    components/             ← Primitive Atoms (Buttons, Inputs, Modals)
    types/                  ← Shared Types (User, ApiResponse)
    utils/                  ← Generic Helpers (Date formatting, String manipulation)

```

---

## 2. The Golden Rules of Implementation

### Rule #1: The "Hollow" Page Pattern

**Route modules (`src/routes/*.tsx`) must contain NO logic.\*\* They exist solely to map a path (+ params) onto a feature page.

- **Why?** Decouples framework routing from business logic and makes testing easier.
- **The Code:**

```tsx
// src/app/dashboard/page.tsx
import { DashboardPage } from "@/features/dashboard/pages/DashboardPage";

export default function Page() {
  return <DashboardPage />;
}
```

### Rule #2: The 200 LOC Limit (Files & Hooks)

- **Constraint:** No file (Component, Hook, or Service) may exceed **200 Lines of Code**.
- **Enforcement:** If a file hits this limit, it **must** be refactored:
- **Components:** Break into smaller sub-components (Molecules).
- **Hooks:** Split into focused sub-hooks (e.g., `useFilterState`, `usePagination`).
- **Logic:** Extract into pure functions in `services/`.

### Rule #3: The Composition Hierarchy (The "Lego" Strategy)

We build UI from the ground up. Never write a monolithic component.

1. **Atoms (`shared/components`):** Buttons, Inputs, Cards, Typography.
2. **Molecules (`features/*/components`):** A specific combination of atoms (e.g., `UserAvatarWithStatus`).
3. **Widgets (`features/*/components`):** A logical section (e.g., `UserProfileCard`, `OrderSummary`).
4. **Pages (`features/*/pages`):** The conductor. It lays out Widgets.

### Rule #4: Documentation First (JSDoc)

**MANDATORY:** All exported functions, components, hooks, and types must have JSDoc.

- **Why?** Provides context ("Why does this exist?") and IDE tooltips.
- **Format:**

```tsx
/**
 * Calculates the estimated delivery date based on shipping method.
 * @param orderDate - The date the order was placed
 * @param method - Standard or Express
 */
```

---

## 3. The Architecture Layers (Detailed)

### 🟢 Layer 1: The API (Pure Fetchers)

**Location:** `features/{domain}/api/{functionName}.ts`

- **Role:** Pure async functions that return typed Promises.
- **Constraint:** NEVER use hooks here. No `useQuery` inside `api/`.
- **Example:**

```ts
// src/features/orders/api/fetchOrders.ts
import { axios } from "@/shared/lib/axios";
import { Order } from "../types";

/**
 * Fetches all active orders for the current user.
 */
export const fetchOrders = async (): Promise<Order[]> => {
  const { data } = await axios.get("/orders");
  return data;
};
```

### 🔵 Layer 2: The Service (Pure Logic)

**Location:** `features/{domain}/services/{serviceName}.ts`

- **Role:** Handle complex math, data transformation, or business rules.
- **Constraint:** Pure functions or Classes only. **NO React code (no hooks, no JSX).**
- **Example:**

```ts
// src/features/orders/services/orderMath.ts

/**
 * Calculates the tax amount based on region rules.
 */
export const calculateTax = (subtotal: number, region: string): number => {
  const rate = region === "EU" ? 0.2 : 0.05;
  return subtotal * rate;
};
```

### 🟠 Layer 3: The Hooks (The Glue)

**Location:** `features/{domain}/hooks/{useHookName}.ts`

- **Role:** Connects Layer 1 (API) and Layer 2 (Service) to React.
- **Tech:** Uses `react-query` for data and `react-hook-form` for inputs.
- **Constraint:** If it gets bloated, split it or move logic to Layer 2.
- **Example:**

```ts
// src/features/orders/hooks/useOrderList.ts
import { useQuery } from "@tanstack/react-query";
import { fetchOrders } from "../api/fetchOrders";
import { calculateTax } from "../services/orderMath";

/**
 * Manages order data fetching and derived totals.
 */
export const useOrderList = () => {
  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: fetchOrders,
  });

  // Derived state (No useEffect needed!)
  const totalTax = orders
    ? orders.reduce((acc, o) => acc + calculateTax(o.total, o.region), 0)
    : 0;

  return { orders, totalTax, isLoading };
};
```

### 🔴 Layer 4: The Components (The Prose)

**Location:** `features/{domain}/pages/` or `components/`

- **Role:** strictly UI rendering.
- **Constraint:** Read like prose. Minimal logical branching.
- **Example:**

```tsx
// src/features/orders/pages/OrdersPage.tsx
import { useOrderList } from "../hooks/useOrderList";
import { OrderListSkeleton, OrderEmptyState, OrderTable } from "../components";

export const OrdersPage = () => {
  const { orders, isLoading } = useOrderList();

  if (isLoading) return <OrderListSkeleton />;
  if (!orders || orders.length === 0) return <OrderEmptyState />;

  return (
    <main className="layout-container">
      <h1 className="text-2xl font-bold mb-6">My Orders</h1>
      <OrderTable orders={orders} />
    </main>
  );
};
```

---

## 4. State Management Strategy

1. **Server State:** Always use `@tanstack/react-query`.

- **Rule:** Never use `useEffect` to fetch data.

2. **Form State:** Always use `react-hook-form` with `zod` resolvers.

- **Rule:** Never manually control inputs with `useState`.

3. **UI State:** Use `useState` for simple toggles (modals, dropdowns).
4. **Logic State:** Use `useRef` for values that don't need to trigger re-renders (timers, scroll positions).
5. **Effect Policy:** Avoid `useEffect` unless absolutely necessary (e.g., integrating with a 3rd party non-React library). Prefer **Derived State** (calculating variables during render).

---

## 5. De-Bloating Strategy (Agent Instructions)

**Scenario:** "The hook or component is growing too large (>200 LOC)."

**Action Plan:**

1. **Analyze:** Identify distinct logical responsibilities (e.g., "Fetching Data" vs "Form Handling" vs "Math").
2. **Extract Service:** Move the math/logic to `services/{domain}.ts` (Pure Functions).
3. **Split Hook:** Create a new hook for the secondary responsibility (e.g., `useShippingCalculator.ts`) and import it into the main hook.
4. **Extract Component:** Identify a section of JSX (e.g., a modal or a list item) and move it to `components/{NewComponent}.tsx`.

---

## 6. System Prompt for the Agent

_Use this exact text to configure your coding agent:_

> **ROLE:** You are an expert Senior React Developer specializing in React SPAs, TypeScript, and Domain-Driven Design.
> **CORE PHILOSOPHY:** Write code that reads like prose. Prioritize readability, modularity, and simplicity.
> **TECH STACK:**
>
> - **Framework:** Vite + React (react-router SPA).
> - **State:** `@tanstack/react-query` (Server), `react-hook-form` + Zod (Forms).
> - **Styling:** Tailwind CSS.
>
> **STRICT GUIDELINES:**
>
> 1. **Directory Structure:** Adhere strictly to `src/features/{domain}`.
> 2. **Hollow Routes:** `src/routes` files contain **zero** logic. They only map paths onto feature pages.
> 3. **File Limits:** **Strict 200 LOC limit.** If a file exceeds this, you **MUST** refactor by splitting components, hooks, or extracting services.
> 4. **API Layer:** All fetch calls must be pure async functions in `features/{domain}/api/`. Never write a fetch inside a component or hook directly.
> 5. **Service Layer:** Business logic (math, transformation) goes to `features/{domain}/services/` as pure functions or classes.
> 6. **No `useEffect`:** Avoid `useEffect`. Use React Query or Derived State.
> 7. **Documentation:** **JSDoc is MANDATORY** for every exported function, component, and type.
> 8. **Composition:** Build UI bottom-up (Atom -> Molecule -> Widget -> Page).
> 9. **Formatting:** Use PascalCase for Components, camelCase for hooks/functions.
>
> **OUTPUT STYLE:**
> Provide full, working code files. Do not summarize. Ensure proper imports based on the structure defined above.
