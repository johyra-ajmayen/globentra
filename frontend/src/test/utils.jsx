// Helpers shared by the frontend tests.
import { vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";

// A fake "fetch" that answers by URL path, like a tiny pretend backend.
// routes: { "GET /notifications/unread-count": { status: 200, body: {...} } | (request) => response }
// Every call is recorded in fake.calls so tests can check what the app sent.
export function fakeBackend(routes) {
  const calls = [];
  const fetchMock = vi.fn(async (url, options = {}) => {
    const method = (options.method || "GET").toUpperCase();
    const path = String(url).replace(/^https?:\/\/[^/]+\/api/, "").split("?")[0];
    const body = options.body && typeof options.body === "string" ? JSON.parse(options.body) : options.body;
    calls.push({ method, path, url: String(url), body, headers: options.headers || {} });
    let route = routes[`${method} ${path}`];
    if (typeof route === "function") route = await route({ method, path, body, url: String(url) });
    if (!route) route = { status: 404, body: { message: `No fake route for ${method} ${path}` } };
    const status = route.status ?? 200;
    const text = route.raw ?? (route.body === undefined ? "" : JSON.stringify(route.body));
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => text,
      json: async () => JSON.parse(text),
      blob: async () => new Blob([text]),
    };
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetch: fetchMock, calls };
}

// Shows the current address, so tests can check where the app navigated.
function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

// Renders a component inside a router (many components use links or navigation).
// The current address is shown in data-testid="location".
export function renderWithRouter(ui, { route = "/" } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      {ui}
      <LocationProbe />
    </MemoryRouter>
  );
}

// Like renderWithRouter, but with real routes, for components that redirect (e.g. RequireAuth).
// routes: { "/login": <p>Login page</p>, ... }; the component under test is placed at `path`.
export function renderWithRoutes(ui, { route = "/", path = "/", routes = {} } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route path={path} element={ui} />
        {Object.entries(routes).map(([p, element]) => <Route key={p} path={p} element={element} />)}
      </Routes>
      <LocationProbe />
    </MemoryRouter>
  );
}
