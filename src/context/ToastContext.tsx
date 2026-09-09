import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Toast } from "flowbite-react";
import { AlertTriangle, Check, Info, X as XIcon, XCircle } from "lucide-react";
import { onApiRequestError } from "../services/apiErrorBus";

export type ToastType = "success" | "error" | "info" | "warning";

interface ToastItem {
	id: number;
	type: ToastType;
	title: string;
	message?: string;
	sticky: boolean;
}

interface ToastContextType {
	success: (title: string, message?: string) => void;
	error: (title: string, message?: string) => void;
	info: (title: string, message?: string) => void;
	warning: (title: string, message?: string) => void;
	dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const MAX_TOASTS = 4;
const AUTO_DISMISS_MS = 4000;
const STICKY_AUTO_DISMISS_MS = 8000;

const TOAST_STYLES: Record<
	ToastType,
	{ icon: React.ComponentType<{ className?: string }>; iconBg: string; iconColor: string; shadow: string; border: string }
> = {
	success: {
		icon: Check,
		iconBg: "bg-green-100 dark:bg-green-800",
		iconColor: "text-green-500 dark:text-green-200",
		shadow: "shadow-green-500/30",
		border: "border-green-100 dark:border-green-800",
	},
	error: {
		icon: XCircle,
		iconBg: "bg-red-100 dark:bg-red-800",
		iconColor: "text-red-500 dark:text-red-200",
		shadow: "shadow-red-500/30",
		border: "border-red-100 dark:border-red-800",
	},
	info: {
		icon: Info,
		iconBg: "bg-blue-100 dark:bg-blue-800",
		iconColor: "text-blue-500 dark:text-blue-200",
		shadow: "shadow-blue-500/30",
		border: "border-blue-100 dark:border-blue-800",
	},
	warning: {
		icon: AlertTriangle,
		iconBg: "bg-amber-100 dark:bg-amber-800",
		iconColor: "text-amber-500 dark:text-amber-200",
		shadow: "shadow-amber-500/30",
		border: "border-amber-100 dark:border-amber-800",
	},
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const [toasts, setToasts] = useState<ToastItem[]>([]);
	const nextId = useRef(1);

	const dismiss = useCallback((id: number) => {
		setToasts((prev) => prev.filter((t) => t.id !== id));
	}, []);

	const push = useCallback(
		(type: ToastType, title: string, message?: string, sticky?: boolean) => {
			const id = nextId.current++;
			setToasts((prev) => {
				const deduped = prev.filter(
					(t) => !(t.type === type && t.title === title && (t.message ?? "") === (message ?? "")),
				);
				const next = [...deduped, { id, type, title, message, sticky: !!sticky }];
				return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next;
			});
			setTimeout(() => dismiss(id), sticky ? STICKY_AUTO_DISMISS_MS : AUTO_DISMISS_MS);
		},
		[dismiss],
	);

	const success = useCallback((title: string, message?: string) => push("success", title, message, false), [push]);
	const error = useCallback((title: string, message?: string) => push("error", title, message, true), [push]);
	const info = useCallback((title: string, message?: string) => push("info", title, message, false), [push]);
	const warning = useCallback((title: string, message?: string) => push("warning", title, message, false), [push]);

	useEffect(() => {
		return onApiRequestError((message) => push("error", "Request Failed", message, true));
	}, [push]);

	return (
		<ToastContext.Provider value={{ success, error, info, warning, dismiss }}>
			{children}
			<div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3" aria-live="polite">
				{toasts.map((toast) => {
					const style = TOAST_STYLES[toast.type];
					const Icon = style.icon;
					return (
						<div key={toast.id} role={toast.type === "error" ? "alert" : "status"}>
							<Toast
								className={`rounded-3xl shadow-2xl ${style.shadow} border ${style.border} motion-reduce:transition-none motion-reduce:animate-none`}
							>
								<div
									className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${style.iconBg} ${style.iconColor}`}
								>
									<Icon className="h-6 w-6" />
								</div>
								<div className="ml-4 text-left">
									<p className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-tight">
										{toast.title}
									</p>
									{toast.message && (
										<p className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest mt-1">
											{toast.message}
										</p>
									)}
								</div>
								<button
									type="button"
									onClick={() => dismiss(toast.id)}
									aria-label="Dismiss notification"
									className="ml-4 p-1 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
								>
									<XIcon className="h-4 w-4" />
								</button>
							</Toast>
						</div>
					);
				})}
			</div>
		</ToastContext.Provider>
	);
};

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => {
	const context = useContext(ToastContext);
	if (context === undefined) {
		throw new Error("useToast must be used within a ToastProvider");
	}
	return context;
};