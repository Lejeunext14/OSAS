import React, { useEffect, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import CustomModal from "../shared/CustomModal";
import { api, type OfficeStaffRecord, type OfficeUnitRecord } from "../../services/api";
import { useToast } from "../../context/ToastContext";

interface OfficeAccessModalProps {
  show: boolean;
  office: OfficeUnitRecord | null;
  onClose: () => void;
  onChanged: () => void;
}

const inputClass =
  "w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm font-medium text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-900/10";

const OfficeAccessModal: React.FC<OfficeAccessModalProps> = ({ show, office, onClose, onChanged }) => {
  const toast = useToast();
  const [staff, setStaff] = useState<OfficeStaffRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    loginId: "",
    password: "",
    firstName: "",
    lastName: "",
    email: "",
    role: "FOCAL" as "FOCAL" | "HEAD",
  });

  const loadStaff = React.useCallback(async () => {
    if (!office) return;
    setLoading(true);
    try {
      setStaff(await api.offices.staff(office.id));
    } catch (err) {
      toast.error("Could Not Load Office Access", err instanceof Error ? err.message : undefined);
    } finally {
      setLoading(false);
    }
  }, [office, toast]);

  useEffect(() => {
    if (!show) return;
    setForm({ loginId: "", password: "", firstName: "", lastName: "", email: "", role: "FOCAL" });
    loadStaff();
  }, [show, loadStaff]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!office) return;
    setSaving(true);
    try {
      await api.offices.createStaff(office.id, {
        loginId: form.loginId,
        password: form.password,
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email || undefined,
        role: form.role,
      });
      toast.success("Office Focal Created", `${form.firstName} ${form.lastName}`);
      setForm({ loginId: "", password: "", firstName: "", lastName: "", email: "", role: "FOCAL" });
      await loadStaff();
      onChanged();
    } catch (err) {
      toast.error("Could Not Create Focal Account", err instanceof Error ? err.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (member: OfficeStaffRecord) => {
    if (!office) return;
    try {
      await api.offices.updateStaff(office.id, member.userId, { isActive: !member.isActive });
      toast.success(member.isActive ? "Focal Account Disabled" : "Focal Account Enabled", member.loginId);
      await loadStaff();
      onChanged();
    } catch (err) {
      toast.error("Could Not Update Focal Account", err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <CustomModal
      show={show}
      onClose={onClose}
      title={office ? `${office.name} Access` : "Office Access"}
      subtitle="Authorized focal persons for this office"
      icon={Users}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        <div>
          <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-3">Current Focal Persons</h4>
          {loading ? (
            <p className="text-xs font-bold text-gray-400">Loading...</p>
          ) : staff.length === 0 ? (
            <p className="text-xs font-bold text-gray-400">No office focal account yet.</p>
          ) : (
            <div className="space-y-2">
              {staff.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 dark:border-gray-800 px-4 py-3">
                  <div>
                    <p className="text-sm font-black text-gray-900 dark:text-white">
                      {member.firstName} {member.lastName}
                    </p>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                      {member.loginId} · {member.role} · {member.isActive ? "Active" : "Disabled"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleActive(member)}
                    className="text-[10px] font-black uppercase tracking-widest text-gray-500 hover:text-gray-900 dark:hover:text-white"
                  >
                    {member.isActive ? "Disable" : "Enable"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleCreate} className="space-y-4 border-t border-gray-100 dark:border-gray-800 pt-6">
          <div className="flex items-center gap-2">
            <UserPlus size={16} className="text-primary-900 dark:text-primary-400" />
            <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Create Focal Account</h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input className={inputClass} placeholder="Login ID (e.g. OFF-CLINIC)" value={form.loginId} onChange={(e) => setForm((p) => ({ ...p, loginId: e.target.value }))} required />
            <input className={inputClass} type="password" placeholder="Password (min 6 chars)" value={form.password} onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))} required />
            <input className={inputClass} placeholder="First name" value={form.firstName} onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))} required />
            <input className={inputClass} placeholder="Last name" value={form.lastName} onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))} required />
            <input className={inputClass} placeholder="Email (optional)" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
            <select className={inputClass} value={form.role} onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as "FOCAL" | "HEAD" }))}>
              <option value="FOCAL">Focal Person</option>
              <option value="HEAD">Office Head</option>
            </select>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-primary-900 px-6 py-3 text-xs font-black uppercase tracking-widest text-white hover:bg-primary-800 disabled:opacity-50"
            >
              {saving ? "Creating..." : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </CustomModal>
  );
};

export default OfficeAccessModal;
