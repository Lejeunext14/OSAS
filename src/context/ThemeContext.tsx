import React, { createContext, useContext, useEffect, useState } from "react";

export type Theme = "light" | "dark" | "system";

interface ThemeContextType {
	theme: Theme;
	setTheme: (theme: Theme) => void;
	resolvedTheme: "light" | "dark";
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const [theme, _setTheme] = useState<Theme>(() => {
		return (localStorage.getItem("omsc-theme") as Theme) || "system";
	});

	const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");

	useEffect(() => {
		const root = window.document.documentElement;
		localStorage.setItem("omsc-theme", theme);

		const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

		const updateTheme = () => {
			const isDark = theme === "dark" || (theme === "system" && mediaQuery.matches);

			if (isDark) {
				root.classList.add("dark");
				setResolvedTheme("dark");
			} else {
				root.classList.remove("dark");
				setResolvedTheme("light");
			}
		};

		updateTheme();

		if (theme === "system") {
			mediaQuery.addEventListener("change", updateTheme);
			return () => mediaQuery.removeEventListener("change", updateTheme);
		}
	}, [theme]);

	const setTheme = (newTheme: Theme) => {
		if (newTheme === theme) return;
		const root = window.document.documentElement;
		root.classList.add("theme-transitioning");
		_setTheme(newTheme);
		setTimeout(() => {
			root.classList.remove("theme-transitioning");
		}, 350);
	};

	return (
		<ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
			{children}
		</ThemeContext.Provider>
	);
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
	const context = useContext(ThemeContext);
	if (context === undefined) {
		throw new Error("useTheme must be used within a ThemeProvider");
	}
	return context;
};
