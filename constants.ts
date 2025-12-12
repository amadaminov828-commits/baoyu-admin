
import { User, Transaction, Product } from './types';

export const SUPER_ADMIN: User = {
  id: 'super-admin-1',
  name: 'Bosh Administrator',
  phone: '+998916996179',
  email: 'super@baoyu.uz',
  role: 'super_admin',
  status: 'active',
  password: '2013nnnn'
};

export const DEMO_USER: User = {
  id: 'demo-shop-user',
  name: 'Demo Sotuvchi',
  phone: '+998901234567',
  email: 'demo@test.uz',
  role: 'admin',
  status: 'active',
  password: 'demo',
  shopName: 'Demo Do\'kon'
};

// Basic products list for new shops
export const MOCK_PRODUCTS: Product[] = [
  { id: 'p1', name: 'Janome 3000', category: 'Tikuv Mashina', price: 200, currency: 'USD' },
  { id: 'p2', name: 'Jack F4', category: 'Sanoat Mashina', price: 320, currency: 'USD' },
  { id: 'p3', name: 'Juki 8700', category: 'Sanoat Mashina', price: 400, currency: 'USD' },
  { id: 'p4', name: 'Baoyu GT-900', category: 'Sanoat Mashina', price: 350, currency: 'USD' },
  { id: 'p5', name: 'Overlok 4-ip', category: 'Overlok', price: 280, currency: 'USD' },
  { id: 'p6', name: 'Bug\'li Dazmol (Katta)', category: 'Dazmol', price: 1500000, currency: 'UZS' },
  { id: 'p7', name: 'Stol Dazmol', category: 'Dazmol', price: 800000, currency: 'UZS' },
  { id: 'p8', name: 'Ip (Qora/Oq)', category: 'Xomashyo', price: 15000, currency: 'UZS' },
  { id: 'p9', name: 'Qaychi Professional', category: 'Aksessuar', price: 60000, currency: 'UZS' },
]; 

export const INITIAL_USERS: User[] = [
  SUPER_ADMIN
];

export const INITIAL_TRANSACTIONS: Transaction[] = [];