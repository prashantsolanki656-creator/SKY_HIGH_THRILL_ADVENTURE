import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Pencil, Trash2, UserCheck, UserX, KeyRound, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuthStore } from '@/store/authStore';
import { getUsers, createUser, updateUser, deleteUser, addActivityLog } from '@/services/db';
import supabase from '@/lib/supabase';
import type { User, Zone } from '@/types/types';
import { nowDateTime } from '@/lib/dateUtils';
import { useTableRealtime } from '@/hooks/useRealtime';

const ALL_PERMISSIONS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'entry', label: 'Daily Entry' },
  { key: 'summary', label: 'Monthly Summary' },
  { key: 'cashbook', label: 'Cash Book' },
  { key: 'history', label: 'History' },
  { key: 'advance', label: 'Advances' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'actlog', label: 'Activity Log' },
  { key: 'inventory', label: 'Inventory (Restaurant only)' },
];

interface UserForm {
  employee_id: string;
  name: string;
  password: string;
  zone: Zone | '';
  permissions: string[];
}

const defaultForm = (): UserForm => ({
  employee_id: '',
  name: '',
  password: '',
  zone: '',
  permissions: ['dashboard', 'entry', 'summary', 'cashbook', 'history', 'advance', 'notifications'],
});

export default function ManageUsersPage() {
  const { activeZone, user: currentUser } = useAuthStore();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [form, setForm] = useState<UserForm>(defaultForm());
  const [showChangePass, setShowChangePass] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [filterZone, setFilterZone] = useState<Zone | 'ALL'>('ALL');

  const fetchUsers = useCallback(async () => {
    if (!activeZone) return;
    setLoading(true);
    // Fetch employees for both zones (owner access)
    const { data } = await supabase.from('users').select('*').neq('role', 'OWNER').order('created_at');
    setUsers(Array.isArray(data) ? data as User[] : []);
    setLoading(false);
  }, [activeZone]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const filteredUsers = filterZone === 'ALL' ? users : users.filter((u) => u.zone === filterZone);

  const hashPw = async (pw: string): Promise<string> => {
    const { data, error } = await supabase.rpc('hash_password', { p_password: pw });
    if (error || !data) throw new Error('Failed to hash password');
    return data as string;
  };

  const handleSubmit = async () => {
    if (!form.employee_id || !form.name || !form.zone) { toast.error('Fill required fields'); return; }
    if (!editUser && !form.password) { toast.error('Password required for new user'); return; }
    try {
      const payload: Partial<User> & { password_hash?: string } = {
        employee_id: form.employee_id.toUpperCase(),
        name: form.name,
        zone: form.zone as Zone,
        role: 'EMPLOYEE',
        permissions: form.permissions,
        is_active: true,
      };
      if (form.password) {
        payload.password_hash = await hashPw(form.password);
      }
      if (editUser) {
        await updateUser(editUser.id, payload);
        toast.success('User updated');
      } else {
        await createUser(payload as Omit<User, 'id' | 'created_at' | 'updated_at'> & { password_hash: string });
        toast.success('User created');
      }
      const { date, time } = nowDateTime();
      await addActivityLog({ zone: activeZone!, user_id: currentUser!.employee_id, user_name: currentUser!.name, action: editUser ? 'Updated user' : 'Created user', field: 'employee_id', value: form.employee_id, date, time });
      setShowForm(false);
      setEditUser(null);
      setForm(defaultForm());
      fetchUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    }
  };

  const handleToggleActive = async (u: User) => {
    await updateUser(u.id, { is_active: !u.is_active });
    toast.success(u.is_active ? 'User disabled' : 'User enabled');
    fetchUsers();
  };

  const handleDelete = async (u: User) => {
    await deleteUser(u.id);
    toast.success('User deleted');
    fetchUsers();
  };

  const handleChangePassword = async () => {
    if (!showChangePass || !newPassword || newPassword.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    try {
      const hash = await hashPw(newPassword);
      await updateUser(showChangePass.id, { password_hash: hash });
      toast.success('Password changed');
      setShowChangePass(null);
      setNewPassword('');
    } catch {
      toast.error('Failed to change password');
    }
  };

  const togglePermission = (perm: string) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(perm)
        ? f.permissions.filter((p) => p !== perm)
        : [...f.permissions, perm],
    }));
  };

  const openEdit = (u: User) => {
    setEditUser(u);
    setForm({ employee_id: u.employee_id, name: u.name, password: '', zone: u.zone || '', permissions: u.permissions || [] });
    setShowForm(true);
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-black" style={{ color: '#0f172a' }}>Manage Users</h1>
          <p className="text-sm text-muted-foreground font-body">{filteredUsers.length} employees</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            {(['ALL', 'RESTAURANT', 'GAMEZONE'] as const).map((z) => (
              <button key={z} onClick={() => setFilterZone(z)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium font-body transition-colors ${filterZone === z ? 'bg-primary text-primary-foreground' : 'bg-card border border-border text-muted-foreground hover:text-foreground'}`}>
                {z === 'ALL' ? 'All' : z === 'RESTAURANT' ? '🍽️' : '🎮'}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => { setEditUser(null); setForm(defaultForm()); setShowForm(true); }} className="gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add User
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          [...Array(4)].map((_, i) => <div key={i} className="bg-card border border-border rounded-2xl h-40 animate-pulse" />)
        ) : filteredUsers.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground font-body">No users found</div>
        ) : filteredUsers.map((u) => (
          <motion.div
            key={u.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`bg-card border rounded-2xl p-5 h-full flex flex-col ${u.is_active ? 'border-border' : 'border-border/40 opacity-60'}`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold ${u.zone === 'RESTAURANT' ? 'bg-orange-500/20 text-orange-600' : 'bg-primary/20 text-primary'}`}>
                  {u.name.charAt(0)}
                </div>
                <div>
                  <p className="font-semibold text-sm text-foreground font-body">{u.name}</p>
                  <p className="text-xs text-muted-foreground">{u.employee_id}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <span className={`text-xs px-2 py-0.5 rounded-full ${u.zone === 'RESTAURANT' ? 'bg-orange-500/20 text-orange-600' : 'bg-primary/20 text-primary'}`}>
                  {u.zone === 'RESTAURANT' ? '🍽️' : '🎮'} {u.zone}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 mb-3 flex-1">
              {(u.permissions || []).slice(0, 4).map((p) => (
                <span key={p} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-body">{p}</span>
              ))}
              {(u.permissions || []).length > 4 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-body">+{(u.permissions || []).length - 4}</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 pt-3 border-t border-border mt-auto">
              <button onClick={() => openEdit(u)} className="p-1.5 rounded hover:bg-muted transition-colors text-muted-foreground" title="Edit">
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setShowChangePass(u)} className="p-1.5 rounded hover:bg-primary/20 transition-colors text-muted-foreground hover:text-primary" title="Change Password">
                <KeyRound className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => handleToggleActive(u)} className={`p-1.5 rounded transition-colors ${u.is_active ? 'hover:bg-yellow-500/20 text-muted-foreground hover:text-amber-600' : 'hover:bg-emerald-500/20 text-muted-foreground hover:text-emerald-600'}`} title={u.is_active ? 'Disable' : 'Enable'}>
                {u.is_active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => handleDelete(u)} className="p-1.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${u.is_active ? 'bg-emerald-500/20 text-emerald-600' : 'bg-muted text-muted-foreground'}`}>
                {u.is_active ? 'Active' : 'Disabled'}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Add/Edit User Dialog */}
      <Dialog open={showForm} onOpenChange={(o) => { setShowForm(o); if (!o) { setEditUser(null); setForm(defaultForm()); } }}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg bg-card border-border">
          <DialogHeader><DialogTitle className="font-heading">{editUser ? 'Edit User' : 'Add Employee'}</DialogTitle></DialogHeader>
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Employee ID *</Label>
                <Input value={form.employee_id} onChange={(e) => setForm((f) => ({ ...f, employee_id: e.target.value.toUpperCase() }))} placeholder="EMP01" className="bg-input border-border uppercase" disabled={!!editUser} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Name *</Label>
                <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Full name" className="bg-input border-border" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Zone *</Label>
                <select value={form.zone} onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value as Zone }))} className="w-full px-3 py-2 rounded-lg bg-input border border-border text-sm text-foreground font-body focus:outline-none focus:ring-1 focus:ring-primary">
                  <option value="">Select Zone</option>
                  <option value="RESTAURANT">🍽️ Restaurant</option>
                  <option value="GAMEZONE">🎮 Gamezone</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">{editUser ? 'New Password (leave blank to keep)' : 'Password *'}</Label>
                <Input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} placeholder="Min 6 chars" className="bg-input border-border" />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Permissions</Label>
              <div className="grid grid-cols-2 gap-2">
                {ALL_PERMISSIONS.map((perm) => (
                  <button
                    key={perm.key}
                    type="button"
                    onClick={() => togglePermission(perm.key)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-body border transition-colors text-left ${
                      form.permissions.includes(perm.key)
                        ? 'bg-primary/20 border-primary/50 text-primary'
                        : 'bg-muted border-border text-muted-foreground hover:border-border/80'
                    }`}
                  >
                    <div className={`w-3 h-3 rounded border flex items-center justify-center shrink-0 ${form.permissions.includes(perm.key) ? 'bg-primary border-primary' : 'border-muted-foreground'}`}>
                      {form.permissions.includes(perm.key) && <div className="w-1.5 h-1.5 bg-white rounded-sm" />}
                    </div>
                    {perm.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button onClick={handleSubmit}>{editUser ? 'Update' : 'Create User'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog */}
      <Dialog open={!!showChangePass} onOpenChange={(o) => { if (!o) { setShowChangePass(null); setNewPassword(''); } }}>
        <DialogContent className="max-w-[calc(100%-2rem)] md:max-w-sm bg-card border-border">
          <DialogHeader><DialogTitle className="font-heading">Change Password: {showChangePass?.name}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">New Password</Label>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Min 6 characters" className="bg-input border-border" autoFocus />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setShowChangePass(null)}>Cancel</Button>
              <Button onClick={handleChangePassword} disabled={newPassword.length < 6}>Change Password</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
