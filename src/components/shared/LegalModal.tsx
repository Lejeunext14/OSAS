import React, { useState } from "react";
import { ShieldCheck, FileText } from "lucide-react";
import CustomModal from "./CustomModal";

interface LegalModalProps {
    show: boolean;
    onClose: () => void;
    initialTab?: "privacy" | "tos";
}

const LegalModal: React.FC<LegalModalProps> = ({ show, onClose, initialTab = "privacy" }) => {
    const [activeTab, setActiveTab] = useState<"privacy" | "tos">(initialTab);

    return (
        <CustomModal
            show={show}
            onClose={onClose}
            title={activeTab === "privacy" ? "Privacy Policy" : "Terms of Service"}
            subtitle="OMSC Sync Legal Information"
            icon={activeTab === "privacy" ? ShieldCheck : FileText}
        >
            <div className="space-y-8 text-left">
                {/* Tabs */}
                <div className="flex p-1 bg-gray-100 dark:bg-gray-800 rounded-2xl">
                    <button
                        onClick={() => setActiveTab("privacy")}
                        className={`flex-1 py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                            activeTab === "privacy"
                                ? "bg-white dark:bg-gray-700 text-primary-900 dark:text-primary-400 shadow-sm"
                                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        }`}
                    >
                        Privacy Policy
                    </button>
                    <button
                        onClick={() => setActiveTab("tos")}
                        className={`flex-1 py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                            activeTab === "tos"
                                ? "bg-white dark:bg-gray-700 text-primary-900 dark:text-primary-400 shadow-sm"
                                : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                        }`}
                    >
                        Terms of Service
                    </button>
                </div>

                {/* Content */}
                <div className="max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                    {activeTab === "privacy" ? (
                        <div className="space-y-6 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">1. Data Collection</h4>
                                <p>We collect student information including full name, Student ID, and academic program data to provide institutional synchronization services.</p>
                            </section>
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">2. Usage Rights</h4>
                                <p>Your data is used exclusively for campus administrative processes, including clearance tracking and organizational memberships.</p>
                            </section>
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">3. Security</h4>
                                <p>All data is encrypted in transit and at rest. We employ institutional-grade security protocols to protect student identity.</p>
                            </section>
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">4. Third Parties</h4>
                                <p>OMSC Sync does not share personal student data with external third-party advertisers or data brokers.</p>
                            </section>
                        </div>
                    ) : (
                        <div className="space-y-6 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">1. Acceptable Use</h4>
                                <p>Users agree to use OMSC Sync solely for legitimate academic and administrative purposes within Occidental Mindoro State College.</p>
                            </section>
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">2. Identity Integrity</h4>
                                <p>You must provide accurate Student, Org, or Admin IDs. Impersonation of other campus members is strictly prohibited and subject to disciplinary action.</p>
                            </section>
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">3. System Availability</h4>
                                <p>While we strive for 24/7 uptime, scheduled maintenance may occur. OMSC Sync is not liable for administrative delays caused by system downtime.</p>
                            </section>
                            <section className="space-y-3">
                                <h4 className="font-black text-gray-900 dark:text-gray-100 uppercase tracking-tight">4. Modifications</h4>
                                <p>These terms may be updated periodically to reflect changes in campus policy or system functionality.</p>
                            </section>
                        </div>
                    )}
                </div>

                <div className="pt-4">
                    <button
                        onClick={onClose}
                        className="w-full py-4 rounded-2xl bg-primary-900 hover:bg-black text-white text-[10px] font-black uppercase tracking-widest shadow-lg transition-all"
                    >
                        Accept & Close
                    </button>
                </div>
            </div>
        </CustomModal>
    );
};

export default LegalModal;
