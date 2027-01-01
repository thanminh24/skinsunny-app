import { useState } from "react";
import { getToken } from "./lib/api-client";
import { LoginPage } from "./pages/login-page";
import { DashboardPage } from "./pages/dashboard-page";

export function App() {
  // Initialise from existing token so a page refresh stays logged in
  const [loggedIn, setLoggedIn] = useState(() => Boolean(getToken()));

  return loggedIn
    ? <DashboardPage onLogout={() => setLoggedIn(false)} />
    : <LoginPage onLogin={() => setLoggedIn(true)} />;
}
