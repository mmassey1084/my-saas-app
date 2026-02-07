/**
 * Global App Store - State Management
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authAPI, cartAPI, plansAPI, checkoutAPI } from '@/services/api';

interface CartItem {
  id: string;
  name: string;
  description: string;
  price: number;
  quantity: number;
  type: 'plan' | 'addon';
  interval?: string;
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

interface AppState {
  // Auth
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { email: string; password: string; firstName: string; lastName: string }) => Promise<void>;
  logout: () => void;
  
  // Cart
  cart: { items: CartItem[]; coupon: { code: string; discount: number } | null };
  addToCart: (item: CartItem) => Promise<void>;
  removeFromCart: (itemId: string) => Promise<void>;
  updateQuantity: (itemId: string, quantity: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  clearCart: () => Promise<void>;
  cartTotal: () => { subtotal: number; discount: number; tax: number; total: number };
  
  // Plans
  plans: any[];
  fetchPlans: () => Promise<void>;
  
  // Checkout
  isCheckingOut: boolean;
  checkout: (paymentData: any) => Promise<any>;
  lastOrder: any | null;
  
  // UI
  toast: { message: string; type: 'success' | 'error' } | null;
  showToast: (message: string, type: 'success' | 'error') => void;
  clearToast: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Auth state
      user: null,
      token: null,
      isAuthenticated: false,
      
      login: async (email, password) => {
        try {
          const { user, token } = await authAPI.login({ email, password });
          set({ user, token, isAuthenticated: true });
          get().showToast('Welcome back!', 'success');
        } catch (error: any) {
          get().showToast(error.message || 'Login failed', 'error');
          throw error;
        }
      },
      
      register: async (data) => {
        try {
          const { user, token } = await authAPI.register(data);
          set({ user, token, isAuthenticated: true });
          get().showToast('Account created successfully!', 'success');
        } catch (error: any) {
          get().showToast(error.message || 'Registration failed', 'error');
          throw error;
        }
      },
      
      logout: () => {
        set({ user: null, token: null, isAuthenticated: false, cart: { items: [], coupon: null } });
        get().showToast('Logged out successfully', 'success');
      },
      
      // Cart state
      cart: { items: [], coupon: null },
      
      addToCart: async (item) => {
        const { user, cart } = get();
        const userId = user?.id || 'guest';
        
        // Check if plan already in cart (only one plan allowed)
        if (item.type === 'plan') {
          cart.items = cart.items.filter(i => i.type !== 'plan');
        }
        
        const updatedCart = await cartAPI.addItem(userId, item);
        set({ cart: updatedCart });
        get().showToast(`${item.name} added to cart`, 'success');
      },
      
      removeFromCart: async (itemId) => {
        const { user } = get();
        const userId = user?.id || 'guest';
        const updatedCart = await cartAPI.removeItem(userId, itemId);
        set({ cart: updatedCart });
        get().showToast('Item removed from cart', 'success');
      },
      
      updateQuantity: async (itemId, quantity) => {
        const { user } = get();
        const userId = user?.id || 'guest';
        const updatedCart = await cartAPI.updateQuantity(userId, itemId, quantity);
        set({ cart: updatedCart });
      },
      
      applyCoupon: async (code) => {
        try {
          const { user } = get();
          const userId = user?.id || 'guest';
          await cartAPI.applyCoupon(userId, code);
          const updatedCart = await cartAPI.getCart(userId);
          set({ cart: updatedCart });
          get().showToast('Coupon applied successfully!', 'success');
        } catch (error: any) {
          get().showToast(error.message || 'Invalid coupon code', 'error');
          throw error;
        }
      },
      
      clearCart: async () => {
        const { user } = get();
        const userId = user?.id || 'guest';
        await cartAPI.clearCart(userId);
        set({ cart: { items: [], coupon: null } });
      },
      
      cartTotal: () => {
        const { cart } = get();
        const subtotal = cart.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        const discount = cart.coupon ? subtotal * cart.coupon.discount : 0;
        const tax = (subtotal - discount) * 0.08;
        const total = subtotal - discount + tax;
        return { subtotal, discount, tax, total };
      },
      
      // Plans
      plans: [],
      
      fetchPlans: async () => {
        const plans = await plansAPI.getAll();
        set({ plans });
      },
      
      // Checkout
      isCheckingOut: false,
      lastOrder: null,
      
      checkout: async (paymentData) => {
        set({ isCheckingOut: true });
        try {
          const { user } = get();
          const userId = user?.id || 'guest';
          const result = await checkoutAPI.process(userId, paymentData);
          set({ lastOrder: result.order, cart: { items: [], coupon: null } });
          get().showToast('Order completed successfully!', 'success');
          return result;
        } catch (error: any) {
          get().showToast(error.message || 'Checkout failed', 'error');
          throw error;
        } finally {
          set({ isCheckingOut: false });
        }
      },
      
      // UI
      toast: null,
      showToast: (message, type) => set({ toast: { message, type } }),
      clearToast: () => set({ toast: null }),
    }),
    {
      name: 'saas-platform-storage',
      partialize: (state) => ({ user: state.user, token: state.token, isAuthenticated: state.isAuthenticated, cart: state.cart }),
    }
  )
);
