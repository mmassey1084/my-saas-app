/**
 * Admin Dashboard
 * Admin interface for managing plans, promotions, users, and orders
 */

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  LayoutDashboard, 
  Package, 
  Tag, 
  Users, 
  ShoppingCart,
  Plus,
  Search,
  TrendingUp,
  DollarSign,
  UserPlus,
  CreditCard,
  Edit2,
  Trash2,
  Check,
  X,
  Eye
} from 'lucide-react';
import { useAppStore } from '@/store/appStore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// Initial mock data
const initialStats = [
  { label: 'Total Revenue', value: '$124,500', change: '+12%', icon: DollarSign },
  { label: 'Active Users', value: '1,234', change: '+8%', icon: Users },
  { label: 'New Signups', value: '56', change: '+23%', icon: UserPlus },
  { label: 'MRR', value: '$45,200', change: '+5%', icon: CreditCard },
];

const initialPlans = [
  { id: 1, name: 'Starter', price: 29, users: 450, revenue: 13050, status: 'active' },
  { id: 2, name: 'Professional', price: 99, users: 320, revenue: 31680, status: 'active' },
  { id: 3, name: 'Enterprise', price: 299, users: 89, revenue: 26611, status: 'active' },
];

const initialPromotions = [
  { id: 1, code: 'SUMMER20', type: 'percentage', value: 20, usage: 45, maxUsage: 100, status: 'active' },
  { id: 2, code: 'WELCOME50', type: 'fixed', value: 50, usage: 123, maxUsage: 200, status: 'active' },
  { id: 3, code: 'BLACKFRIDAY', type: 'percentage', value: 30, usage: 0, maxUsage: 500, status: 'scheduled' },
];

const initialUsers = [
  { id: 1, name: 'John Doe', email: 'john@example.com', plan: 'Professional', status: 'active', joined: '2024-01-15' },
  { id: 2, name: 'Jane Smith', email: 'jane@example.com', plan: 'Enterprise', status: 'active', joined: '2024-01-10' },
  { id: 3, name: 'Bob Johnson', email: 'bob@example.com', plan: 'Starter', status: 'inactive', joined: '2023-12-20' },
];

const initialOrders = [
  { id: 'ORD-001', customer: 'John Doe', email: 'john@example.com', amount: 99, status: 'completed', date: '2024-01-20', items: ['Professional Plan'] },
  { id: 'ORD-002', customer: 'Jane Smith', email: 'jane@example.com', amount: 299, status: 'completed', date: '2024-01-19', items: ['Enterprise Plan'] },
  { id: 'ORD-003', customer: 'Bob Johnson', email: 'bob@example.com', amount: 29, status: 'pending', date: '2024-01-18', items: ['Starter Plan'] },
];

const recentActivity = [
  { action: 'New subscription', user: 'john@example.com', date: '2024-01-20 10:30 AM' },
  { action: 'Plan upgraded', user: 'jane@example.com', date: '2024-01-20 09:15 AM' },
  { action: 'Payment received', user: 'bob@example.com', date: '2024-01-19 04:45 PM' },
  { action: 'New promotion created', user: 'admin@example.com', date: '2024-01-19 02:00 PM' },
];

