import React from "react";
import { Card } from "flowbite-react";
import { CalendarDays, Users } from "lucide-react";

const MyClub: React.FC = () => {
	return (
		<div className="space-y-6">
			<Card>
				<div className="flex items-center gap-3">
					<Users className="h-6 w-6 text-primary-900" />
					<div>
						<h2 className="text-xl font-bold text-gray-900">Clubs / My Club</h2>
						<p className="text-sm text-gray-500">View your current club membership and club-related payments.</p>
					</div>
				</div>
			</Card>
			<Card>
				<div className="flex items-center justify-between">
					<div>
						<p className="text-sm font-medium text-gray-500">Current Club</p>
						<p className="text-2xl font-bold text-gray-900">OMSC Agora</p>
					</div>
					<CalendarDays className="h-8 w-8 text-primary-900 opacity-25" />
				</div>
			</Card>
		</div>
	);
};

export default MyClub;
