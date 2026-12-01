export type EventProximity = "today" | "tomorrow" | "close" | "far" | "past";

export interface ProximityStyle {
	proximity: EventProximity;
	diffDays: number;
	label: string;
	chip: string;
	bar: string;
	dot: string;
	badge: string;
	notifIcon: string;
}

const STYLES: Record<EventProximity, Omit<ProximityStyle, "proximity" | "diffDays">> = {
	today: {
		label: "Today",
		chip: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
		bar: "bg-green-500",
		dot: "bg-green-500",
		badge: "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300",
		notifIcon: "text-green-600 bg-green-50 dark:bg-green-900/20",
	},
	tomorrow: {
		label: "Tomorrow",
		chip: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-800 dark:text-yellow-300 border-yellow-200 dark:border-yellow-800",
		bar: "bg-yellow-500",
		dot: "bg-yellow-400",
		badge: "bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300",
		notifIcon: "text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20",
	},
	close: {
		label: "Soon",
		chip: "bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-800",
		bar: "bg-orange-500",
		dot: "bg-orange-500",
		badge: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300",
		notifIcon: "text-orange-500 bg-orange-50 dark:bg-orange-900/20",
	},
	far: {
		label: "Upcoming",
		chip: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800",
		bar: "bg-blue-500",
		dot: "bg-blue-500",
		badge: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300",
		notifIcon: "text-blue-500 bg-blue-50 dark:bg-blue-900/20",
	},
	past: {
		label: "Past",
		chip: "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700",
		bar: "bg-gray-400",
		dot: "bg-gray-400",
		badge: "bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400",
		notifIcon: "text-gray-500 bg-gray-100 dark:bg-gray-800",
	},
};

export function getEventProximity(dateValue: string | Date, now = new Date()): ProximityStyle {
	const target = typeof dateValue === "string" ? new Date(dateValue) : dateValue;
	const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	const startOfTarget = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
	const diffDays = Math.round((startOfTarget - startOfToday) / 86_400_000);

	let proximity: EventProximity;
	if (diffDays < 0) proximity = "past";
	else if (diffDays === 0) proximity = "today";
	else if (diffDays === 1) proximity = "tomorrow";
	else if (diffDays <= 7) proximity = "close";
	else proximity = "far";

	return {
		proximity,
		diffDays,
		...STYLES[proximity],
	};
}

export function extractDateFromNotificationMessage(message: string): string | null {
	const match = message.match(/\b(\d{4}-\d{2}-\d{2})\b/);
	return match ? match[1] : null;
}
