import { useState, useEffect } from 'react';
import { axiosInstance } from '../App';
import { getErrorMessage } from '../utils/errors';
import { Card } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Switch } from '../components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../components/ui/alert-dialog';
import { toast } from 'sonner';
import { Plus, UserCog, Trash2, Settings, X, Shield, Users as UsersIcon, Phone, Clock, ChevronDown, ChevronUp } from 'lucide-react';

function formatAuditAction(action) {
  if (!action) return '';
  const text = action.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default function Users() {
  const [users, setUsers] = useState([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [permissionsDialogOpen, setPermissionsDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [auditLog, setAuditLog] = useState([]);
  const [showAllAuditLog, setShowAllAuditLog] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    full_name: '',
    phone: '',
    password: '',
    role: 'staff',
  });
  const [permissions, setPermissions] = useState({
    products: true,
    customers: true,
    suppliers: true,
    sales: true,
    purchases: true,
    payments: true,
    reports: true,
    users: false,
  });

  useEffect(() => {
    fetchUsers();
    fetchAuditLog();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await axiosInstance.get('/users');
      setUsers(res.data);
    } catch (error) {
      toast.error('Failed to load users');
    }
  };

  const fetchAuditLog = async () => {
    try {
      const res = await axiosInstance.get('/audit-log/');
      setAuditLog(res.data);
    } catch (error) {
      // Non-critical — silently skip if unavailable
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // Validate password strength
      if (formData.password.length < 8) {
        toast.error('Password must be at least 8 characters long');
        return;
      }

      // Validate password has required characters
      const hasUpper = /[A-Z]/.test(formData.password);
      const hasLower = /[a-z]/.test(formData.password);
      const hasNumber = /\d/.test(formData.password);
      const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(formData.password);

      if (!hasUpper || !hasLower || !hasNumber || !hasSpecial) {
        toast.error('Password must contain uppercase, lowercase, number, and special character');
        return;
      }

      // Include permissions in the request - backend expects UserPermissions object
      // Pydantic will automatically convert the plain object to UserPermissions
      const payload = {
        username: formData.username.trim(),
        email: formData.email.trim(),
        full_name: formData.full_name.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        role: formData.role,
        permissions: {
          products: permissions.products,
          customers: permissions.customers,
          suppliers: permissions.suppliers,
          sales: permissions.sales,
          purchases: permissions.purchases,
          payments: permissions.payments,
          reports: permissions.reports,
          users: permissions.users,
        },
      };

      await axiosInstance.post('/auth/register', payload);
      toast.success('User created successfully');
      setDialogOpen(false);
      resetForm();
      fetchUsers();
    } catch (error) {
      console.error('User creation error:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);

      let errorMessage = 'Operation failed';
      if (error.response?.data?.detail) {
        errorMessage = getErrorMessage(error, 'Operation failed');
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.status === 401) {
        errorMessage = 'Unauthorized: You must be an admin to create users';
      } else if (error.response?.status === 403) {
        errorMessage = 'Forbidden: Admin access required';
      } else if (error.response?.status === 400) {
        errorMessage = getErrorMessage(error, 'Invalid input data');
      } else if (error.message) {
        errorMessage = error.message;
      }

      toast.error(errorMessage);
    }
  };

  const resetForm = () => {
    setFormData({
      username: '',
      email: '',
      full_name: '',
      phone: '',
      password: '',
      role: 'staff',
    });
    setPermissions({
      products: true,
      customers: true,
      suppliers: true,
      sales: true,
      purchases: true,
      payments: true,
      reports: true,
      users: false,
    });
  };

  const openPermissionsDialog = (user) => {
    setSelectedUser(user);
    if (user.permissions) {
      setPermissions(user.permissions);
    } else {
      setPermissions({
        products: true,
        customers: true,
        suppliers: true,
        sales: true,
        purchases: true,
        payments: true,
        reports: true,
        users: false,
      });
    }
    setPermissionsDialogOpen(true);
  };

  const handleUpdatePermissions = async () => {
    try {
      await axiosInstance.put(`/users/${selectedUser.id}/permissions`, {
        permissions: permissions,
      });
      toast.success('Permissions updated successfully');
      setPermissionsDialogOpen(false);
      fetchUsers();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update permissions'));
    }
  };

  const handleDeleteUser = async () => {
    try {
      await axiosInstance.delete(`/users/${selectedUser.id}`);
      toast.success('User deleted successfully');
      setDeleteDialogOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete user'));
    }
  };

  const openDeleteDialog = (user) => {
    setSelectedUser(user);
    setDeleteDialogOpen(true);
  };

  const totalUsers = users.length;
  const adminCount = users.filter(u => u.role === 'admin').length;
  const staffCount = users.filter(u => u.role === 'staff').length;
  const retailerCount = users.filter(u => u.role === 'retailer').length;

  return (
    <div className="space-y-8 animate-fadeIn" data-testid="users-page">
      {/* Premium Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            User Management
          </h1>
          <p className="text-muted-foreground text-base font-medium">Manage system users and permissions</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button
              onClick={() => {
                resetForm();
                setDialogOpen(true);
              }}
              data-testid="add-user-button"
              className="btn-premium space-x-2 text-sm h-11 px-6 rounded-xl"
            >
              <Plus className="w-4 h-4" />
              <span className="font-semibold">Add User</span>
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-foreground">Add New User</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-foreground font-bold">Username *</Label>
                <Input
                  id="username"
                  data-testid="user-username-input"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                  className="input-premium h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground font-bold">Email *</Label>
                <Input
                  id="email"
                  data-testid="user-email-input"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                  className="input-premium h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="full_name" className="text-foreground font-bold">Full Name *</Label>
                <Input
                  id="full_name"
                  data-testid="user-fullname-input"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                  className="input-premium h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone" className="text-foreground font-bold">Phone</Label>
                <Input
                  id="phone"
                  data-testid="user-phone-input"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="input-premium h-11"
                  placeholder="+91XXXXXXXXXX"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground font-bold">Password *</Label>
                <Input
                  id="password"
                  data-testid="user-password-input"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  className="input-premium h-11"
                  placeholder="Min 8 chars, uppercase, lowercase, number, special"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role" className="text-foreground font-bold">Role *</Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value })}
                >
                  <SelectTrigger id="role" data-testid="user-role-select">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">Staff</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="retailer">Retailer</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex space-x-3 pt-4">
                <Button type="submit" data-testid="save-user-button" className="btn-premium flex-1 h-11">
                  Create User
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}
                  data-testid="cancel-user-button"
                  className="h-11 px-6"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Premium Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Total Users</p>
              <p className="text-3xl font-bold text-gradient-primary truncate">{totalUsers}</p>
            </div>
            <div className="w-16 h-16 rounded-2xl gradient-primary shadow-glow flex items-center justify-center shrink-0">
              <UsersIcon className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>

        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Admins</p>
              <p className="text-3xl font-bold text-gradient-danger truncate">{adminCount}</p>
            </div>
            <div className="w-16 h-16 rounded-2xl gradient-danger shadow-glow flex items-center justify-center shrink-0">
              <Shield className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>

        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Staff</p>
              <p className="text-3xl font-bold text-gradient-success truncate">{staffCount}</p>
            </div>
            <div className="w-16 h-16 rounded-2xl gradient-success shadow-glow flex items-center justify-center shrink-0">
              <UserCog className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>

        <Card className="card-premium p-6 premium-surface hover-lift">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Retailers</p>
              <p className="text-3xl font-bold truncate" style={{ color: '#7c3aed' }}>{retailerCount}</p>
            </div>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'linear-gradient(135deg, #7c3aed, #a855f7)' }}>
              <UsersIcon className="w-8 h-8 text-white" />
            </div>
          </div>
        </Card>
      </div>

      {/* Premium Users Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {users.map((user, index) => (
          <Card
            key={user.id}
            data-testid={`user-card-${user.id}`}
            className="card-premium p-6 premium-surface hover-lift"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between gap-2 mb-5">
              <div className="flex items-center space-x-3 min-w-0">
                <div className={`w-14 h-14 rounded-2xl shadow-glow flex items-center justify-center shrink-0 ${
                  user.role === 'admin' ? 'gradient-danger' :
                  user.role === 'retailer' ? '' : 'gradient-primary'
                }`} style={user.role === 'retailer' ? { background: 'linear-gradient(135deg, #7c3aed, #a855f7)' } : {}}>
                  <UserCog className="w-7 h-7 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-foreground text-lg truncate">{user.full_name}</h3>
                  <p className="text-sm text-muted-foreground font-medium truncate">@{user.username}</p>
                  {user.phone && (
                    <p className="text-sm text-muted-foreground font-medium flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{user.phone}</span>
                    </p>
                  )}
                </div>
              </div>
              <span
                className={`badge-premium shrink-0 ${
                  user.role === 'admin' ? 'gradient-danger' :
                  user.role === 'retailer' ? '' : 'gradient-primary'
                }`}
                style={user.role === 'retailer' ? { background: 'linear-gradient(135deg, #7c3aed, #a855f7)' } : {}}
              >
                {user.role.toUpperCase()}
              </span>
            </div>

            <div className="space-y-2 mb-5">
              <div className="flex justify-between gap-2 text-sm">
                <span className="text-muted-foreground font-medium shrink-0">Email:</span>
                <span className="font-semibold truncate min-w-0 ml-2 text-foreground">{user.email}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground font-medium">Created:</span>
                <span className="font-semibold text-foreground">
                  {new Date(user.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              {user.role === 'retailer' ? (
                <div className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg border border-purple-200 bg-purple-50 text-purple-700 text-xs font-semibold">
                  <UsersIcon className="w-3.5 h-3.5" />
                  Retailer Portal Access
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openPermissionsDialog(user)}
                  disabled={user.role === 'admin'}
                  className="flex-1 text-xs h-9 border-border hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 hover:border-indigo-300 font-semibold"
                  data-testid={`permissions-button-${user.id}`}
                >
                  <Settings className="w-3.5 h-3.5 mr-1" />
                  Permissions
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => openDeleteDialog(user)}
                disabled={user.role === 'admin'}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 text-xs h-9"
                data-testid={`delete-button-${user.id}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {users.length === 0 && (
        <Card className="card-premium p-16 premium-surface">
          <div className="text-center">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 mx-auto mb-4 flex items-center justify-center">
              <UserCog className="w-10 h-10 text-indigo-600" />
            </div>
            <p className="text-muted-foreground font-semibold text-lg">No users found</p>
            <p className="text-muted-foreground text-sm mt-1">Start by adding your first user</p>
          </div>
        </Card>
      )}

      {/* Activity Log */}
      {auditLog.length > 0 && (
        <Card className="card-premium p-6 premium-surface">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-bold text-foreground">Activity Log</h3>
            </div>
            {auditLog.length > 5 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground"
                onClick={() => setShowAllAuditLog((v) => !v)}
              >
                {showAllAuditLog ? (
                  <>Show less <ChevronUp className="w-3.5 h-3.5 ml-1" /></>
                ) : (
                  <>View all <ChevronDown className="w-3.5 h-3.5 ml-1" /></>
                )}
              </Button>
            )}
          </div>
          <div className={`space-y-0 divide-y divide-border ${showAllAuditLog ? 'max-h-[40vh] overflow-y-auto' : ''}`}>
            {(showAllAuditLog ? auditLog : auditLog.slice(0, 5)).map((entry, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    {formatAuditAction(entry.action)}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {entry.actor}
                    {entry.details ? ` · ${entry.details}` : ''}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground shrink-0 whitespace-nowrap">
                  {entry.created_at ? new Date(entry.created_at).toLocaleString() : ''}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Permissions Dialog */}
      <Dialog open={permissionsDialogOpen} onOpenChange={setPermissionsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span className="text-gradient-primary font-bold">Manage Permissions - {selectedUser?.full_name}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setPermissionsDialogOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-4">
            {selectedUser?.role === 'retailer' ? (
              <div className="rounded-xl border border-purple-200 bg-purple-50 p-5 text-center space-y-2">
                <UsersIcon className="w-10 h-10 text-purple-500 mx-auto" />
                <p className="font-bold text-purple-800">Retailer Portal Access</p>
                <p className="text-sm text-purple-600">
                  Retailers have a dedicated portal with fixed access to:<br />
                  Browse Products · Place Orders · View Ledger · Track Repairs
                </p>
                <p className="text-xs text-purple-500">Staff permissions do not apply to retailer accounts.</p>
                <Button variant="outline" onClick={() => setPermissionsDialogOpen(false)} className="mt-2 h-9">Close</Button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {[
                    { key: 'products', label: 'Products' },
                    { key: 'customers', label: 'Customers' },
                    { key: 'suppliers', label: 'Suppliers' },
                    { key: 'sales', label: 'Sales' },
                    { key: 'purchases', label: 'Purchases' },
                    { key: 'payments', label: 'Payments' },
                    { key: 'reports', label: 'Reports' },
                  ].map((perm) => (
                    <div key={perm.key} className="flex items-center justify-between p-3 bg-muted rounded-xl">
                      <Label htmlFor={perm.key} className="text-sm font-semibold text-foreground">
                        {perm.label}
                      </Label>
                      <Switch
                        id={perm.key}
                        checked={permissions[perm.key]}
                        onCheckedChange={(checked) =>
                          setPermissions({ ...permissions, [perm.key]: checked })
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="pt-4 border-t border-border">
                  <div className="flex gap-3">
                    <Button
                      onClick={handleUpdatePermissions}
                      className="btn-premium flex-1 h-11"
                      data-testid="save-permissions-button"
                    >
                      Save Permissions
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setPermissionsDialogOpen(false)}
                      className="h-11 px-6"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-gradient-danger">Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedUser?.full_name}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteUser}
              className="bg-red-600 hover:bg-red-700"
              data-testid="confirm-delete-button"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
