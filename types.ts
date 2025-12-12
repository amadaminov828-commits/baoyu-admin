
export type Role = 'super_admin' | 'admin' | 'client' | 'guest';

export interface User {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: Role;
  status: 'pending' | 'active' | 'blocked';
  receiptUrl?: string; // Simulated URL for uploaded receipt
  password?: string; // In a real app, this would be hashed
  shopName?: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  currency: 'UZS' | 'USD'; // Added currency field
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  total: number;
  currency: 'UZS' | 'USD';
}

export interface PaymentRecord {
  date: string;
  amount: number;
  note?: string;
}

export interface Transaction {
  id: string;
  userId: string;
  productName: string; // Keep for summary display in tables
  items?: CartItem[]; // New field for multiple items
  date: string;
  currency: 'UZS' | 'USD';
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentHistory?: PaymentRecord[]; // Track history of payments
}

export interface AppNotification {
  id: string;
  userId: string; // The admin user ID receiving the notification usually, or related client ID
  title: string;
  message: string;
  scheduledAt: string; // ISO Date string
  read: boolean;
}
