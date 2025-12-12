
import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { User, Transaction, Product, AppNotification } from './types';
import { INITIAL_USERS, INITIAL_TRANSACTIONS, MOCK_PRODUCTS, SUPER_ADMIN } from './constants';

interface State {
  currentUser: User | null;
  users: User[];
  transactions: Transaction[];
  products: Product[];
  notifications: AppNotification[];
}

type Action =
  | { type: 'LOGIN'; payload: User }
  | { type: 'LOGOUT' }
  | { type: 'REGISTER_SHOP'; payload: User }
  | { type: 'APPROVE_SHOP'; payload: { userId: string; password: string } }
  | { type: 'BLOCK_SHOP'; payload: string }
  | { type: 'ADD_TRANSACTION'; payload: Transaction }
  | { type: 'UPDATE_TRANSACTION'; payload: Transaction }
  | { type: 'DELETE_TRANSACTION'; payload: string }
  | { type: 'ADD_PRODUCT'; payload: Product }
  | { type: 'UPDATE_PRODUCT'; payload: Product }
  | { type: 'DELETE_PRODUCT'; payload: string }
  | { type: 'CLEAR_PRODUCTS' }
  | { type: 'ADD_USER'; payload: User } // For adding clients inside a shop
  | { type: 'ADD_NOTIFICATION'; payload: AppNotification }
  | { type: 'MARK_NOTIFICATION_READ'; payload: string };

// Helper to load from LocalStorage
const loadState = (): State => {
  try {
    const savedUsers = localStorage.getItem('tm_users');
    const savedTrans = localStorage.getItem('tm_transactions');
    const savedProds = localStorage.getItem('tm_products');
    const savedNotifs = localStorage.getItem('tm_notifications');
    const savedCurrentUser = localStorage.getItem('tm_current_user');

    const parsedProducts = savedProds ? JSON.parse(savedProds) : MOCK_PRODUCTS;
    
    // LOGIN FIX: Load users but ALWAYS enforce the latest Super Admin credentials from constants
    let loadedUsers: User[] = savedUsers ? JSON.parse(savedUsers) : INITIAL_USERS;
    
    // 1. Remove any existing Super Admin entry (to avoid stale passwords)
    loadedUsers = loadedUsers.filter(u => u.phone !== SUPER_ADMIN.phone);
    
    // 2. Add the fresh Super Admin from constants
    loadedUsers.push(SUPER_ADMIN);

    // 3. OPTIMIZATION: Clean up receiptUrls for ALREADY active users to free up space immediately
    loadedUsers = loadedUsers.map(u => {
        if (u.status === 'active' && u.receiptUrl) {
            // Receipt is no longer needed after activation, remove it to save localStorage space
            return { ...u, receiptUrl: undefined };
        }
        return u;
    });

    return {
      currentUser: savedCurrentUser ? JSON.parse(savedCurrentUser) : null,
      users: loadedUsers,
      transactions: savedTrans ? JSON.parse(savedTrans) : INITIAL_TRANSACTIONS,
      products: parsedProducts.length > 0 ? parsedProducts : MOCK_PRODUCTS,
      notifications: savedNotifs ? JSON.parse(savedNotifs) : []
    };
  } catch (e) {
    console.error("Failed to load state", e);
    return {
      currentUser: null,
      users: [SUPER_ADMIN],
      transactions: INITIAL_TRANSACTIONS,
      products: MOCK_PRODUCTS,
      notifications: []
    };
  }
};

const initialState: State = loadState();

const StoreContext = createContext<{ state: State; dispatch: React.Dispatch<Action> } | undefined>(undefined);

const reducer = (state: State, action: Action): State => {
  let newState = state;

  switch (action.type) {
    case 'LOGIN':
      newState = { ...state, currentUser: action.payload };
      localStorage.setItem('tm_current_user', JSON.stringify(action.payload));
      break;
    case 'LOGOUT':
      newState = { ...state, currentUser: null };
      localStorage.removeItem('tm_current_user');
      break;
    case 'REGISTER_SHOP':
      newState = { ...state, users: [...state.users, action.payload] };
      break;
    case 'ADD_USER':
      newState = { ...state, users: [...state.users, action.payload] };
      break;
    case 'APPROVE_SHOP':
      newState = {
        ...state,
        users: state.users.map(u => 
          u.id === action.payload.userId 
            ? { 
                ...u, 
                status: 'active', 
                password: action.payload.password, 
                role: 'admin',
                receiptUrl: undefined // CRITICAL: Remove image data to prevent storage overflow
              } 
            : u
        )
      };
      break;
    case 'BLOCK_SHOP':
       newState = {
        ...state,
        users: state.users.map(u => u.id === action.payload ? { ...u, status: 'blocked' } : u)
       };
       break;
    case 'ADD_TRANSACTION':
      newState = { ...state, transactions: [...state.transactions, action.payload] };
      break;
    case 'UPDATE_TRANSACTION':
      newState = {
        ...state,
        transactions: state.transactions.map(t => t.id === action.payload.id ? action.payload : t)
      };
      break;
    case 'DELETE_TRANSACTION':
      newState = {
        ...state,
        transactions: state.transactions.filter(t => t.id !== action.payload)
      };
      break;
    case 'ADD_PRODUCT':
      newState = { ...state, products: [...state.products, action.payload] };
      break;
    case 'UPDATE_PRODUCT':
      newState = { 
        ...state, 
        products: state.products.map(p => p.id === action.payload.id ? action.payload : p) 
      };
      break;
    case 'DELETE_PRODUCT':
      newState = { 
        ...state, 
        products: state.products.filter(p => p.id !== action.payload) 
      };
      break;
    case 'CLEAR_PRODUCTS':
      newState = { ...state, products: [] };
      break;
    case 'ADD_NOTIFICATION':
      newState = { ...state, notifications: [...state.notifications, action.payload] };
      break;
    case 'MARK_NOTIFICATION_READ':
      newState = {
        ...state,
        notifications: state.notifications.map(n => n.id === action.payload ? { ...n, read: true } : n)
      };
      break;
    default:
      return state;
  }

  // Persist Data Side Effect
  if (action.type !== 'LOGIN' && action.type !== 'LOGOUT') {
    try {
        localStorage.setItem('tm_users', JSON.stringify(newState.users));
        localStorage.setItem('tm_transactions', JSON.stringify(newState.transactions));
        localStorage.setItem('tm_products', JSON.stringify(newState.products));
        localStorage.setItem('tm_notifications', JSON.stringify(newState.notifications));
    } catch (e) {
        console.error("Local Storage Full!", e);
        // Fallback: Aggressively strip receipt URLs from all users if storage is full
        const leanUsers = newState.users.map(u => ({...u, receiptUrl: undefined}));
        try {
             localStorage.setItem('tm_users', JSON.stringify(leanUsers));
             localStorage.setItem('tm_transactions', JSON.stringify(newState.transactions));
             localStorage.setItem('tm_products', JSON.stringify(newState.products));
             console.warn("Storage quota exceeded. Saved users without receipts.");
        } catch (innerE) {
             console.error("Critical Storage Error", innerE);
             alert("Diqqat: Xotira to'ldi! Ba'zi ma'lumotlar saqlanmasligi mumkin.");
        }
    }
  }

  return newState;
};

export const StoreProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, initialState);

  return (
    <StoreContext.Provider value={{ state, dispatch }}>
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
