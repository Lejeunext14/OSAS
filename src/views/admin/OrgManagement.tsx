import React from 'react';
import { Table, Badge } from 'flowbite-react';
import { Settings } from 'lucide-react';
import { USER_REGISTRY } from '../../services/mockRegistry';

const OrgManagement: React.FC = () => {
    const orgs = USER_REGISTRY.filter(user => user.role === 'Organization');

    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Organization Management</h2>
            
            <div className="overflow-x-auto shadow-md sm:rounded-lg border border-gray-100">
                <Table hoverable>
                    <Table.Head>
                        <Table.HeadCell>Organization Name</Table.HeadCell>
                        <Table.HeadCell>Account ID</Table.HeadCell>
                        <Table.HeadCell>Category</Table.HeadCell>
                        <Table.HeadCell>Status</Table.HeadCell>
                        <Table.HeadCell>Action</Table.HeadCell>
                    </Table.Head>
                    <Table.Body className="divide-y">
                        {orgs.map(org => (
                            <Table.Row key={org.id} className="bg-white">
                                <Table.Cell className="whitespace-nowrap font-medium text-gray-900">
                                    {org.profile.orgName}
                                </Table.Cell>
                                <Table.Cell className="font-mono">{org.accountId}</Table.Cell>
                                <Table.Cell>{org.profile.category}</Table.Cell>
                                <Table.Cell>
                                    <Badge color={org.profile.status === 'Active' ? 'success' : 'warning'}>
                                        {org.profile.status}
                                    </Badge>
                                </Table.Cell>
                                <Table.Cell>
                                    <button 
                                        className="font-medium text-primary-600 hover:underline flex items-center gap-1"
                                        onClick={() => alert(`Managing ${org.profile.orgName}`)}
                                    >
                                        <Settings className="h-4 w-4" />
                                        Manage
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

export default OrgManagement;
