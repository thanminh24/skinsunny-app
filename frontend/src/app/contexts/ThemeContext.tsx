import { createContext, useContext, ReactNode } from "react";

// Theme context removed - single theme only
// This file is kept for potential future use but doesn't affect the app

interface ThemeContextType {
  theme: "light";
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Single theme - no toggle needed
  return (
    <ThemeContext.Provider value={{ theme: "light" }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return { theme: "light" as const };
}