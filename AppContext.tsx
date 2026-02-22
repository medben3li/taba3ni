import React, { createContext, useContext, useState, useEffect } from 'react';

type Theme = 'dark' | 'light';
type Language = 'en' | 'fr' | 'ar';

interface AppContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  user: any | null;
  setUser: (user: any | null) => void;
  translations: any;
}

const translations = {
  en: {
    home: 'Home',
    explore: 'Explore',
    notifications: 'Notifications',
    messages: 'Messages',
    profile: 'Profile',
    settings: 'Settings',
    post: 'Post',
    createPost: 'Create Post',
    login: 'Login',
    signup: 'Sign Up',
    logout: 'Logout',
    delete: 'Delete',
    share: 'Share',
    report: 'Report',
    language: 'Language',
    theme: 'Theme',
    dark: 'Dark',
    light: 'Light',
    whatsHappening: "What's happening",
    whoToFollow: 'Who to follow',
    follow: 'Follow',
    editProfile: 'Edit Profile',
    joined: 'Joined',
    followers: 'Followers',
    following: 'Following',
    displayName: 'Display Name',
    username: 'Username',
    bio: 'Bio',
    region: 'Region',
    save: 'Save',
    cancel: 'Cancel',
    email: 'Email',
    password: 'Password',
  },
  fr: {
    home: 'Accueil',
    explore: 'Explorer',
    notifications: 'Notifications',
    messages: 'Messages',
    profile: 'Profil',
    settings: 'Paramètres',
    post: 'Publier',
    createPost: 'Créer un post',
    login: 'Connexion',
    signup: 'Inscription',
    logout: 'Déconnexion',
    delete: 'Supprimer',
    share: 'Partager',
    report: 'Signaler',
    language: 'Langue',
    theme: 'Thème',
    dark: 'Sombre',
    light: 'Clair',
    whatsHappening: "Ce qui se passe",
    whoToFollow: 'Qui suivre',
    follow: 'Suivre',
    editProfile: 'Modifier le profil',
    joined: 'Rejoint',
    followers: 'Abonnés',
    following: 'Abonnements',
    displayName: 'Nom d\'affichage',
    username: 'Nom d\'utilisateur',
    bio: 'Bio',
    region: 'Région',
    save: 'Enregistrer',
    cancel: 'Annuler',
    email: 'Email',
    password: 'Mot de passe',
  },
  ar: {
    home: 'الرئيسية',
    explore: 'استكشاف',
    notifications: 'التنبيهات',
    messages: 'الرسائل',
    profile: 'الملف الشخصي',
    settings: 'الإعدادات',
    post: 'نشر',
    createPost: 'إنشاء منشور',
    login: 'تسجيل الدخول',
    signup: 'إنشاء حساب',
    logout: 'تسجيل الخروج',
    delete: 'حذف',
    share: 'مشاركة',
    report: 'إبلاغ',
    language: 'اللغة',
    theme: 'المظهر',
    dark: 'داكن',
    light: 'فاتح',
    whatsHappening: 'ماذا يحدث',
    whoToFollow: 'من تتابع',
    follow: 'متابعة',
    editProfile: 'تعديل الملف الشخصي',
    joined: 'انضم في',
    followers: 'متابعون',
    following: 'يتابع',
    displayName: 'الاسم المعروض',
    username: 'اسم المستخدم',
    bio: 'السيرة الذاتية',
    region: 'المنطقة',
    save: 'حفظ',
    cancel: 'إلغاء',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
  }
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('theme') as Theme) || 'dark');
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('language') as Language) || 'en');
  const [user, setUser] = useState<any | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    localStorage.setItem('theme', theme);
    document.documentElement.classList.toggle('light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    localStorage.setItem('user', JSON.stringify(user));
  }, [user]);

  return (
    <AppContext.Provider value={{ 
      theme, setTheme, 
      language, setLanguage, 
      user, setUser,
      translations: translations[language]
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
