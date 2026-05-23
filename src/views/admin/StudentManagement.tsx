import React, { useState, useMemo } from 'react';
import { Table, TextInput, Checkbox, Badge, Button } from 'flowbite-react';
import { Search, Filter, Edit } from 'lucide-react';
import { USER_REGISTRY } from '../../services/mockRegistry';

const StudentManagement: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedStatuses, setSelectedStatuses] = useState<string[]>(['Active', 'Suspended', 'Pending']);

    const students = useMemo(() => {
        return USER_REGISTRY.filter(user => {
            if (user.role !== 'Student') return false;
            
            const fullName = `${user.profile.firstName} ${user.profile.lastName}`.toLowerCase();
            const matchesSearch = fullName.includes(searchTerm.toLowerCase()) || 
                                user.accountId.toLowerCase().includes(searchTerm.toLowerCase());
            
            const matchesStatus = selectedStatuses.includes(user.profile.status || '');
            
            return matchesSearch && matchesStatus;
        });
    }, [searchTerm, selectedStatuses]);

    const toggleStatus = (status: string) => {
        setSelectedStatuses(prev => 
            prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status]
        );
    };

    const getStatusColor = (status?: string) => {
        switch (status) {
            case 'Active': return 'success';
            case 'Suspended': return 'failure';
            case 'Pending': return 'warning';
            default: return 'gray';
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="w-full md:w-1/2">
                    <TextInput
                        icon={Search}
                        placeholder="Search by name or Account ID"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <Filter className="h-4 w-4 text-gray-500" />
                        {['Active', 'Suspended', 'Pending'].map(status => (
                            <div key={status} className="flex items-center gap-2 ml-2">
                                <Checkbox 
                                    id={`status-${status}`} 
                                    checked={selectedStatuses.includes(status)}
                                    onChange={() => toggleStatus(status)}
                                />
                                <label htmlFor={`status-${status}`} className="text-sm font-medium text-gray-900">
                                    {status}
                                </label>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="overflow-x-auto shadow-md sm:rounded-lg border border-gray-100">
                <Table hoverable>
                    <Table.Head>
                        <Table.HeadCell>Student Name</Table.HeadCell>
                        <Table.HeadCell>Account ID</Table.HeadCell>
                        <Table.HeadCell>GTID</Table.HeadCell>
                        <Table.HeadCell>Status</Table.HeadCell>
                        <Table.HeadCell>Action</Table.HeadCell>
                    </Table.Head>
                    <Table.Body className="divide-y">
                        {students.map(student => (
                            <Table.Row key={student.id} className="bg-white">
                                <Table.Cell className="whitespace-nowrap font-medium text-gray-900">
                                    {student.profile.firstName} {student.profile.lastName}
                                </Table.Cell>
                                <Table.Cell className="font-mono">{student.accountId}</Table.Cell>
                                <Table.Cell>{student.profile.GTID}</Table.Cell>
                                <Table.Cell>
                                    <Badge color={getStatusColor(student.profile.status)}>
                                        {student.profile.status}
                                    </Badge>
                                </Table.Cell>
                                <Table.Cell>
                                    <button 
                                        className="font-medium text-primary-600 hover:underline flex items-center gap-1"
                                        onClick={() => alert(`Editing ${student.profile.firstName}`)}
                                    >
                                        <Edit className="h-4 w-4" />
                                        Edit
                                    </button>
                                </Table.Cell>
                            </Table.Row>
                        ))}
                    </Table.Body>
                </Table>
            </div>
        </div>
    );
};

export default StudentManagement;
