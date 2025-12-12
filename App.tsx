
import React, { useState, useEffect, useRef } from 'react';
import { useStore } from './store';
import { User, Transaction, Product, AppNotification, CartItem } from './types';
import { generateDebtReminder, analyzeFinancialStatus } from './services/geminiService';
import { DEMO_USER, MOCK_PRODUCTS } from './constants';

// --- Helper Functions ---

const getTodayString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Utility to fix floating point math issues (e.g. 0.1 + 0.2 !== 0.3)
const roundAmount = (amount: number) => {
    return Math.round(amount * 100) / 100;
};

const LOGO_URL = "https://ts4.mm.bing.net/th?id=OIP.eTtpb1ST1m5ggxQAM5Q20QHaHa&pid=15.1";
const DEFAULT_EXCHANGE_RATE = 12800; // Default exchange rate

// --- Components ---

const DarkModeToggle = () => {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Check local storage or system preference on mount
    const savedMode = localStorage.getItem('theme');
    if (savedMode === 'dark' || (!savedMode && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setIsDark(true);
      document.documentElement.classList.add('dark');
    } else {
      setIsDark(false);
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setIsDark(true);
    }
  };

  return (
    <button 
      onClick={toggleTheme} 
      className="p-2 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-yellow-300 hover:bg-gray-300 dark:hover:bg-gray-600 transition"
      title={isDark ? "Kunduzgi rejim" : "Tungi rejim"}
    >
      {isDark ? '☀️' : '🌙'}
    </button>
  );
};