export default function Admin() {
  const { showToast } = useAppStore();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Data states
  const [plans, setPlans] = useState(initialPlans);
  const [promotions, setPromotions] = useState(initialPromotions);
  const [users, setUsers] = useState(initialUsers);
  const [orders, setOrders] = useState(initialOrders);
  const [activity, setActivity] = useState(recentActivity);

  // Dialog states
  const [showPlanDialog, setShowPlanDialog] = useState(false);
  const [showPromoDialog, setShowPromoDialog] = useState(false);
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [deleteType, setDeleteType] = useState<'plan' | 'promo' | 'user' | 'order'>('plan');

  // Form states
  const [planForm, setPlanForm] = useState({ name: '', price: '', features: '' });
  const [promoForm, setPromoForm] = useState({ code: '', type: 'percentage', value: '', maxUsage: '' });
  const [userForm, setUserForm] = useState({ name: '', email: '', plan: 'Starter' });

  // Filter functions
  const filterData = (data: any[], fields: string[]) => {
    if (!searchQuery) return data;
    return data.filter(item => 
      fields.some(field => 
        String(item[field]).toLowerCase().includes(searchQuery.toLowerCase())
      )
    );
  };

  // CRUD Operations
  const handleAddPlan = () => {
    if (!planForm.name || !planForm.price) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    const newPlan = {
      id: Date.now(),
      name: planForm.name,
      price: parseInt(planForm.price),
      users: 0,
      revenue: 0,
      status: 'active'
    };
    setPlans([...plans, newPlan]);
    setPlanForm({ name: '', price: '', features: '' });
    setShowPlanDialog(false);
    showToast('Plan created successfully!', 'success');
    addActivity('New plan created', 'admin@example.com');
  };

  const handleEditPlan = () => {
    if (!planForm.name || !planForm.price) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    setPlans(plans.map(p => p.id === editingItem.id ? { 
      ...p, 
      name: planForm.name, 
      price: parseInt(planForm.price) 
    } : p));
    setPlanForm({ name: '', price: '', features: '' });
    setEditingItem(null);
    setShowPlanDialog(false);
    showToast('Plan updated successfully!', 'success');
  };

  const handleDelete = () => {
    switch (deleteType) {
      case 'plan':
        setPlans(plans.filter(p => p.id !== editingItem.id));
        break;
      case 'promo':
        setPromotions(promotions.filter(p => p.id !== editingItem.id));
        break;
      case 'user':
        setUsers(users.filter(u => u.id !== editingItem.id));
        break;
      case 'order':
        setOrders(orders.filter(o => o.id !== editingItem.id));
        break;
    }
    setShowDeleteDialog(false);
    setEditingItem(null);
    showToast('Item deleted successfully!', 'success');
  };

  const handleAddPromo = () => {
    if (!promoForm.code || !promoForm.value || !promoForm.maxUsage) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    const newPromo = {
      id: Date.now(),
      code: promoForm.code.toUpperCase(),
      type: promoForm.type,
      value: parseInt(promoForm.value),
      usage: 0,
      maxUsage: parseInt(promoForm.maxUsage),
      status: 'active'
    };
    setPromotions([...promotions, newPromo]);
    setPromoForm({ code: '', type: 'percentage', value: '', maxUsage: '' });
    setShowPromoDialog(false);
    showToast('Promotion created successfully!', 'success');
    addActivity('New promotion created', 'admin@example.com');
  };

  const handleAddUser = () => {
    if (!userForm.name || !userForm.email) {
      showToast('Please fill in all required fields', 'error');
      return;
    }
    const newUser = {
      id: Date.now(),
      name: userForm.name,
      email: userForm.email,
      plan: userForm.plan,
      status: 'active',
      joined: new Date().toISOString().split('T')[0]
    };
    setUsers([...users, newUser]);
    setUserForm({ name: '', email: '', plan: 'Starter' });
    setShowUserDialog(false);
    showToast('User added successfully!', 'success');
    addActivity('New user added', 'admin@example.com');
  };

  const handleToggleUserStatus = (userId: number) => {
    setUsers(users.map(u => 
      u.id === userId ? { ...u, status: u.status === 'active' ? 'inactive' : 'active' } : u
    ));
    showToast('User status updated!', 'success');
  };

  const handleTogglePromoStatus = (promoId: number) => {
    setPromotions(promotions.map(p => 
      p.id === promoId ? { ...p, status: p.status === 'active' ? 'inactive' : 'active' } : p
    ));
    showToast('Promotion status updated!', 'success');
  };

  const addActivity = (action: string, user: string) => {
    const newActivity = {
      action,
      user,
      date: new Date().toLocaleString()
    };
    setActivity([newActivity, ...activity]);
  };

  const openEditPlan = (plan: any) => {
    setEditingItem(plan);
    setPlanForm({ name: plan.name, price: String(plan.price), features: '' });
    setShowPlanDialog(true);
  };

  const openDeleteDialog = (item: any, type: 'plan' | 'promo' | 'user' | 'order') => {
    setEditingItem(item);
    setDeleteType(type);
    setShowDeleteDialog(true);
  };

  const filteredPlans = filterData(plans, ['name']);
  const filteredPromos = filterData(promotions, ['code']);
  const filteredUsers = filterData(users, ['name', 'email', 'plan']);
  const filteredOrders = filterData(orders, ['id', 'customer', 'email']);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-muted/50 border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
                <LayoutDashboard className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                <p className="text-sm text-muted-foreground">
                  Manage your SaaS platform
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  className="pl-10 w-64"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-8">
            <TabsTrigger value="dashboard" className="gap-2">
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </TabsTrigger>
            <TabsTrigger value="plans" className="gap-2">
              <Package className="w-4 h-4" />
              Plans
            </TabsTrigger>
            <TabsTrigger value="promotions" className="gap-2">
              <Tag className="w-4 h-4" />
              Promotions
            </TabsTrigger>
            <TabsTrigger value="users" className="gap-2">
              <Users className="w-4 h-4" />
              Users
            </TabsTrigger>
            <TabsTrigger value="orders" className="gap-2">
              <ShoppingCart className="w-4 h-4" />
              Orders
            </TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Stats */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {initialStats.map((stat, index) => (
                <Card key={index}>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">{stat.label}</p>
                        <p className="text-2xl font-bold mt-1">{stat.value}</p>
                        <p className="text-sm text-green-600 mt-1">{stat.change} this month</p>
                      </div>
                      <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                        <stat.icon className="w-6 h-6 text-primary" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Charts Placeholder */}
            <div className="grid lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Revenue Overview</CardTitle>
                </CardHeader>
                <CardContent className="h-64 flex items-center justify-center">
                  <div className="text-center text-muted-foreground">
                    <TrendingUp className="w-12 h-12 mx-auto mb-2" />
                    <p>Revenue chart would go here</p>
                    <p className="text-sm">Total: $124,500</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>User Growth</CardTitle>
                </CardHeader>
                <CardContent className="h-64 flex items-center justify-center">
                  <div className="text-center text-muted-foreground">
                    <Users className="w-12 h-12 mx-auto mb-2" />
                    <p>User growth chart would go here</p>
                    <p className="text-sm">Total: 1,234 users</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Action</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activity.slice(0, 5).map((item, index) => (
                      <TableRow key={index}>
                        <TableCell>{item.action}</TableCell>
                        <TableCell>{item.user}</TableCell>
                        <TableCell>{item.date}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Plans Tab */}
          <TabsContent value="plans">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Subscription Plans ({filteredPlans.length})</CardTitle>
                <Button onClick={() => { setEditingItem(null); setPlanForm({ name: '', price: '', features: '' }); setShowPlanDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Plan
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Users</TableHead>
                      <TableHead>Revenue</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPlans.map((plan) => (
                      <TableRow key={plan.id}>
                        <TableCell className="font-medium">{plan.name}</TableCell>
                        <TableCell>${plan.price}/mo</TableCell>
                        <TableCell>{plan.users}</TableCell>
                        <TableCell>${plan.revenue.toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant={plan.status === 'active' ? 'default' : 'secondary'} className="capitalize">
                            {plan.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openEditPlan(plan)}>
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openDeleteDialog(plan, 'plan')}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Promotions Tab */}
          <TabsContent value="promotions">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Promotions ({filteredPromos.length})</CardTitle>
                <Button onClick={() => { setPromoForm({ code: '', type: 'percentage', value: '', maxUsage: '' }); setShowPromoDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Promotion
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Value</TableHead>
                      <TableHead>Usage</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPromos.map((promo) => (
                      <TableRow key={promo.id}>
                        <TableCell className="font-medium">{promo.code}</TableCell>
                        <TableCell className="capitalize">{promo.type}</TableCell>
                        <TableCell>
                          {promo.type === 'percentage' ? `${promo.value}%` : `$${promo.value}`}
                        </TableCell>
                        <TableCell>
                          {promo.usage} / {promo.maxUsage}
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={promo.status === 'active' ? 'default' : 'secondary'}
                            className="capitalize cursor-pointer"
                            onClick={() => handleTogglePromoStatus(promo.id)}
                          >
                            {promo.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => handleTogglePromoStatus(promo.id)}>
                              {promo.status === 'active' ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openDeleteDialog(promo, 'promo')}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Users ({filteredUsers.length})</CardTitle>
                <Button onClick={() => { setUserForm({ name: '', email: '', plan: 'Starter' }); setShowUserDialog(true); }}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add User
                </Button>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Plan</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell className="font-medium">{user.name}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>{user.plan}</TableCell>
                        <TableCell>
                          <Badge 
                            variant={user.status === 'active' ? 'default' : 'secondary'}
                            className="capitalize cursor-pointer"
                            onClick={() => handleToggleUserStatus(user.id)}
                          >
                            {user.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{user.joined}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => handleToggleUserStatus(user.id)}>
                              {user.status === 'active' ? <X className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openDeleteDialog(user, 'user')}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Orders Tab */}
          <TabsContent value="orders">
            <Card>
              <CardHeader>
                <CardTitle>Orders ({filteredOrders.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order ID</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredOrders.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="font-medium">{order.id}</TableCell>
                        <TableCell>{order.customer}</TableCell>
                        <TableCell>${order.amount}</TableCell>
                        <TableCell>
                          <Badge 
                            variant={order.status === 'completed' ? 'default' : 'secondary'}
                            className="capitalize"
                          >
                            {order.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{order.date}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="sm" onClick={() => { setEditingItem(order); setShowOrderDialog(true); }}>
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openDeleteDialog(order, 'order')}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Plan Dialog */}
      <Dialog open={showPlanDialog} onOpenChange={setShowPlanDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Edit Plan' : 'Create New Plan'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Plan Name</Label>
              <Input 
                placeholder="e.g., Business" 
                value={planForm.name}
                onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Price (per month)</Label>
              <Input 
                type="number" 
                placeholder="99" 
                value={planForm.price}
                onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Features (comma-separated)</Label>
              <Input 
                placeholder="Unlimited users, 100GB storage, Priority support" 
                value={planForm.features}
                onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPlanDialog(false)}>Cancel</Button>
            <Button onClick={editingItem ? handleEditPlan : handleAddPlan}>
              {editingItem ? 'Update Plan' : 'Create Plan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Promotion Dialog */}
      <Dialog open={showPromoDialog} onOpenChange={setShowPromoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Promotion</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Promo Code</Label>
              <Input 
                placeholder="e.g., SUMMER20" 
                value={promoForm.code}
                onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
              />
            </div>
            <div className="space-y-2">
              <Label>Discount Type</Label>
              <Select value={promoForm.type} onValueChange={(v) => setPromoForm({ ...promoForm, type: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="percentage">Percentage (%)</SelectItem>
                  <SelectItem value="fixed">Fixed Amount ($)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Discount Value</Label>
              <Input 
                type="number" 
                placeholder={promoForm.type === 'percentage' ? '20' : '50'}
                value={promoForm.value}
                onChange={(e) => setPromoForm({ ...promoForm, value: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Max Usage</Label>
              <Input 
                type="number" 
                placeholder="100" 
                value={promoForm.maxUsage}
                onChange={(e) => setPromoForm({ ...promoForm, maxUsage: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPromoDialog(false)}>Cancel</Button>
            <Button onClick={handleAddPromo}>Create Promotion</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* User Dialog */}
      <Dialog open={showUserDialog} onOpenChange={setShowUserDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input 
                placeholder="John Doe" 
                value={userForm.name}
                onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input 
                type="email"
                placeholder="john@example.com" 
                value={userForm.email}
                onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Plan</Label>
              <Select value={userForm.plan} onValueChange={(v) => setUserForm({ ...userForm, plan: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {plans.map(plan => (
                    <SelectItem key={plan.id} value={plan.name}>{plan.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUserDialog(false)}>Cancel</Button>
            <Button onClick={handleAddUser}>Add User</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Order Details Dialog */}
      <Dialog open={showOrderDialog} onOpenChange={setShowOrderDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Order Details</DialogTitle>
          </DialogHeader>
          {editingItem && (
            <div className="space-y-4 py-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order ID:</span>
                <span className="font-medium">{editingItem.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Customer:</span>
                <span className="font-medium">{editingItem.customer}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Email:</span>
                <span className="font-medium">{editingItem.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Items:</span>
                <span className="font-medium">{editingItem.items?.join(', ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount:</span>
                <span className="font-medium">${editingItem.amount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status:</span>
                <Badge variant={editingItem.status === 'completed' ? 'default' : 'secondary'}>
                  {editingItem.status}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date:</span>
                <span className="font-medium">{editingItem.date}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowOrderDialog(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Delete</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this {deleteType}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
