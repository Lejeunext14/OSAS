import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, Button } from "flowbite-react";
import { ArrowLeft } from "lucide-react";

const StudentDetail: React.FC = () => {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-4">
				<Button color="gray" onClick={() => navigate("/org/students")}>
					<ArrowLeft className="mr-2 h-4 w-4" />
					Back to Members
				</Button>
				<h1 className="text-2xl font-bold">Student Detail: {id}</h1>
			</div>
			<Card>
				<p>This is a placeholder for the student detail view in the organization dashboard.</p>
				<p>Student ID: {id}</p>
			</Card>
		</div>
	);
};

export default StudentDetail;