// Full Screen Alarm Modal with AI & Snooze
const AlarmModal = ({ 
    notification, 
    onDismiss, 
    onSnooze, 
    users, 
    transactions 
}: { 
    notification: AppNotification; 
    onDismiss: () => void; 
    onSnooze: () => void;
    users: User[];
    transactions: Transaction[];
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [aiMessage, setAiMessage] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    // Start Audio loop
    const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3'); 
    audio.loop = true;
    audio.volume = 1.0;
    
    const playPromise = audio.play();
    if (playPromise !== undefined) {
        playPromise.catch(e => {
            console.log("Audio play prevented until interaction", e);
        });
    }
    audioRef.current = audio;

    // Start Vibration
    let vibrationInterval: any;
    if (navigator.vibrate) {
       const vibratePattern = () => navigator.vibrate([1000, 500, 1000, 500, 1000]);
       vibratePattern();
       vibrationInterval = setInterval(vibratePattern, 3000);
    }

    // --- AUTO AI GENERATION ---
    // If notification is linked to a user, generate the debt message immediately
    if (notification.userId) {
        const user = users.find(u => u.id === notification.userId);
        if (user) {
            setLoadingAi(true);
            const userTrans = transactions.filter(t => t.userId === user.id);
            generateDebtReminder(user, userTrans).then(text => {
                setAiMessage(text);
                setLoadingAi(false);
            });
        }
    }

    return () => {
      if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
      }
      if (vibrationInterval) clearInterval(vibrationInterval);
      if (navigator.vibrate) navigator.vibrate(0);
    };
  }, [notification, users, transactions]);

  return (
    <div className="fixed inset-0 z-[100] bg-gray-900 bg-opacity-95 flex flex-col items-center justify-center p-6 animate-fade-in">
       <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-8 text-center border-4 border-red-500 relative overflow-hidden flex flex-col max-h-[90vh] overflow-y-auto">
          {/* Pulsing Background Effect */}
          <div className="absolute inset-0 bg-red-500 opacity-20 animate-pulse pointer-events-none"></div>
          
          <div className="text-6xl mb-4 animate-bounce">🔔</div>
          <h2 className="text-3xl font-black text-red-600 dark:text-red-500 mb-2 uppercase tracking-wider">DIQQAT!</h2>
          <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-4 leading-tight">{notification.title}</h3>
          
          <div className="bg-gray-100 dark:bg-gray-700 p-4 rounded-xl mb-4 shadow-inner">
             <p className="text-lg font-medium text-gray-800 dark:text-gray-100">{notification.message}</p>
             <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 font-mono font-bold">
               {new Date(notification.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
             </p>
          </div>

          {/* AI Message Section */}
          {aiMessage || loadingAi ? (
              <div className="mb-6 w-full text-left bg-purple-50 dark:bg-purple-900/20 p-3 rounded border border-purple-200 dark:border-purple-800">
                  <p className="text-xs text-purple-600 dark:text-purple-300 font-bold mb-1 flex items-center gap-1">
                      ✨ AI Xabar {loadingAi && "(Yaratilmoqda...)"}
                  </p>
                  <textarea 
                    readOnly
                    className="w-full text-sm bg-transparent resize-none h-20 outline-none text-gray-800 dark:text-gray-200"
                    value={aiMessage}
                  />
                  {aiMessage && (
                      <a 
                        href={`https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(aiMessage)}`} 
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 w-full block text-center bg-blue-500 hover:bg-blue-600 text-white py-2 rounded font-bold text-sm"
                        onClick={onDismiss} // Close alarm when sending
                      >
                          Telegram orqali yuborish
                      </a>
                  )}
              </div>
          ) : null}

          <div className="flex flex-col gap-3 w-full">
            <button 
                onClick={onSnooze}
                className="w-full bg-yellow-500 text-white py-3 rounded-xl text-lg font-bold hover:bg-yellow-600 shadow-md"
            >
                💤 5 daqiqaga kechiktirish
            </button>
            <button 
                onClick={onDismiss}
                className="w-full bg-red-600 text-white py-3 rounded-xl text-xl font-bold hover:bg-red-700 shadow-xl border-b-4 border-red-800"
            >
                O'chirish
            </button>
          </div>
       </div>
    </div>
  );
};

const NotificationBell = () => {
  const { state, dispatch } = useStore();
  const [isOpen, setIsOpen] = useState(false);
  
  const now = new Date();
  
  const dueNotifications = state.notifications
    .filter(n => !n.read && new Date(n.scheduledAt) <= now)
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

  const hasUnread = dueNotifications.length > 0;

  return (
    <div className="relative z-50">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="relative p-2 text-gray-600 dark:text-gray-300 hover:text-blue-600 dark:hover:text-blue-400 transition"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {hasUnread && (
          <span className="absolute top-1 right-1 h-3 w-3 bg-red-500 rounded-full border-2 border-white dark:border-gray-800 animate-pulse"></span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl overflow-hidden">
          <div className="bg-gray-50 dark:bg-gray-700 px-4 py-2 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center">
            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-200">Bildirishnomalar</h3>
            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">✕</button>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {dueNotifications.length === 0 ? (
              <p className="p-4 text-sm text-gray-500 dark:text-gray-400 text-center">Yangi xabarlar yo'q.</p>
            ) : (
              <ul>
                {dueNotifications.map(n => (
                  <li key={n.id} className="p-3 border-b border-gray-100 dark:border-gray-700 hover:bg-blue-50 dark:hover:bg-gray-700 transition bg-red-50 dark:bg-red-900/20">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="text-sm font-bold text-blue-800 dark:text-blue-300">{n.title}</h4>
                        <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{n.message}</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{new Date(n.scheduledAt).toLocaleString()}</p>
                      </div>
                      <button 
                        onClick={() => dispatch({ type: 'MARK_NOTIFICATION_READ', payload: n.id })}
                        className="text-xs text-green-600 dark:text-green-400 hover:text-green-800 font-medium bg-green-50 dark:bg-green-900/30 px-2 py-1 rounded"
                      >
                        OK
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// --- AUTH COMPONENTS ---

const RegisterForm = ({ onCancel }: { onCancel: () => void }) => {
  const { dispatch } = useStore();
  const [form, setForm] = useState({ name: '', phone: '+998', shopName: '' });
  const [receiptFile, setReceiptFile] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (!val.startsWith('+998')) {
        val = '+998';
    }
    setForm({...form, phone: val});
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 1024 * 1024) { // 1MB limit
          alert("Fayl hajmi juda katta! Iltimos, 1MB dan kichik rasm yuklang.");
          e.target.value = '';
          return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptFile(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.shopName) {
        alert("Do'kon nomini kiritish majburiy.");
        return;
    }
    if (!receiptFile) {
        alert("Iltimos, to'lov chekini yuklang.");
        return;
    }
    const newUser: User = {
      id: Date.now().toString(),
      name: form.name,
      phone: form.phone,
      shopName: form.shopName,
      email: '',
      role: 'admin',
      status: 'pending',
      password: '',
      receiptUrl: receiptFile
    };
    dispatch({ type: 'REGISTER_SHOP', payload: newUser });
    setSubmitted(true);
  };

  const handleDemoLogin = () => {
    dispatch({ type: 'LOGIN', payload: DEMO_USER });
  };

  if (submitted) {
     return (
        <div className="w-full max-w-md bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md text-center">
           <div className="text-5xl mb-4">✅</div>
           <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">So'rov yuborildi!</h2>
           <p className="text-gray-600 dark:text-gray-300 mb-6">
             Administrator chekni tekshirib, sizga <b>Parol</b> taqdim etadi.
           </p>
           <button onClick={onCancel} className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700">OK</button>
        </div>
     );
  }

  return (
    <div className="w-full max-w-md bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md animate-fade-in flex flex-col items-center">
       <div className="flex flex-col items-center mb-6">
          <img src={LOGO_URL} alt="Bruce Logo" className="h-20 w-20 rounded-full shadow-lg mb-2 object-cover" />
          <h2 className="text-3xl font-black tracking-widest text-gray-900 dark:text-white uppercase">BRUCE</h2>
          <p className="text-xs text-gray-500 tracking-wider">PREMIUM SEWING SYSTEMS</p>
      </div>
      <h2 className="text-xl font-bold text-center text-gray-700 dark:text-gray-200 mb-6">Sotuvchi sifatida ro'yxatdan o'tish</h2>
      
      <form onSubmit={handleSubmit} className="space-y-4 w-full">
        <div>
          <label className="block text-gray-700 dark:text-gray-300 mb-1">Ism Familya</label>
          <input 
            type="text" required 
            className="w-full p-2 border dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            value={form.name} onChange={e => setForm({...form, name: e.target.value})}
          />
        </div>
        <div>
          <label className="block text-gray-700 dark:text-gray-300 mb-1 font-bold">Do'kon Nomi (Majburiy)</label>
          <input 
            type="text" 
            required
            className="w-full p-2 border dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white ring-1 ring-blue-200 focus:ring-blue-500"
            value={form.shopName} onChange={e => setForm({...form, shopName: e.target.value})}
          />
        </div>
        <div>
          <label className="block text-gray-700 dark:text-gray-300 mb-1">Telefon raqam</label>
          <input 
            type="tel" required
            className="w-full p-2 border dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
            value={form.phone} onChange={handlePhoneChange}
          />
        </div>

        <div>
            <label className="block text-gray-700 dark:text-gray-300 mb-1">To'lov Cheki (Skrinshot)</label>
            <input 
                type="file" 
                accept="image/*"
                required
                onChange={handleFileChange}
                className="w-full p-2 border dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-200"
            />
        </div>

        <div className="flex gap-4 mt-6">
          <button type="button" onClick={onCancel} className="flex-1 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white py-2 rounded">Bekor qilish</button>
          <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded hover:bg-blue-700">Yuborish</button>
        </div>
        
        <div className="pt-4 border-t dark:border-gray-700 mt-4">
             <button type="button" onClick={handleDemoLogin} className="w-full bg-green-600 text-white py-2 rounded hover:bg-green-700 text-sm font-bold">
               Sotuvchi (Demo) rejimida sinab ko'rish
             </button>
        </div>
      </form>
    </div>
  );
};

const LoginForm = ({ onRegisterClick }: { onRegisterClick: () => void }) => {
  const { state, dispatch } = useStore();
  const [phone, setPhone] = useState('+998');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;
    if (!val.startsWith('+998')) {
        val = '+998';
    }
    setPhone(val);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    
    let loginPhone = phone.trim();
    if (!loginPhone.startsWith('+') && loginPhone.length === 9) {
        loginPhone = '+998' + loginPhone;
    }

    const user = state.users.find(u => u.phone === loginPhone && u.password === password);
    if (user) {
      if (user.status === 'active') {
        dispatch({ type: 'LOGIN', payload: user });
      } else if (user.status === 'pending') {
        setError("Sizning arizangiz hali tasdiqlanmagan. Admin bilan bog'laning.");
      } else {
        setError("Hisobingiz bloklangan.");
      }
    } else {
      setError("Telefon raqam yoki parol noto'g'ri.");
    }
  };

  const handleDemoLogin = () => {
      dispatch({ type: 'LOGIN', payload: DEMO_USER });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 dark:bg-gray-900 px-4 transition-colors duration-200">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 p-8 rounded-lg shadow-md flex flex-col items-center">
        <div className="absolute top-4 right-4">
            <DarkModeToggle />
        </div>
        
        <div className="flex flex-col items-center mb-8">
            <img src={LOGO_URL} alt="Bruce Logo" className="h-24 w-24 rounded-full shadow-lg mb-3 object-cover" />
            <h2 className="text-4xl font-black tracking-widest text-gray-900 dark:text-white uppercase">BRUCE</h2>
            <p className="text-xs text-gray-500 tracking-wider">PREMIUM SEWING SYSTEMS</p>
        </div>
        
        {error && <div className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-200 p-3 rounded mb-4 w-full text-center">{error}</div>}
        <form onSubmit={handleLogin} className="w-full">
          <div className="mb-4">
            <label className="block text-gray-700 dark:text-gray-300 mb-2">Telefon raqam</label>
            <input
              type="tel"
              className="w-full p-2 border dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              value={phone}
              onChange={handlePhoneChange}
              placeholder="+998..."
              required
            />
          </div>
          <div className="mb-6">
            <label className="block text-gray-700 dark:text-gray-300 mb-2">Parol</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                className="w-full p-2 border dark:border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white pr-10"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="******"
                required
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 focus:outline-none"
                tabIndex={-1}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700 transition font-medium">
            Kirish
          </button>
          
          <div className="relative flex py-5 items-center">
             <div className="flex-grow border-t border-gray-300 dark:border-gray-600"></div>
             <span className="flex-shrink-0 mx-4 text-gray-400 text-xs">Test qilish uchun</span>
             <div className="flex-grow border-t border-gray-300 dark:border-gray-600"></div>
          </div>
          
          <button type="button" onClick={handleDemoLogin} className="w-full bg-green-600 text-white p-2 rounded hover:bg-green-700 transition font-medium">
             Sotuvchi (Demo) kirish
          </button>
        </form>
        
        <div className="mt-4 pt-4 border-t dark:border-gray-700 text-center w-full">
            <p className="text-gray-500 dark:text-gray-400 text-sm mb-2">Yangi sotuvchimisiz?</p>
            <button onClick={onRegisterClick} className="text-blue-600 dark:text-blue-400 hover:underline font-medium">
                Ro'yxatdan o'tish
            </button>
            <div className="mt-3 text-xs text-gray-400 dark:text-gray-600 font-mono">
                Admin: 916996179
            </div>
        </div>
      </div>
    </div>
  );
};

// --- SUPER ADMIN DASHBOARD ---
const SuperAdminDashboard = () => {
    const { state, dispatch } = useStore();
    const [passwordInput, setPasswordInput] = useState<{[key:string]: string}>({});
    
    // Filter Pending requests
    const pendingUsers = state.users.filter(u => u.status === 'pending');
    
    // Filter Active Shops (Admins), excluding demo if needed, but keeping for now as example
    const activeUsers = state.users.filter(u => u.status === 'active' && u.role === 'admin' && u.id !== 'demo-shop-user');

    const handleApprove = (user: User) => {
        const pass = passwordInput[user.id];
        if (!pass) return alert("Parol kiriting.");
        dispatch({ type: 'APPROVE_SHOP', payload: { userId: user.id, password: pass } });
        
        const message = `Do'koningiz (${user.shopName}) faollashtirildi.\nLogin: ${user.phone}\nParol: ${pass}`;
        const url = `https://t.me/share/url?url=${encodeURIComponent(' ')}&text=${encodeURIComponent(message)}`;
        if (confirm("Tasdiqlandi. Telegram orqali yuborasizmi?")) window.open(url, '_blank');
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors duration-200">
             <header className="bg-gray-800 shadow sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                         <img src={LOGO_URL} alt="Logo" className="h-10 w-10 rounded-full bg-white object-cover" />
                         <h1 className="text-xl font-bold text-white tracking-wider">BRUCE ADMIN</h1>
                    </div>
                    <div className="flex items-center gap-4">
                        <DarkModeToggle />
                        <button onClick={() => dispatch({ type: 'LOGOUT' })} className="text-red-400 font-medium">Chiqish</button>
                    </div>
                </div>
            </header>
            <main className="max-w-7xl mx-auto w-full px-4 py-8">
                {/* PENDING REQUESTS SECTION */}
                <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-6">Yangi So'rovlar</h2>
                {pendingUsers.length === 0 ? (
                    <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow text-center text-gray-500">Yangi so'rovlar yo'q.</div>
                ) : (
                    <div className="grid gap-6 mb-12">
                        {pendingUsers.map(user => (
                            <div key={user.id} className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow border-l-4 border-yellow-500 flex flex-col md:flex-row justify-between gap-6 items-center">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">{user.name}</h3>
                                    <p className="text-blue-600 font-bold">{user.shopName}</p>
                                    <p className="text-gray-500 font-mono">{user.phone}</p>
                                    {user.receiptUrl && <button onClick={() => window.open()?.document.write(`<img src="${user.receiptUrl}" />`)} className="mt-2 text-sm bg-gray-200 px-2 py-1 rounded">Chekni ko'rish</button>}
                                </div>
                                <div className="flex flex-col gap-3 min-w-[250px]">
                                    <input type="text" placeholder="Parol..." className="border p-2 rounded dark:bg-gray-700 dark:text-white" value={passwordInput[user.id] || ''} onChange={e => setPasswordInput({...passwordInput, [user.id]: e.target.value})} />
                                    <button onClick={() => handleApprove(user)} className="bg-green-600 text-white py-2 rounded">Aktivlashtirish</button>
                                    <button onClick={() => dispatch({type: 'BLOCK_SHOP', payload: user.id})} className="bg-red-100 text-red-700 py-2 rounded">Rad etish</button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* ACTIVE CLIENTS SECTION */}
                <div className="mt-12 border-t dark:border-gray-700 pt-8">
                     <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-6 flex items-center gap-2">
                        <span>👥</span> Faol Do'konlar (Mijozlar)
                     </h2>
                     {activeUsers.length === 0 ? (
                        <p className="text-gray-500 text-center p-8 bg-white dark:bg-gray-800 rounded shadow">Hozircha faol mijozlar yo'q.</p>
                     ) : (
                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {activeUsers.map(user => (
                                <div key={user.id} className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow hover:shadow-lg transition border border-gray-200 dark:border-gray-700">
                                    <div className="flex justify-between items-start mb-2">
                                        <h3 className="text-lg font-bold text-gray-900 dark:text-white">{user.name}</h3>
                                        <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded font-bold">ACTIVE</span>
                                    </div>
                                    <p className="text-sm text-gray-500 mb-1">Do'kon:</p>
                                    <p className="text-blue-600 font-bold mb-3 text-lg">{user.shopName}</p>
                                    
                                    <div className="bg-gray-50 dark:bg-gray-700 p-3 rounded text-sm space-y-2">
                                        <div className="flex justify-between items-center">
                                            <span className="text-gray-500 dark:text-gray-400">Login:</span>
                                            <span className="font-mono font-bold dark:text-white">{user.phone}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-gray-500 dark:text-gray-400">Parol:</span>
                                            <span className="font-mono font-bold text-red-500 bg-white dark:bg-gray-800 px-2 py-0.5 rounded border dark:border-gray-600">{user.password}</span>
                                        </div>
                                    </div>
                                    
                                    <button 
                                        onClick={() => { if(confirm("Haqiqatan ham bu do'konni bloklamoqchimisiz?")) dispatch({type: 'BLOCK_SHOP', payload: user.id}) }}
                                        className="mt-4 w-full border border-red-200 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 py-2 rounded text-sm transition"
                                    >
                                        Bloklash 🚫
                                    </button>
                                </div>
                            ))}
                        </div>
                     )}
                </div>
            </main>
        </div>
    );
};

// --- SHOP DASHBOARD & LOGIC ---

interface TransactionTableProps {
  transactions: Transaction[];
  onDelete?: (id: string) => void;
  onPay?: (transaction: Transaction) => void;
}

const TransactionsTable = ({ transactions, onDelete, onPay }: TransactionTableProps) => {
  const sortedTransactions = [...transactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  // State for toggling payment history rows
  const [expandedHistory, setExpandedHistory] = useState<string | null>(null);

  if (transactions.length === 0) {
    return <div className="p-8 text-center border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-500">Tranzaksiyalar mavjud emas.</div>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700 text-sm border border-gray-300 dark:border-gray-700">
        <thead className="bg-gray-50 dark:bg-gray-800">
          <tr>
            <th className="py-3 px-3 text-left font-semibold text-gray-900 dark:text-gray-200">Sana/Mahsulot</th>
            <th className="px-3 py-3 text-center font-semibold text-gray-900 dark:text-gray-200 bg-blue-50 dark:bg-blue-900/20">Jami</th>
            <th className="px-3 py-3 text-center font-semibold text-gray-900 dark:text-gray-200 bg-blue-50 dark:bg-blue-900/20">To'landi</th>
            <th className="px-3 py-3 text-center font-semibold text-gray-900 dark:text-gray-200 bg-blue-50 dark:bg-blue-900/20">Qoldiq</th>
            <th className="px-2 py-3 w-20 no-print">Amallar</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
          {sortedTransactions.map((t) => {
            const isDebt = roundAmount(t.remainingAmount) > 0;
            const hasHistory = t.paymentHistory && t.paymentHistory.length > 0;
            const isHistoryOpen = expandedHistory === t.id;

            return (
              <React.Fragment key={t.id}>
                  <tr className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="py-3 px-3">
                        <div className="font-bold text-gray-900 dark:text-white">{t.productName}</div>
                        <div className="text-xs text-gray-500">{t.date}</div>
                        {hasHistory && (
                            <button 
                                onClick={() => setExpandedHistory(isHistoryOpen ? null : t.id)}
                                className="text-xs text-blue-500 hover:underline mt-1 flex items-center gap-1"
                            >
                                {isHistoryOpen ? "▼ Tarixni yopish" : "▶ To'lov tarixi"}
                            </button>
                        )}
                    </td>
                    <td className="px-3 py-3 text-center text-gray-600 dark:text-gray-300 bg-blue-50/20">
                      {t.totalAmount.toLocaleString()} {t.currency}
                    </td>
                    <td className="px-3 py-3 text-center text-gray-600 dark:text-gray-300 bg-blue-50/20">
                      {t.paidAmount.toLocaleString()} {t.currency}
                    </td>
                    <td className={`px-3 py-3 text-center font-bold bg-blue-50/20 ${isDebt ? 'text-red-600' : 'text-gray-500'}`}>
                      {t.remainingAmount.toLocaleString()} {t.currency}
                    </td>
                    <td className="px-2 py-3 text-center no-print flex justify-center gap-2 items-center">
                      {onPay && isDebt && (
                        <button onClick={() => onPay(t)} className="bg-green-100 text-green-700 px-2 py-1 rounded text-xs font-bold hover:bg-green-200">
                          To'lov
                        </button>
                      )}
                      {onDelete && (
                        <button onClick={(e) => { e.stopPropagation(); if(confirm("O'chirasizmi?")) onDelete(t.id); }} className="text-red-400 font-bold hover:text-red-600">
                          ✕
                        </button>
                      )}
                    </td>
                  </tr>
                  
                  {/* Expanded Payment History Row */}
                  {isHistoryOpen && t.paymentHistory && (
                      <tr className="bg-gray-50 dark:bg-gray-900">
                          <td colSpan={5} className="p-3">
                              <div className="text-xs font-bold mb-2 text-gray-500 uppercase">To'lovlar Tarixi:</div>
                              <table className="w-full text-xs border border-gray-200 dark:border-gray-700">
                                  <thead>
                                      <tr className="bg-gray-100 dark:bg-gray-800">
                                          <th className="p-1 text-left">Sana</th>
                                          <th className="p-1 text-right">Summa</th>
                                          <th className="p-1 text-left pl-4">Izoh</th>
                                      </tr>
                                  </thead>
                                  <tbody>
                                      {t.paymentHistory.map((h, idx) => (
                                          <tr key={idx} className="border-t border-gray-200 dark:border-gray-700">
                                              <td className="p-1 text-gray-600 dark:text-gray-300">{h.date}</td>
                                              <td className="p-1 text-right font-bold text-green-600 dark:text-green-400">
                                                  +{h.amount.toLocaleString()}
                                              </td>
                                              <td className="p-1 pl-4 text-gray-500 italic">{h.note || "To'lov"}</td>
                                          </tr>
                                      ))}
                                  </tbody>
                              </table>
                          </td>
                      </tr>
                  )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

// --- Receipt & Reports ---

interface ReceiptData {
  id: string;
  userName: string;
  userPhone: string;
  items?: CartItem[];
  productName: string; 
  date: string;
  currency: 'UZS' | 'USD';
  total: number;
  paid: number;
  remaining: number;
  history?: { date: string, amount: number }[]; // For full report
}

const ReceiptTemplate = ({ data, type, hideSignature, isFullReport }: { data: ReceiptData; type: string; hideSignature?: boolean; isFullReport?: boolean }) => {
  return (
    <div className="border border-gray-300 p-6 rounded-lg bg-white text-black mb-6 print:border-none print:p-0">
      <div className="text-center mb-6">
        <div className="flex justify-center mb-2">
             <img src={LOGO_URL} alt="Logo" className="h-16 w-16 object-cover rounded-full grayscale" />
        </div>
        <h2 className="text-2xl font-black uppercase tracking-widest">BRUCE</h2>
        <p className="text-sm text-gray-600 font-bold">PREMIUM SEWING SYSTEMS</p>
        <p className="text-xs text-gray-400 mt-2">{isFullReport ? "QARZDORLIK HISOBOTI" : "SAVDO CHEKI"} #{data.id.slice(-6)}</p>
      </div>

      <div className="border-b-2 border-gray-800 pb-3 mb-4">
        <div className="flex justify-between text-sm mb-1">
          <span className="text-gray-600">Mijoz:</span>
          <span className="font-bold text-lg">{data.userName}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Telefon:</span>
          <span className="font-mono">{data.userPhone}</span>
        </div>
        <div className="flex justify-between text-sm mt-1">
          <span className="text-gray-600">Sana:</span>
          <span>{data.date}</span>
        </div>
      </div>

      <div className="mb-6">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-400">
              <th className="text-left py-1">Mahsulot</th>
              <th className="text-center py-1">Soni</th>
              <th className="text-right py-1">Summa</th>
            </tr>
          </thead>
          <tbody>
            {data.items ? (
                data.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-gray-100">
                        <td className="py-2">{item.name}</td>
                        <td className="text-center py-2">{item.quantity}</td>
                        <td className="text-right py-2 font-bold">{item.total.toLocaleString()} {item.currency}</td>
                    </tr>
                ))
            ) : (
                <tr>
                    <td className="py-2">{data.productName}</td>
                    <td className="text-center py-2">1</td>
                    <td className="text-right py-2 font-bold">
                        {data.total.toLocaleString()} {data.currency}
                    </td>
                </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Payment History Section for Full Report */}
      {isFullReport && data.history && data.history.length > 0 && (
          <div className="mb-6 bg-gray-50 p-3 rounded border border-gray-200">
              <h4 className="font-bold text-xs uppercase text-gray-500 mb-2 border-b pb-1">To'lovlar Tarixi</h4>
              <table className="w-full text-xs">
                  <tbody>
                      {data.history.map((h, i) => (
                          <tr key={i}>
                              <td className="py-1 text-gray-600">{h.date}</td>
                              <td className="py-1 text-right font-mono text-green-700">+{h.amount.toLocaleString()} {data.currency}</td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
      )}

      <div className="bg-gray-100 p-4 rounded-md mb-6 border border-gray-200">
         <div className="flex justify-between text-sm mb-2">
           <span>Jami Savdo:</span>
           <span className="font-bold">{data.total.toLocaleString()} {data.currency}</span>
         </div>
         <div className="flex justify-between text-sm mb-2">
           <span>Jami To'landi:</span>
           <span className="font-bold text-green-700">{data.paid.toLocaleString()} {data.currency}</span>
         </div>
         <div className="flex justify-between text-lg border-t-2 border-gray-300 pt-2 mt-2">
           <span className="font-bold">Qoldiq Qarz:</span>
           <span className={`font-black ${data.remaining > 0 ? 'text-red-600' : 'text-gray-800'}`}>
             {data.remaining.toLocaleString()} {data.currency}
           </span>
         </div>
      </div>

      {!hideSignature && (
          <div className="flex justify-between items-end mt-12 pt-4 border-t border-gray-300">
            <div className="text-xs text-center w-1/3">
               <div className="border-b border-gray-400 mb-1 h-10"></div>
               Sotuvchi
            </div>
             <div className="text-xs font-bold text-gray-300 border border-gray-100 px-2 py-1 rounded">
                {type}
             </div>
            <div className="text-xs text-center w-1/3">
               <div className="border-b border-gray-400 mb-1 h-10"></div>
               Mijoz imzosi
            </div>
          </div>
      )}
      
      <div className="text-center mt-6 text-[10px] text-gray-400 uppercase tracking-wide">
        BRUCE Sewing Systems - Xaridingiz uchun rahmat!
      </div>
    </div>
  );
};

const ShopDashboard = () => {
  const { state, dispatch } = useStore();
  const [activeTab, setActiveTab] = useState<'users' | 'debtors' | 'analytics' | 'archive' | 'products'>('users');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [debtorFilter, setDebtorFilter] = useState<'ALL' | 'UZS' | 'USD'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Exchange Rate State
  const [exchangeRate, setExchangeRate] = useState(DEFAULT_EXCHANGE_RATE);
  
  // Demo Limitation State
  const [demoExpired, setDemoExpired] = useState(false);

  // Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Transaction Form State
  const [transForm, setTransForm] = useState({ 
    productId: '', 
    priceInput: '', 
    quantity: 1,
    currency: 'UZS' as 'UZS' | 'USD',
    date: getTodayString()
  });
  
  const [paymentInput, setPaymentInput] = useState('');

  // Payment Modal State
  const [paymentModal, setPaymentModal] = useState<{ isOpen: boolean; transaction: Transaction | null; amount: string }>({
    isOpen: false,
    transaction: null,
    amount: ''
  });

  // Receipt / Report Modal State
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [hideSignaturesInReceipt, setHideSignaturesInReceipt] = useState(false);
  const [isFullReportMode, setIsFullReportMode] = useState(false);

  // Quick Product/User Add State
  const [isAddingProduct, setIsAddingProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductCurrency, setNewProductCurrency] = useState<'UZS'|'USD'>('USD');
  const [newProductCategory, setNewProductCategory] = useState('Boshqa');
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({ name: '', phone: '' });

  // AI & Reminders
  const [aiReminder, setAiReminder] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string>('');
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState<AppNotification | null>(null);

  // --- DEMO TIMER ---
  useEffect(() => {
    if (state.currentUser?.id === DEMO_USER.id) {
        let startTime = localStorage.getItem('demo_start_time');
        if (!startTime) {
            startTime = Date.now().toString();
            localStorage.setItem('demo_start_time', startTime);
        }
        const interval = setInterval(() => {
            const elapsed = Date.now() - parseInt(startTime!);
            const limit = 5 * 60 * 1000; 
            if (elapsed > limit) {
                setDemoExpired(true);
                clearInterval(interval);
            }
        }, 1000);
        return () => clearInterval(interval);
    }
  }, [state.currentUser]);

  // --- ALARM CHECKER ---
  useEffect(() => {
    if ('Notification' in window && Notification.permission !== 'granted') Notification.requestPermission();
    const timer = setInterval(() => {
      const currentTime = new Date();
      const triggered = state.notifications.find(n => !n.read && new Date(n.scheduledAt) <= currentTime);
      if (triggered && !activeAlarm) {
        setActiveAlarm(triggered);
        if ('Notification' in window && Notification.permission === 'granted') {
            try { new Notification("DIQQAT: " + triggered.title, { body: triggered.message, icon: LOGO_URL }); } catch (e) {}
        }
      }
    }, 1000); 
    return () => clearInterval(timer);
  }, [state.notifications, activeAlarm]);

  // --- HANDLERS ---
  const handlePdfClick = () => {
     setHideSignaturesInReceipt(true);
     // Use setTimeout to ensure state updates (hiding signature) before print dialog opens
     setTimeout(() => window.print(), 300);
  };

  const handlePrintClick = () => {
      setHideSignaturesInReceipt(false);
      setTimeout(() => window.print(), 300);
  };

  const getUserDebtInfo = (userId: string) => {
    const userTrans = state.transactions.filter(t => t.userId === userId);
    // Use rounding to avoid floating point errors
    const debtUz = roundAmount(userTrans.filter(t => t.currency === 'UZS').reduce((sum, t) => sum + t.remainingAmount, 0));
    const debtUsd = roundAmount(userTrans.filter(t => t.currency === 'USD').reduce((sum, t) => sum + t.remainingAmount, 0));
    const hasTransactions = userTrans.length > 0;
    return { debtUz, debtUsd, hasTransactions };
  };

  // FILTER LOGIC
  const allClients = state.users.filter(u => u.role === 'client');
  const filteredBySearch = allClients.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.phone.includes(searchTerm)
  );

  const workingListUsers = filteredBySearch.filter(user => {
    const { debtUz, debtUsd, hasTransactions } = getUserDebtInfo(user.id);
    // Active if they have debt OR no transactions yet
    return (debtUz > 0 || debtUsd > 0) || !hasTransactions;
  });

  const archivedListUsers = filteredBySearch.filter(user => {
     const { debtUz, debtUsd, hasTransactions } = getUserDebtInfo(user.id);
     // Archived only if they have transactions AND 0 debt (using rounded logic)
     return hasTransactions && (debtUz <= 0 && debtUsd <= 0);
  });

  const debtors = filteredBySearch.map(user => {
     const { debtUz, debtUsd } = getUserDebtInfo(user.id);
     return { ...user, debtUz, debtUsd };
  }).filter(u => u.debtUz > 0 || u.debtUsd > 0);

  const filteredDebtors = debtors.filter(user => {
    if (debtorFilter === 'UZS') return user.debtUz > 0;
    if (debtorFilter === 'USD') return user.debtUsd > 0;
    return true;
  });

  // --- REPORT GENERATION ---
  const openDebtorReport = (user: User, e: React.MouseEvent) => {
      e.stopPropagation();
      const userTrans = state.transactions.filter(t => t.userId === user.id);
      
      const totalUz = userTrans.filter(t => t.currency === 'UZS').reduce((s,t) => s + t.totalAmount, 0);
      const paidUz = userTrans.filter(t => t.currency === 'UZS').reduce((s,t) => s + t.paidAmount, 0);
      const remUz = totalUz - paidUz;

      const totalUsd = userTrans.filter(t => t.currency === 'USD').reduce((s,t) => s + t.totalAmount, 0);
      const paidUsd = userTrans.filter(t => t.currency === 'USD').reduce((s,t) => s + t.paidAmount, 0);
      const remUsd = totalUsd - paidUsd;
      
      // Determine primary currency for the report (simple logic: if USD debt exists, show USD, else UZS)
      const isUsd = remUsd > 0 || totalUsd > 0;

      // Consolidate payment history
      let allHistory: {date: string, amount: number}[] = [];
      userTrans.forEach(t => {
          if (t.paymentHistory && t.currency === (isUsd ? 'USD' : 'UZS')) {
              allHistory = [...allHistory, ...t.paymentHistory];
          }
      });
      // Add initial payments (calculated from total - remaining if history missing) - simplified
      
      setReceiptData({
          id: 'REP-' + Date.now().toString().slice(-6),
          userName: user.name,
          userPhone: user.phone,
          productName: "Barcha xaridlar bo'yicha hisobot",
          date: getTodayString(),
          currency: isUsd ? 'USD' : 'UZS',
          total: isUsd ? totalUsd : totalUz,
          paid: isUsd ? paidUsd : paidUz,
          remaining: isUsd ? remUsd : remUz,
          history: allHistory.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      });
      setIsFullReportMode(true);
  };

  // --- CRUD & ACTIONS ---

  const handleSaveProduct = () => {
    if (!newProductName || !newProductPrice) return;
    const hasOnlyMock = state.products.every(p => MOCK_PRODUCTS.some(mp => mp.id === p.id));
    if (hasOnlyMock) dispatch({ type: 'CLEAR_PRODUCTS' });

    const price = parseFloat(newProductPrice);
    const prod: Product = {
        id: editingProduct ? editingProduct.id : Date.now().toString(),
        name: newProductName,
        price,
        category: newProductCategory,
        currency: newProductCurrency
    };

    if (editingProduct) dispatch({ type: 'UPDATE_PRODUCT', payload: prod });
    else {
        dispatch({ type: 'ADD_PRODUCT', payload: prod });
        if (isAddingProduct && activeTab !== 'products') {
           setTransForm({...transForm, productId: prod.id, priceInput: prod.price.toString(), currency: newProductCurrency });
        }
    }
    setIsAddingProduct(false); setEditingProduct(null); setNewProductName(''); setNewProductPrice('');
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.name || !newUserForm.phone) return;
    const newUser: User = {
      id: Date.now().toString(),
      name: newUserForm.name,
      phone: newUserForm.phone,
      email: '',
      role: 'client',
      status: 'active',
    };
    dispatch({ type: 'ADD_USER', payload: newUser });
    setIsAddingUser(false); setNewUserForm({ name: '', phone: '' }); setSelectedUser(newUser); 
  };

  const handleAddToCart = () => {
      const product = state.products.find(p => p.id === transForm.productId);
      const price = parseFloat(transForm.priceInput) || 0;
      if (!product || price <= 0) return alert("Xatolik: Mahsulot yoki narx noto'g'ri.");
      if (cart.length > 0 && cart[0].currency !== transForm.currency) return alert("Valyutani aralashtirmang! Bitta chekda faqat bitta valyuta bo'lishi kerak.");
      
      setCart([...cart, {
          productId: product.id, name: product.name, price, quantity: transForm.quantity, total: price * transForm.quantity, currency: transForm.currency
      }]);
      setTransForm({ ...transForm, productId: '', priceInput: '', quantity: 1 });
  };

  // Improved Product Selection Logic with Auto-Currency-Conversion using dynamic Exchange Rate
  const handleProductSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const p = state.products.find(pr => pr.id === e.target.value);
    if (!p) return;

    let newPrice = p.price;
    let newCurrency = p.currency;

    // Smart Conversion: If cart has items, convert selected product price to match cart currency
    if (cart.length > 0) {
        const cartCurrency = cart[0].currency;
        if (cartCurrency !== p.currency) {
            // Logic: Convert current product price to cart currency
            if (cartCurrency === 'UZS' && p.currency === 'USD') {
                newPrice = p.price * exchangeRate;
                newCurrency = 'UZS';
            } else if (cartCurrency === 'USD' && p.currency === 'UZS') {
                newPrice = Math.round(p.price / exchangeRate);
                newCurrency = 'USD';
            }
        }
    }

    setTransForm({
        ...transForm, 
        productId: p.id, 
        priceInput: newPrice.toString(), 
        currency: newCurrency
    });
  };

  // Improved Currency Switch with Auto-Conversion for current input using dynamic Exchange Rate
  const handleCurrencySwitch = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCurrency = e.target.value as 'UZS' | 'USD';
    const currentPrice = parseFloat(transForm.priceInput) || 0;
    
    // Only convert if there is a price and it's a real switch
    let convertedPrice = currentPrice;

    if (currentPrice > 0 && transForm.currency !== newCurrency) {
         if (newCurrency === 'UZS' && transForm.currency === 'USD') {
             convertedPrice = currentPrice * exchangeRate;
         } else if (newCurrency === 'USD' && transForm.currency === 'UZS') {
             convertedPrice = Math.round(currentPrice / exchangeRate);
         }
    }

    setTransForm({
        ...transForm,
        currency: newCurrency,
        priceInput: convertedPrice.toString()
    });
  };

  const handleSubmitTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || cart.length === 0) return;
    const paid = parseFloat(paymentInput) || 0;
    const cartTotal = cart.reduce((s, i) => s + i.total, 0);
    const summaryName = cart.map(item => `${item.name} (x${item.quantity})`).join(', ');
    
    // Initial payment record
    const history = paid > 0 ? [{ date: transForm.date, amount: paid, note: "Boshlang'ich to'lov" }] : [];

    const newTrans: Transaction = {
      id: Date.now().toString(),
      userId: selectedUser.id,
      productName: summaryName.length > 50 ? summaryName.substring(0, 47) + '...' : summaryName,
      items: cart,
      date: transForm.date,
      currency: cart[0].currency,
      totalAmount: cartTotal,
      paidAmount: paid,
      remainingAmount: roundAmount(cartTotal - paid),
      paymentHistory: history
    };
    dispatch({ type: 'ADD_TRANSACTION', payload: newTrans });
    setReceiptData({
      id: newTrans.id, userName: selectedUser.name, userPhone: selectedUser.phone, productName: newTrans.productName, items: newTrans.items, date: newTrans.date, currency: newTrans.currency, total: newTrans.totalAmount, paid: newTrans.paidAmount, remaining: newTrans.remainingAmount
    });
    setIsFullReportMode(false);
    setCart([]); setPaymentInput(''); setTransForm({ productId: '', priceInput: '', quantity: 1, currency: 'UZS', date: getTodayString() });
  };

  const handleSubmitPayment = () => {
    if (!paymentModal.transaction || !paymentModal.amount) return;
    const amount = parseFloat(paymentModal.amount);
    if (isNaN(amount) || amount <= 0 || amount > paymentModal.transaction.remainingAmount) return alert("Summa noto'g'ri!");
    
    const historyEntry = { date: getTodayString(), amount: amount, note: "Qarz to'lovi" };
    const oldHistory = paymentModal.transaction.paymentHistory || [];

    // Ensure we round the result to prevent floating point errors (e.g. 0.00000001)
    const newRemaining = roundAmount(paymentModal.transaction.remainingAmount - amount);

    const updatedTransaction: Transaction = {
      ...paymentModal.transaction,
      paidAmount: paymentModal.transaction.paidAmount + amount,
      remainingAmount: newRemaining,
      paymentHistory: [historyEntry, ...oldHistory] // Add new on top
    };
    dispatch({ type: 'UPDATE_TRANSACTION', payload: updatedTransaction });
    
    // Receipt for payment
    if (selectedUser) {
        setReceiptData({
            id: updatedTransaction.id + '-pay', userName: selectedUser.name, userPhone: selectedUser.phone, productName: updatedTransaction.productName + " (Qarz to'lovi)", date: getTodayString(), currency: updatedTransaction.currency, total: amount, paid: amount, remaining: updatedTransaction.remainingAmount
        });
        setIsFullReportMode(false);
    }
    setPaymentModal({ isOpen: false, transaction: null, amount: '' });
  };

  // --- RENDER ---

  if (demoExpired) return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded text-center">
              <h2 className="text-2xl font-bold mb-2">Demo Tugadi</h2>
              <button onClick={() => { localStorage.removeItem('demo_start_time'); window.location.reload(); }} className="bg-blue-600 text-white px-6 py-2 rounded">Qayta yuklash</button>
          </div>
      </div>
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors duration-200">
      {activeAlarm && <AlarmModal notification={activeAlarm} users={state.users} transactions={state.transactions} onDismiss={() => { dispatch({ type: 'MARK_NOTIFICATION_READ', payload: activeAlarm.id }); setActiveAlarm(null); }} onSnooze={() => { /* snooze logic */ setActiveAlarm(null); }} />}

      {/* Product Modal */}
      {isAddingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
           <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md">
             <h3 className="text-xl font-bold dark:text-white mb-4">{editingProduct ? "Tahrirlash" : "Yangi Mahsulot"}</h3>
             <input className="w-full p-2 border mb-2 rounded dark:bg-gray-700 dark:text-white" placeholder="Nomi" value={newProductName} onChange={e => setNewProductName(e.target.value)} autoFocus />
             <div className="flex gap-2 mb-2">
                 <input className="flex-1 p-2 border rounded dark:bg-gray-700 dark:text-white" type="number" placeholder="Narx" value={newProductPrice} onChange={e => setNewProductPrice(e.target.value)} />
                 <select className="p-2 border rounded dark:bg-gray-700 dark:text-white" value={newProductCurrency} onChange={e => setNewProductCurrency(e.target.value as any)}><option value="USD">USD</option><option value="UZS">UZS</option></select>
             </div>
             <button onClick={handleSaveProduct} className="w-full bg-blue-600 text-white py-2 rounded font-bold">Saqlash</button>
             <button onClick={() => setIsAddingProduct(false)} className="w-full mt-2 text-gray-500">Bekor qilish</button>
           </div>
        </div>
      )}

      {/* HEADER */}
      <header className="bg-white dark:bg-gray-800 shadow no-print sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-3">
             <img src={LOGO_URL} className="h-10 w-10 rounded-full object-cover shadow-sm bg-gray-100" />
             <div>
                 <h1 className="text-lg font-black text-gray-800 dark:text-white uppercase tracking-wider leading-none">BRUCE</h1>
                 <span className="text-[10px] text-gray-500 font-bold">{state.currentUser?.shopName}</span>
             </div>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <DarkModeToggle />
            <button onClick={() => dispatch({ type: 'LOGOUT' })} className="text-red-500 font-bold text-sm">Chiqish</button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl mx-auto w-full px-4 py-6">
        {/* TABS */}
        <div className="flex space-x-2 overflow-x-auto no-print mb-4 pb-2">
          {[
            { id: 'users', label: 'Mijozlar' },
            { id: 'debtors', label: 'Qarzdorlar', count: debtors.length, color: 'red' },
            { id: 'archive', label: 'Arxiv', count: archivedListUsers.length },
            { id: 'analytics', label: 'Tahlil' },
            { id: 'products', label: 'Mahsulotlar' }
          ].map(tab => (
            <button key={tab.id} 
              className={`px-3 py-2 rounded-full whitespace-nowrap text-sm font-bold transition ${activeTab === tab.id ? 'bg-blue-600 text-white shadow-md' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border dark:border-gray-700'}`}
              onClick={() => { setActiveTab(tab.id as any); setSelectedUser(null); setSearchTerm(''); }}
            >
              {tab.label} {tab.count ? `(${tab.count})` : ''}
            </button>
          ))}
        </div>

        {/* SEARCH BAR (Only for list tabs) */}
        {['users', 'debtors', 'archive'].includes(activeTab) && !selectedUser && (
            <div className="mb-4 relative no-print">
                <input 
                    type="text" 
                    placeholder="Qidirish (Ism yoki Telefon)..." 
                    className="w-full p-3 pl-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                />
                <span className="absolute left-3 top-3.5 text-gray-400">🔍</span>
            </div>
        )}

        {/* --- USERS TAB --- */}
        {activeTab === 'users' && !selectedUser && (
           <div className="space-y-4 no-print animate-fade-in">
             {isAddingUser ? (
               <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow border-l-4 border-blue-500">
                 <h3 className="font-bold mb-2 dark:text-white">Yangi Mijoz</h3>
                 <div className="flex flex-col gap-2">
                    <input className="p-2 border rounded dark:bg-gray-700 dark:text-white" placeholder="Ism" value={newUserForm.name} onChange={e => setNewUserForm({...newUserForm, name: e.target.value})} />
                    <input className="p-2 border rounded dark:bg-gray-700 dark:text-white" placeholder="Tel (+998..)" value={newUserForm.phone} onChange={e => setNewUserForm({...newUserForm, phone: e.target.value})} />
                    <div className="flex gap-2 mt-2">
                        <button onClick={handleAddUser} className="bg-green-600 text-white px-4 py-2 rounded font-bold flex-1">Saqlash</button>
                        <button onClick={() => setIsAddingUser(false)} className="bg-gray-200 text-gray-800 px-4 py-2 rounded font-bold flex-1">Bekor</button>
                    </div>
                 </div>
               </div>
             ) : (
               <button onClick={() => setIsAddingUser(true)} className="w-full bg-blue-600 text-white p-3 rounded-lg shadow font-bold hover:bg-blue-700 flex items-center justify-center gap-2"><span>+</span> Yangi Mijoz Qo'shish</button>
             )}

             <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
               {workingListUsers.map(user => (
                 <div key={user.id} onClick={() => setSelectedUser(user)} className="p-4 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer flex justify-between items-center">
                   <div>
                     <h3 className="font-bold text-gray-900 dark:text-white">{user.name}</h3>
                     <p className="text-gray-500 text-sm">{user.phone}</p>
                   </div>
                   <div className="text-gray-400">→</div>
                 </div>
               ))}
               {workingListUsers.length === 0 && <p className="p-4 text-center text-gray-500">Mijozlar topilmadi.</p>}
             </div>
           </div>
        )}

        {/* --- DEBTORS TAB --- */}
        {activeTab === 'debtors' && !selectedUser && (
           <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden no-print animate-fade-in">
              <div className="p-3 bg-red-50 dark:bg-red-900/20 flex gap-2 overflow-x-auto">
                  {['ALL', 'UZS', 'USD'].map(f => (
                      <button key={f} onClick={() => setDebtorFilter(f as any)} className={`px-3 py-1 rounded text-xs font-bold ${debtorFilter === f ? 'bg-red-600 text-white' : 'bg-white text-red-600 border border-red-200'}`}>{f}</button>
                  ))}
              </div>
              {filteredDebtors.map(user => (
                  <div key={user.id} onClick={() => setSelectedUser(user)} className="p-4 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer flex justify-between items-center group">
                      <div>
                          <h3 className="font-bold text-gray-900 dark:text-white">{user.name}</h3>
                          <p className="text-red-600 font-bold text-sm">
                             {user.debtUz > 0 && `${user.debtUz.toLocaleString()} UZS `}
                             {user.debtUsd > 0 && `$${user.debtUsd}`}
                          </p>
                      </div>
                      <div className="flex gap-2">
                          <button 
                            onClick={(e) => openDebtorReport(user, e)}
                            className="bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1 hover:bg-gray-300"
                          >
                             📄 PDF
                          </button>
                          <span className="bg-blue-100 text-blue-700 px-3 py-1.5 rounded text-xs font-bold">Ochish →</span>
                      </div>
                  </div>
              ))}
              {filteredDebtors.length === 0 && <p className="p-4 text-center text-gray-500">Qarzdorlar yo'q.</p>}
           </div>
        )}

        {/* --- ARCHIVE TAB --- */}
        {activeTab === 'archive' && !selectedUser && (
           <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden no-print animate-fade-in">
              {archivedListUsers.length === 0 ? (
                  <p className="p-8 text-center text-gray-500">Arxiv bo'sh.</p>
              ) : (
                  archivedListUsers.map(user => (
                      <div key={user.id} onClick={() => setSelectedUser(user)} className="p-4 border-b dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer flex justify-between items-center opacity-75 hover:opacity-100 transition">
                          <div>
                              <h3 className="font-bold text-gray-700 dark:text-gray-300 flex items-center gap-2">
                                  {user.name} 
                                  <span className="bg-green-100 text-green-800 text-[10px] px-2 py-0.5 rounded-full border border-green-200">ARXIV</span>
                              </h3>
                              <p className="text-gray-400 text-sm">{user.phone}</p>
                          </div>
                          <div className="flex gap-2">
                              <span className="text-gray-400 text-sm">Tarixni ko'rish →</span>
                          </div>
                      </div>
                  ))
              )}
           </div>
        )}

        {/* --- SELECTED USER VIEW --- */}
        {selectedUser && (
           <div className="animate-fade-in space-y-6">
               <button onClick={() => setSelectedUser(null)} className="mb-2 text-blue-600 font-bold no-print">← Orqaga</button>
               
               <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
                   <div className="flex justify-between items-start mb-4">
                       <div>
                           <h2 className="text-2xl font-black text-gray-800 dark:text-white">{selectedUser.name}</h2>
                           <p className="text-gray-500">{selectedUser.phone}</p>
                       </div>
                       <button onClick={(e) => openDebtorReport(selectedUser, e)} className="bg-gray-800 text-white px-4 py-2 rounded font-bold text-sm no-print">📄 To'liq Hisobot (PDF)</button>
                   </div>
                   <TransactionsTable transactions={state.transactions.filter(t => t.userId === selectedUser.id)} onDelete={id => dispatch({type:'DELETE_TRANSACTION', payload: id})} onPay={t => setPaymentModal({ isOpen: true, transaction: t, amount: '' })} />
               </div>

               {/* New Transaction Form */}
               <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow border-t-4 border-blue-600 no-print">
                   <div className="flex justify-between items-center mb-4">
                       <h3 className="font-bold text-lg dark:text-white">Yangi Savdo</h3>
                       <div className="flex items-center gap-2">
                           <span className="text-sm text-gray-500 dark:text-gray-400 font-bold">Bugungi Kurs (1$):</span>
                           <input 
                               type="number" 
                               value={exchangeRate} 
                               onChange={(e) => setExchangeRate(Number(e.target.value))}
                               className="border p-1 rounded w-24 text-right font-mono font-bold dark:bg-gray-700 dark:text-white focus:ring-2 focus:ring-blue-500"
                           />
                           <span className="text-xs text-gray-400">UZS</span>
                       </div>
                   </div>
                   
                   <div className="grid grid-cols-2 gap-2 mb-4">
                       <select className="border p-2 rounded w-full dark:bg-gray-700 dark:text-white" value={transForm.productId} onChange={handleProductSelect}>
                           <option value="">Mahsulot tanlang...</option>
                           {state.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                       </select>
                       <button onClick={() => { setIsAddingProduct(true); setEditingProduct(null); }} className="bg-green-500 text-white rounded font-bold">+</button>
                   </div>
                   <div className="grid grid-cols-3 gap-2 mb-4">
                       <input type="number" className="border p-2 rounded dark:bg-gray-700 dark:text-white" placeholder="Narx" value={transForm.priceInput} onChange={e => setTransForm({...transForm, priceInput: e.target.value})} />
                       <input type="number" className="border p-2 rounded dark:bg-gray-700 dark:text-white" placeholder="Soni" value={transForm.quantity} onChange={e => setTransForm({...transForm, quantity: parseInt(e.target.value) || 1})} />
                       <select 
                        className="border p-2 rounded dark:bg-gray-700 dark:text-white" 
                        value={transForm.currency} 
                        onChange={handleCurrencySwitch}
                        disabled={cart.length > 0} // Lock currency if cart has items to ensure data integrity, though auto-conversion helps before adding
                       >
                            <option>UZS</option>
                            <option>USD</option>
                       </select>
                   </div>
                   <button onClick={handleAddToCart} className="w-full bg-blue-100 text-blue-800 py-2 rounded font-bold mb-4">Savatga qo'shish</button>
                   
                   {cart.length > 0 && (
                       <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded mb-4">
                           {cart.map((c, i) => <div key={i} className="flex justify-between text-sm dark:text-white"><span>{c.name} x{c.quantity}</span><span>{c.total.toLocaleString()}</span></div>)}
                           <div className="border-t mt-2 pt-2 font-bold dark:text-white flex justify-between"><span>Jami:</span><span>{cart.reduce((s,i) => s + i.total, 0).toLocaleString()} {cart[0].currency}</span></div>
                           <input type="number" placeholder="Boshlang'ich to'lov..." className="w-full border p-2 rounded mt-2 font-bold dark:bg-gray-600 dark:text-white" value={paymentInput} onChange={e => setPaymentInput(e.target.value)} />
                           <button onClick={handleSubmitTransaction} className="w-full bg-green-600 text-white py-3 rounded mt-2 font-bold shadow-lg">TASDIQLASH ✅</button>
                       </div>
                   )}
               </div>
           </div>
        )}

        {/* --- PRODUCTS, ARCHIVE, ANALYTICS (Standard Views) --- */}
        {activeTab === 'products' && !selectedUser && (
             <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-4 no-print">
                 <div className="flex justify-between mb-4">
                     <h3 className="font-bold text-gray-700 dark:text-white">Mahsulotlar</h3>
                     <button onClick={() => { setIsAddingProduct(true); setEditingProduct(null); setNewProductName(''); setNewProductPrice(''); }} className="bg-green-600 text-white px-3 py-1 rounded font-bold">+</button>
                 </div>
                 <table className="w-full text-sm">
                     <thead><tr className="bg-gray-100 dark:bg-gray-700 text-left"><th className="p-2">Nomi</th><th className="p-2">Narx</th><th className="p-2 text-center">...</th></tr></thead>
                     <tbody>
                         {state.products.map(p => (
                             <tr key={p.id} className="border-b dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700">
                                 <td className="p-2 dark:text-white">{p.name} <span className="text-xs text-gray-400 block">{p.category}</span></td>
                                 <td className="p-2 font-bold dark:text-gray-300">{p.price} {p.currency}</td>
                                 <td className="p-2 text-center">
                                     <button onClick={() => { setEditingProduct(p); setNewProductName(p.name); setNewProductPrice(p.price.toString()); setNewProductCurrency(p.currency); setNewProductCategory(p.category); setIsAddingProduct(true); }} className="text-blue-500 mr-2">✏️</button>
                                     <button onClick={() => dispatch({type: 'DELETE_PRODUCT', payload: p.id})} className="text-red-500">✕</button>
                                 </td>
                             </tr>
                         ))}
                     </tbody>
                 </table>
             </div>
        )}
        
        {activeTab === 'analytics' && (
             <div className="grid md:grid-cols-2 gap-4 no-print">
                 <div className="bg-white dark:bg-gray-800 p-6 rounded shadow border-l-4 border-green-500">
                     <h3 className="text-sm font-bold text-gray-500">JAMI SAVDO (USD)</h3>
                     <p className="text-3xl font-black dark:text-white">${state.transactions.filter(t => t.currency === 'USD').reduce((s,t) => s + t.totalAmount, 0).toLocaleString()}</p>
                 </div>
                 <div className="bg-white dark:bg-gray-800 p-6 rounded shadow border-l-4 border-red-500">
                     <h3 className="text-sm font-bold text-gray-500">UMUMIY QARZ (USD)</h3>
                     <p className="text-3xl font-black text-red-600">${state.transactions.filter(t => t.currency === 'USD').reduce((s,t) => s + t.remainingAmount, 0).toLocaleString()}</p>
                 </div>
                 <div className="md:col-span-2 bg-purple-50 dark:bg-purple-900/20 p-6 rounded border border-purple-200">
                     <h3 className="font-bold text-purple-800 dark:text-purple-300 mb-2">AI Moliyaviy Tahlil</h3>
                     <button onClick={async () => { setLoadingAnalysis(true); setAnalysisResult(await analyzeFinancialStatus(state.transactions)); setLoadingAnalysis(false); }} className="bg-purple-600 text-white px-4 py-2 rounded font-bold text-sm mb-2" disabled={loadingAnalysis}>{loadingAnalysis ? '...' : 'Tahlilni Boshlash'}</button>
                     {analysisResult && <p className="text-sm whitespace-pre-line dark:text-white mt-2">{analysisResult}</p>}
                 </div>
             </div>
        )}

        {/* --- MODALS --- */}
        {paymentModal.isOpen && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                <div className="bg-white dark:bg-gray-800 p-6 rounded-lg w-full max-w-sm">
                    <h3 className="font-bold text-lg mb-4 dark:text-white">Qarz to'lash</h3>
                    <p className="mb-2 text-sm text-gray-600 dark:text-gray-300">Qarz: {paymentModal.transaction?.remainingAmount} {paymentModal.transaction?.currency}</p>
                    <input type="number" className="w-full p-2 border rounded mb-4 font-bold text-lg dark:bg-gray-700 dark:text-white" value={paymentModal.amount} onChange={e => setPaymentModal({...paymentModal, amount: e.target.value})} autoFocus placeholder="Summa..." />
                    <button onClick={handleSubmitPayment} className="w-full bg-green-600 text-white py-2 rounded font-bold mb-2">To'lash</button>
                    <button onClick={() => setPaymentModal({ isOpen: false, transaction: null, amount: '' })} className="w-full bg-gray-200 text-gray-800 py-2 rounded font-bold">Bekor</button>
                </div>
            </div>
        )}

        {receiptData && (
          <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl flex flex-col max-h-[90vh]">
              <div className="bg-gray-900 p-4 flex justify-between items-center rounded-t-lg no-print">
                 <h3 className="text-white font-bold">{isFullReportMode ? "HISOBOT (To'liq)" : "CHEK"}</h3>
                 <div className="flex gap-2">
                     <button onClick={handlePdfClick} className="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded text-sm font-bold">💾 PDF Saqlash</button>
                     <button onClick={handlePrintClick} className="bg-green-600 hover:bg-green-500 text-white px-3 py-1.5 rounded text-sm font-bold">🖨️ Chop etish</button>
                     <button onClick={() => setReceiptData(null)} className="bg-gray-700 text-white px-3 py-1.5 rounded text-sm">X</button>
                 </div>
              </div>
              <div className="overflow-auto p-8 bg-gray-100 flex-1">
                 <div id="print-area-wrapper" className="bg-white text-black p-8 max-w-xl mx-auto shadow-2xl">
                    <ReceiptTemplate data={receiptData} type="Mijoz nusxasi" hideSignature={hideSignaturesInReceipt} isFullReport={isFullReportMode} />
                    {!isFullReportMode && (
                        <>
                            <div className="border-b-2 border-dashed border-black my-8 relative h-1"><span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-xs font-bold">✂️ QIRKISH</span></div>
                            <ReceiptTemplate data={receiptData} type="Sotuvchi nusxasi" hideSignature={hideSignaturesInReceipt} />
                        </>
                    )}
                 </div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

const App = () => {
  const { state } = useStore();
  const [isRegistering, setIsRegistering] = useState(false);

  if (!state.currentUser) {
    if (isRegistering) return <RegisterForm onCancel={() => setIsRegistering(false)} />;
    return <LoginForm onRegisterClick={() => setIsRegistering(true)} />;
  }
  if (state.currentUser.role === 'super_admin') return <SuperAdminDashboard />;
  return <ShopDashboard />;
};

export default App;
