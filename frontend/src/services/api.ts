/**
 * API Service - Simulates backend API calls
 * In production, this would connect to the actual backend
 */

import { v4 as uuidv4 } from 'uuid';

// Mock data store
const mockDB = {
  users: [] as any[],
  carts: {} as Record<string, any>,
  plans: [
    { id: 'starter', name: 'Starter', price: 29, interval: 'monthly', features: ['5 users', '10 projects', '10GB storage'] },
    { id: 'professional', name: 'Professional', price: 99, interval: 'monthly', features: ['25 users', 'Unlimited projects', '100GB storage', 'API access'] },
    { id: 'enterprise', name: 'Enterprise', price: 299, interval: 'monthly', features: ['Unlimited users', 'Unlimited projects', '1TB storage', 'SSO'] },
  ],
  addOns: [
    { id: 'extra-users', name: 'Additional Users', price: 10, unit: 'per user' },
    { id: 'extra-storage', name: 'Extra Storage', price: 5, unit: 'per 10GB' },
    { id: 'premium-support', name: 'Premium Support', price: 199, unit: 'per month' },
  ],
  orders: [] as any[],
};

// Simulate API delay
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Auth API
export const authAPI = {
  async register(data: { email: string; password: string; firstName: string; lastName: string }) {
    await delay(500);
    const user = {
      id: uuidv4(),
      ...data,
      createdAt: new Date().toISOString(),
    };
    mockDB.users.push(user);
    const token = `mock-jwt-token-${user.id}`;
    return { user: { ...user, password: undefined }, token };
  },

  async login(data: { email: string; password: string }) {
    await delay(500);
    const user = mockDB.users.find(u => u.email === data.email);
    if (!user) throw new Error('Invalid credentials');
    const token = `mock-jwt-token-${user.id}`;
    return { user: { ...user, password: undefined }, token };
  },

  async getMe(token: string) {
    await delay(300);
    const userId = token.replace('mock-jwt-token-', '');
    const user = mockDB.users.find(u => u.id === userId);
    if (!user) throw new Error('User not found');
    return { ...user, password: undefined };
  },
};

// Plans API
export const plansAPI = {
  async getAll() {
    await delay(300);
    return mockDB.plans;
  },

  async getById(id: string) {
    await delay(200);
    return mockDB.plans.find(p => p.id === id);
  },
};

// Cart API
export const cartAPI = {
  async getCart(userId: string) {
    await delay(200);
    return mockDB.carts[userId] || { items: [], coupon: null };
  },

  async addItem(userId: string, item: any) {
    await delay(300);
    if (!mockDB.carts[userId]) {
      mockDB.carts[userId] = { items: [], coupon: null };
    }
    const existingItem = mockDB.carts[userId].items.find((i: any) => i.id === item.id);
    if (existingItem) {
      existingItem.quantity += item.quantity || 1;
    } else {
      mockDB.carts[userId].items.push({ ...item, quantity: item.quantity || 1 });
    }
    return mockDB.carts[userId];
  },

  async removeItem(userId: string, itemId: string) {
    await delay(200);
    if (mockDB.carts[userId]) {
      mockDB.carts[userId].items = mockDB.carts[userId].items.filter((i: any) => i.id !== itemId);
    }
    return mockDB.carts[userId];
  },

  async updateQuantity(userId: string, itemId: string, quantity: number) {
    await delay(200);
    if (mockDB.carts[userId]) {
      const item = mockDB.carts[userId].items.find((i: any) => i.id === itemId);
      if (item) item.quantity = quantity;
    }
    return mockDB.carts[userId];
  },

  async applyCoupon(userId: string, code: string) {
    await delay(300);
    if (!mockDB.carts[userId]) mockDB.carts[userId] = { items: [], coupon: null };
    
    const validCoupons: Record<string, number> = {
      'SAVE20': 0.20,
      'WELCOME10': 0.10,
      'SUMMER50': 0.50,
    };
    
    if (validCoupons[code]) {
      mockDB.carts[userId].coupon = { code, discount: validCoupons[code] };
      return { success: true, coupon: mockDB.carts[userId].coupon };
    }
    throw new Error('Invalid coupon code');
  },

  async clearCart(userId: string) {
    await delay(200);
    mockDB.carts[userId] = { items: [], coupon: null };
    return mockDB.carts[userId];
  },
};

// Checkout API
export const checkoutAPI = {
  async process(userId: string, _paymentData: any) {
    await delay(1000);
    const cart = mockDB.carts[userId];
    if (!cart || cart.items.length === 0) throw new Error('Cart is empty');
    
    const subtotal = cart.items.reduce((sum: number, item: any) => sum + (item.price * item.quantity), 0);
    const discount = cart.coupon ? subtotal * cart.coupon.discount : 0;
    const tax = (subtotal - discount) * 0.08;
    const total = subtotal - discount + tax;
    
    const order = {
      id: `ORD-${Date.now()}`,
      userId,
      items: cart.items,
      subtotal,
      discount,
      tax,
      total,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    
    mockDB.orders.push(order);
    mockDB.carts[userId] = { items: [], coupon: null };
    
    return { order, success: true };
  },
};

// User API
export const userAPI = {
  async getProfile(userId: string) {
    await delay(200);
    const user = mockDB.users.find(u => u.id === userId);
    return { ...user, password: undefined };
  },

  async updateProfile(userId: string, data: any) {
    await delay(300);
    const user = mockDB.users.find(u => u.id === userId);
    if (user) {
      Object.assign(user, data);
    }
    return { ...user, password: undefined };
  },
};
