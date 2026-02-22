import React, { useState, useEffect, useRef } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Link, 
  useNavigate, 
  useLocation,
  useParams,
  Navigate
} from 'react-router-dom';
import { 
  Home as HomeIcon, 
  Search, 
  Bell, 
  Mail, 
  User as UserIcon, 
  MoreHorizontal, 
  Image as ImageIcon, 
  Smile, 
  Send, 
  Heart, 
  MessageCircle, 
  Share2, 
  Sparkles,
  Loader2,
  ArrowLeft,
  Calendar,
  MapPin,
  Link as LinkIcon,
  Settings as SettingsIcon,
  Plus,
  Video,
  FileText,
  Trash2,
  Flag,
  LogOut,
  Moon,
  Sun,
  Globe,
  Check,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { cn } from './lib/utils';
import { Post, ServerEvent, Notification, User, PostComment } from './types';
import ReactMarkdown from 'react-markdown';
import { AppProvider, useApp } from './AppContext';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from './lib/firebase';

const uploadFile = async (file: File, path: string): Promise<string> => {
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file);
  return getDownloadURL(fileRef);
};
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { ref, set, get, child, onValue, push, remove, update, runTransaction } from 'firebase/database';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// --- Components ---

function SidebarItem({ icon, label, to, active = false, badge = 0 }: { icon: React.ReactNode, label: string, to: string, active?: boolean, badge?: number }) {
  const { language } = useApp();
  return (
    <Link to={to} className={cn(
      "flex items-center gap-4 p-3 rounded-full cursor-pointer transition-all group relative hover:bg-nexus-surface/80",
      active ? "font-bold text-emerald-500 bg-emerald-500/10" : "text-white/70 hover:text-white"
    )}>
      <div className={cn("transition-transform group-hover:scale-110 relative")}>
        {icon}
        {badge > 0 && (
          <span className={cn(
            "absolute -top-1 -right-1 bg-emerald-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full border-2 border-nexus-bg shadow-sm",
          )}>
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </div>
      <span className="text-xl hidden xl:inline tracking-wide">{label}</span>
    </Link>
  );
}

function PostCard({ post, onLike, onDelete }: { post: Post, onLike: (id: string) => void, onDelete?: (id: string) => void }) {
  const navigate = useNavigate();
  const { translations, user: currentUser } = useApp();
  const [showMenu, setShowMenu] = useState(false);
  const [postUser, setPostUser] = useState<User | null>(null);
  const [isLiked, setIsLiked] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const userRef = ref(db, `users/${post.user_id}`);
    const unsubscribe = onValue(userRef, (snapshot) => {
      if (snapshot.exists()) {
        setPostUser(snapshot.val());
      }
    });
    return () => unsubscribe();
  }, [post.user_id]);

  useEffect(() => {
    if (!currentUser) return;
    const likeRef = ref(db, `likes/${post.id}/${currentUser.id}`);
    const unsubscribe = onValue(likeRef, (snapshot) => {
      setIsLiked(snapshot.exists());
    });
    return () => unsubscribe();
  }, [post.id, currentUser]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayUser = postUser || {
    username: post.username,
    display_name: post.username, // Fallback
    avatar: post.avatar
  };

  const formattedDate = new Date(post.created_at).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <motion.article 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 hover:bg-white/[0.02] transition-colors cursor-pointer group border-b border-nexus"
      onClick={() => navigate(`/post/${post.id}`)}
    >
      <div className="flex gap-4">
        <div className="flex-shrink-0">
          <img 
            src={displayUser.avatar || undefined} 
            className="w-12 h-12 rounded-full object-cover border border-nexus group-hover:border-emerald-500/50 transition-colors"
            alt={displayUser.username}
            onClick={(e) => { e.stopPropagation(); navigate(`/profile/${post.user_id}`); }}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2 overflow-hidden">
              <span className="font-bold hover:underline truncate text-[15px]" onClick={(e) => { e.stopPropagation(); navigate(`/profile/${post.user_id}`); }}>
                {displayUser.display_name || displayUser.username}
              </span>
              <span className="text-white/40 text-sm truncate">@{displayUser.username}</span>
              <span className="text-white/20 text-xs">•</span>
              <span className="text-white/40 text-sm whitespace-nowrap hover:underline">{formattedDate}</span>
            </div>
            <div className="relative flex-shrink-0" ref={menuRef}>
              <button 
                onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
                className="text-white/40 hover:text-emerald-500 p-2 rounded-full hover:bg-emerald-500/10 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
              <AnimatePresence>
                {showMenu && (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    className="absolute right-0 mt-2 w-52 bg-[#151515] border border-nexus rounded-xl shadow-2xl z-20 overflow-hidden backdrop-blur-xl"
                  >
                    <button 
                      onClick={(e) => { e.stopPropagation(); navigate(`/share/${post.id}`); }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-white/5 transition-colors font-medium"
                    >
                      <Share2 className="w-4 h-4" /> {translations.share}
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); navigate(`/report/${post.id}`); }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-white/5 transition-colors text-orange-400 font-medium"
                    >
                      <Flag className="w-4 h-4" /> {translations.report}
                    </button>
                    {currentUser?.id === post.user_id && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); onDelete?.(post.id); }}
                        className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-rose-500/10 transition-colors text-rose-500 font-medium"
                      >
                        <Trash2 className="w-4 h-4" /> {translations.delete}
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
          <div className="text-[15px] leading-relaxed mb-3 whitespace-pre-wrap markdown-body text-white/90">
            <ReactMarkdown>{post.content}</ReactMarkdown>
          </div>
          {post.media_url && (
            <div className="mb-3 rounded-2xl overflow-hidden border border-nexus/50 shadow-sm">
              {post.media_type === 'IMAGE' && <img src={post.media_url || undefined} className="w-full h-auto max-h-[500px] object-cover hover:scale-[1.01] transition-transform duration-500" alt="" />}
              {post.media_type === 'VIDEO' && <video src={post.media_url || undefined} controls className="w-full h-auto max-h-[500px]" />}
            </div>
          )}
          <div className="flex items-center justify-between text-white/40 max-w-md mt-4">
            <button className="flex items-center gap-2 hover:text-blue-400 group transition-colors">
              <div className="p-2.5 group-hover:bg-blue-400/10 rounded-full transition-all">
                <MessageCircle className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium group-hover:text-blue-400">{post.comments_count || 0}</span>
            </button>
            <button className="flex items-center gap-2 hover:text-emerald-400 group transition-colors">
              <div className="p-2.5 group-hover:bg-emerald-400/10 rounded-full transition-all">
                <Share2 className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium group-hover:text-emerald-400">0</span>
            </button>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onLike(post.id);
              }}
              className={cn(
                "flex items-center gap-2 group transition-colors",
                isLiked ? "text-rose-500" : "hover:text-rose-500"
              )}
            >
              <div className={cn(
                "p-2.5 rounded-full transition-all",
                isLiked ? "bg-rose-500/10" : "group-hover:bg-rose-500/10"
              )}>
                <Heart className={cn("w-5 h-5", isLiked && "fill-current")} />
              </div>
              <span className="text-sm font-medium">{post.likes_count}</span>
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

// --- Pages ---

function CreatePostPage() {
  const { translations, user } = useApp();
  const [content, setContent] = useState('');
  const [media, setMedia] = useState<{ url: string, type: 'IMAGE' | 'VIDEO' | 'FILE', file?: File } | null>(null);
  const [isPosting, setIsPosting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePost = async () => {
    if (!content.trim() && !media) return;
    setIsPosting(true);
    try {
      let mediaUrl = media?.url;
      if (media && media.file) {
        // Upload to Firebase Storage
        const userId = user?.id || '1';
        const path = `posts/${userId}/${Date.now()}_${media.file.name}`;
        mediaUrl = await uploadFile(media.file, path);
      }

      const newPostRef = push(ref(db, 'posts'));
      const newPost: Post = {
        id: newPostRef.key!,
        user_id: user?.id || '1',
        username: user?.username || 'User',
        avatar: user?.avatar || '',
        content,
        created_at: new Date().toISOString(),
        likes_count: 0,
        ...(mediaUrl ? { media_url: mediaUrl, media_type: media?.type } : {})
      };
      await set(newPostRef, newPost);
      navigate('/');
    } catch (error) {
      console.error('Failed to post:', error);
    } finally {
      setIsPosting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    let type: 'IMAGE' | 'VIDEO' | 'FILE' = 'FILE';
    if (file.type.startsWith('image/')) type = 'IMAGE';
    else if (file.type.startsWith('video/')) type = 'VIDEO';
    
    setMedia({ url, type, file });
  };

  const generateAIPost = async () => {
    setIsGenerating(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: "Write a short, engaging social media post about technology, future, or digital life. Keep it under 200 characters.",
      });
      setContent(response.text || '');
    } catch (error) {
      console.error('AI Generation failed:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="flex-1">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center gap-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-all"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="text-xl font-bold tracking-tight">{translations.createPost}</h1>
      </header>
      <div className="p-4">
        <div className="flex gap-4">
          <img src={user?.avatar || undefined} className="w-12 h-12 rounded-full object-cover border border-nexus" alt="" />
          <div className="flex-1">
            <textarea
              autoFocus
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What's happening in the Nexus?"
              className="w-full bg-transparent border-none focus:ring-0 text-xl resize-none placeholder-white/30 min-h-[150px]"
            />
            {media && (
              <div className="relative mb-4 rounded-2xl overflow-hidden border border-nexus">
                {media.type === 'IMAGE' && <img src={media.url || undefined} className="w-full h-auto max-h-[400px] object-cover" alt="" />}
                {media.type === 'VIDEO' && <video src={media.url || undefined} controls className="w-full h-auto max-h-[400px]" />}
                {media.type === 'FILE' && <div className="p-4 bg-white/5 flex items-center gap-3"><FileText /> <span>File attached</span></div>}
                <button 
                  onClick={() => setMedia(null)}
                  className="absolute top-2 right-2 bg-black/50 p-1.5 rounded-full hover:bg-black/70 transition-all"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>
            )}
            <div className="flex items-center justify-between pt-4 border-t border-nexus">
              <div className="flex gap-2 text-emerald-500">
                <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileChange} accept="image/*,video/*,.pdf,.doc,.docx" />
                <button onClick={() => fileInputRef.current?.click()} className="p-3 hover:bg-emerald-500/10 rounded-full transition-colors"><ImageIcon className="w-5 h-5" /></button>
                <button onClick={() => fileInputRef.current?.click()} className="p-3 hover:bg-emerald-500/10 rounded-full transition-colors"><Video className="w-5 h-5" /></button>
                <button onClick={() => fileInputRef.current?.click()} className="p-3 hover:bg-emerald-500/10 rounded-full transition-colors"><FileText className="w-5 h-5" /></button>
                <button onClick={generateAIPost} disabled={isGenerating} className="p-3 hover:bg-emerald-500/10 rounded-full transition-colors flex items-center gap-2 group">
                  {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5 group-hover:scale-110 transition-transform" />}
                </button>
              </div>
              <button 
                onClick={handlePost} 
                disabled={(!content.trim() && !media) || isPosting} 
                className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white px-8 py-2.5 rounded-full font-bold transition-all shadow-lg shadow-emerald-500/20"
              >
                {isPosting ? 'Posting...' : translations.post}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FeedPage({ posts, onLike, onDelete }: { posts: Post[], onLike: (id: string) => void, onDelete: (id: string) => void }) {
  const { translations } = useApp();
  return (
    <div className="flex-1">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="md:hidden w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Sparkles className="text-white w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">{translations.home}</h1>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-emerald-500 font-mono uppercase tracking-widest">
          <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          <span className="hidden sm:inline">Taba3ni Online</span>
        </div>
      </header>
      <div className="divide-y divide-nexus">
        <AnimatePresence initial={false}>
          {posts.map(post => <PostCard key={post.id} post={post} onLike={onLike} onDelete={onDelete} />)}
        </AnimatePresence>
      </div>
    </div>
  );
}

function NotificationsPage({ notifications, onMarkRead }: { notifications: Notification[], onMarkRead: () => void }) {
  const { translations } = useApp();
  useEffect(() => {
    onMarkRead();
  }, []);

  return (
    <div className="flex-1">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center gap-3">
        <div className="md:hidden w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20">
          <Sparkles className="text-white w-5 h-5" />
        </div>
        <h1 className="text-xl font-bold tracking-tight">{translations.notifications}</h1>
      </header>
      <div className="divide-y divide-nexus">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-white/40">No notifications yet.</div>
        ) : (
          notifications.map(notif => (
            <div key={notif.id} className={cn("p-4 flex gap-4 items-start", !notif.is_read && "bg-emerald-500/5")}>
              <div className="mt-1">
                {notif.type === 'LIKE' && <Heart className="w-6 h-6 text-rose-500 fill-current" />}
                {notif.type === 'COMMENT' && <MessageCircle className="w-6 h-6 text-blue-500" />}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <img src={notif.from_avatar || undefined} className="w-8 h-8 rounded-full border border-nexus" alt="" />
                  <span className="font-bold">@{notif.from_username}</span>
                  <span className="text-white/40 text-sm">liked your post</span>
                </div>
                <div className="text-sm text-white/40">
                  {new Date(notif.created_at).toLocaleString()}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ImageViewer({ src, alt, onClose }: { src: string, alt: string, onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/10 rounded-full hover:bg-white/20 text-white transition-colors">
        <X className="w-6 h-6" />
      </button>
      <img 
        src={src} 
        alt={alt} 
        className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" 
        onClick={(e) => e.stopPropagation()} 
      />
    </div>
  );
}

function ProfilePage({ onLike, onDelete }: { onLike: (id: string) => void, onDelete: (id: string) => void }) {
  const { id } = useParams();
  const { translations, user: currentUser } = useApp();
  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingImage, setViewingImage] = useState<{ src: string, alt: string } | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    const userRef = ref(db, `users/${id}`);
    const postsRef = ref(db, 'posts');
    const followersRef = ref(db, `followers/${id}`);
    const followingRef = ref(db, `following/${id}`);

    const unsubscribeUser = onValue(userRef, (snapshot) => {
      const val = snapshot.val();
      if (val) {
        setUser(val);
      } else if (currentUser && String(currentUser.id) === id) {
        setUser(currentUser);
      } else {
        setUser(null);
      }
    });

    const unsubscribePosts = onValue(postsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const allPosts = Object.entries(data).map(([key, value]: [string, any]) => ({
          ...value,
          id: key
        })) as Post[];
        const userPosts = allPosts.filter(p => String(p.user_id) === String(id));
        setPosts(userPosts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      } else {
        setPosts([]);
      }
      setLoading(false);
    });

    const unsubscribeFollowers = onValue(followersRef, (snapshot) => {
      setFollowersCount(snapshot.size);
      if (currentUser) {
        setIsFollowing(snapshot.hasChild(currentUser.id));
      }
    });

    const unsubscribeFollowing = onValue(followingRef, (snapshot) => {
      setFollowingCount(snapshot.size);
    });

    return () => {
      unsubscribeUser();
      unsubscribePosts();
      unsubscribeFollowers();
      unsubscribeFollowing();
    };
  }, [id, currentUser]);

  const handleFollow = async () => {
    if (!currentUser || !user) return;
    const updates: any = {};
    if (isFollowing) {
      updates[`followers/${user.id}/${currentUser.id}`] = null;
      updates[`following/${currentUser.id}/${user.id}`] = null;
    } else {
      updates[`followers/${user.id}/${currentUser.id}`] = true;
      updates[`following/${currentUser.id}/${user.id}`] = true;
      
      // Create notification
      const notifRef = push(ref(db, `notifications`));
      const notification: Notification = {
        id: notifRef.key!,
        user_id: user.id,
        from_user_id: currentUser.id,
        from_username: currentUser.username,
        from_avatar: currentUser.avatar,
        type: 'FOLLOW',
        is_read: 0,
        created_at: new Date().toISOString()
      };
      updates[`notifications/${notifRef.key}`] = notification;
    }
    await update(ref(db), updates);
  };

  const handleLocalDelete = async (postId: string) => {
    await onDelete(postId);
    // State update handled by onValue listener
  };

  if (loading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="animate-spin w-8 h-8 text-emerald-500" /></div>;
  if (!user) return <div className="flex-1 p-8 text-center">User not found</div>;

  return (
    <div className="flex-1">
      {viewingImage && (
        <ImageViewer 
          src={viewingImage.src} 
          alt={viewingImage.alt} 
          onClose={() => setViewingImage(null)} 
        />
      )}
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center gap-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-all"><ArrowLeft className="w-5 h-5" /></button>
        <div>
          <h1 className="text-xl font-bold tracking-tight">{user.display_name || user.username}</h1>
          <p className="text-xs text-white/40">{posts.length} posts</p>
        </div>
      </header>

      <div className="relative">
        <div 
          className="h-48 bg-nexus-surface border-b border-nexus overflow-hidden cursor-pointer group relative"
          onClick={() => setViewingImage({ src: user.banner || `https://picsum.photos/seed/${user.username}/800/200`, alt: 'Banner' })}
        >
          <img src={user.banner || `https://picsum.photos/seed/${user.username}/800/200`} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" alt="" />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
            <ImageIcon className="text-white/80 w-8 h-8 drop-shadow-lg" />
          </div>
        </div>
        <div className="px-4 -mt-16 mb-4 flex justify-between items-end relative z-20">
          <div 
            className="relative group cursor-pointer"
            onClick={() => setViewingImage({ src: user.avatar || `https://picsum.photos/seed/${user.username}/200/200`, alt: user.username })}
          >
            <img 
              src={user.avatar || undefined} 
              className="w-32 h-32 rounded-full border-4 border-nexus-bg object-cover bg-nexus-surface group-hover:brightness-110 transition-all" 
              alt="" 
            />
            <div className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
              <ImageIcon className="text-white w-6 h-6 drop-shadow-lg" />
            </div>
          </div>
          {currentUser?.id === user.id ? (
            <button 
              onClick={() => navigate('/profile/edit')}
              className="border border-white/20 hover:bg-white/5 px-4 py-2 rounded-full font-bold transition-all mb-2"
            >
              {translations.editProfile}
            </button>
          ) : (
            <button 
              onClick={handleFollow}
              className={cn(
                "px-6 py-2 rounded-full font-bold transition-all mb-2",
                isFollowing 
                  ? "bg-transparent border border-white/20 text-white hover:bg-rose-500/10 hover:text-rose-500 hover:border-rose-500/50" 
                  : "bg-white text-black hover:bg-white/90"
              )}
            >
              {isFollowing ? 'Unfollow' : translations.follow}
            </button>
          )}
        </div>
        <div className="px-4 space-y-3 mb-6">
          <div>
            <h2 className="text-xl font-bold">{user.display_name || user.username}</h2>
            <p className="text-white/40 text-sm">@{user.username}</p>
          </div>
          <p className="text-[15px]">{user.bio}</p>
          <div className="flex flex-wrap gap-4 text-sm text-white/40">
            <div className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {user.region || 'Nexus City'}</div>
            <div className="flex items-center gap-1"><LinkIcon className="w-4 h-4" /> <span className="text-emerald-500 hover:underline cursor-pointer">nexus.io</span></div>
            <div className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {translations.joined} {new Date(user.created_at).toLocaleDateString()}</div>
          </div>
          <div className="flex gap-4 text-sm">
            <div className="hover:underline cursor-pointer"><span className="font-bold">{followingCount}</span> <span className="text-white/40">{translations.following}</span></div>
            <div className="hover:underline cursor-pointer"><span className="font-bold">{followersCount}</span> <span className="text-white/40">{translations.followers}</span></div>
          </div>
        </div>
      </div>

      <div className="border-b border-nexus flex sticky top-[73px] bg-nexus-bg/95 backdrop-blur-md z-10">
        <div className="flex-1 text-center py-4 font-bold border-b-4 border-emerald-500">Posts</div>
        <div className="flex-1 text-center py-4 text-white/40 hover:bg-white/5 transition-all cursor-pointer">Replies</div>
        <div className="flex-1 text-center py-4 text-white/40 hover:bg-white/5 transition-all cursor-pointer">Likes</div>
      </div>

      <div className="divide-y divide-nexus">
        {posts.map(post => <PostCard key={post.id} post={post} onLike={onLike} onDelete={handleLocalDelete} />)}
      </div>
    </div>
  );
}

function EditProfilePage() {
  const { translations, user, setUser } = useApp();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: user?.username || '',
    display_name: user?.display_name || '',
    bio: user?.bio || '',
    region: user?.region || '',
    avatar: user?.avatar || '',
    banner: user?.banner || ''
  });
  const [files, setFiles] = useState<{ avatar?: File, banner?: File }>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'avatar' | 'banner') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFormData(prev => ({ ...prev, [field]: url }));
    setFiles(prev => ({ ...prev, [field]: file }));
  };

  const handleSave = async () => {
    setLoading(true);
    setError('');
    try {
      let avatarUrl = formData.avatar;
      let bannerUrl = formData.banner;

      if (files.avatar) {
        const path = `users/${user.id}/avatar_${Date.now()}`;
        avatarUrl = await uploadFile(files.avatar, path);
      }

      if (files.banner) {
        const path = `users/${user.id}/banner_${Date.now()}`;
        bannerUrl = await uploadFile(files.banner, path);
      }

      const userRef = ref(db, `users/${user.id}`);
      const updatedUser = {
        ...user,
        ...formData,
        avatar: avatarUrl,
        banner: bannerUrl
      };
      await update(userRef, updatedUser);
      setUser(updatedUser);
      navigate(`/profile/${user.id}`);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-all"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="text-xl font-bold tracking-tight">{translations.editProfile}</h1>
        </div>
        <button 
          onClick={handleSave}
          disabled={loading}
          className="bg-white text-black px-6 py-1.5 rounded-full font-bold hover:bg-white/90 transition-all disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : translations.save}
        </button>
      </header>

      <div className="space-y-6">
        <div className="relative">
          <div className="h-48 bg-nexus-surface border-b border-nexus overflow-hidden relative group">
            <img src={formData.banner || undefined} className="w-full h-full object-cover opacity-80" alt="" />
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
              <button 
                onClick={() => bannerInputRef.current?.click()}
                className="p-3 bg-black/50 rounded-full hover:bg-black/70 transition-all"
              >
                <ImageIcon className="w-6 h-6 text-white" />
              </button>
            </div>
            <input type="file" ref={bannerInputRef} className="hidden" onChange={(e) => handleFileChange(e, 'banner')} accept="image/*" />
          </div>
          <div className="px-4 -mt-16 relative group w-32">
            <img src={formData.avatar || undefined} className="w-32 h-32 rounded-full border-4 border-nexus-bg object-cover" alt="" />
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20 rounded-full">
              <button 
                onClick={() => avatarInputRef.current?.click()}
                className="p-2 bg-black/50 rounded-full hover:bg-black/70 transition-all"
              >
                <ImageIcon className="w-5 h-5 text-white" />
              </button>
            </div>
            <input type="file" ref={avatarInputRef} className="hidden" onChange={(e) => handleFileChange(e, 'avatar')} accept="image/*" />
          </div>
        </div>

        <div className="p-4 space-y-4">
          {error && <div className="p-3 bg-rose-500/10 border border-rose-500/50 text-rose-500 rounded-xl text-sm">{error}</div>}
          
          <div className="space-y-1">
            <label className="text-xs text-white/40 px-1">{translations.displayName}</label>
            <input 
              type="text" 
              value={formData.display_name}
              onChange={(e) => setFormData(prev => ({ ...prev, display_name: e.target.value }))}
              className="w-full bg-nexus-surface border border-nexus rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-white/40 px-1">{translations.username}</label>
            <input 
              type="text" 
              value={formData.username}
              onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
              className="w-full bg-nexus-surface border border-nexus rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-white/40 px-1">{translations.bio}</label>
            <textarea 
              value={formData.bio}
              onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
              className="w-full bg-nexus-surface border border-nexus rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none transition-all resize-none h-24"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-white/40 px-1">{translations.region}</label>
            <input 
              type="text" 
              value={formData.region}
              onChange={(e) => setFormData(prev => ({ ...prev, region: e.target.value }))}
              className="w-full bg-nexus-surface border border-nexus rounded-xl p-3 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function PostPreviewPage({ onLike, onDelete }: { onLike: (id: string) => void, onDelete: (id: string) => void }) {
  const { id } = useParams();
  const { user } = useApp();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const postRef = ref(db, `posts/${id}`);
    const commentsRef = ref(db, `comments/${id}`);

    const unsubscribePost = onValue(postRef, (snapshot) => {
      if (snapshot.exists()) {
        setPost({ ...snapshot.val(), id: snapshot.key });
      } else {
        setPost(null);
      }
      setLoading(false);
    });

    const unsubscribeComments = onValue(commentsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const commentsList = Object.entries(data).map(([key, value]: [string, any]) => ({
          ...value,
          id: key
        })) as PostComment[];
        setComments(commentsList.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      } else {
        setComments([]);
      }
    });

    return () => {
      unsubscribePost();
      unsubscribeComments();
    };
  }, [id]);

  const handleLocalDelete = async (postId: string) => {
    await onDelete(postId);
    navigate('/');
  };

  const handlePostComment = async () => {
    if (!newComment.trim() || !user || !id) return;
    try {
      const commentRef = push(ref(db, `comments/${id}`));
      const comment: PostComment = {
        id: commentRef.key!,
        user_id: user.id,
        username: user.username,
        avatar: user.avatar,
        content: newComment,
        created_at: new Date().toISOString()
      };
      await set(commentRef, comment);
      setNewComment('');
      
      // Update comment count on post
      const postRef = ref(db, `posts/${id}`);
      await runTransaction(child(postRef, 'comments_count'), (current) => (current || 0) + 1);
    } catch (error) {
      console.error('Failed to comment:', error);
    }
  };

  if (loading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="animate-spin w-8 h-8 text-emerald-500" /></div>;
  if (!post) return <div className="flex-1 p-8 text-center">Post not found</div>;

  return (
    <div className="flex-1 flex flex-col h-screen">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center gap-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-all"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="text-xl font-bold tracking-tight">Post</h1>
      </header>
      
      <div className="flex-1 overflow-y-auto">
        <PostCard post={post} onLike={onLike} onDelete={handleLocalDelete} />
        
        <div className="p-4 border-t border-nexus">
          <h3 className="font-bold mb-4">Comments ({comments.length})</h3>
          <div className="space-y-4">
            {comments.map(comment => (
              <div key={comment.id} className="flex gap-3">
                <img src={comment.avatar} className="w-8 h-8 rounded-full object-cover" alt={comment.username} />
                <div className="flex-1">
                  <div className="bg-nexus-surface p-3 rounded-2xl rounded-tl-none">
                    <div className="flex justify-between items-baseline mb-1">
                      <span className="font-bold text-sm">@{comment.username}</span>
                      <span className="text-xs text-white/40">{new Date(comment.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="text-sm">{comment.content}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-nexus bg-nexus-bg sticky bottom-0">
        <div className="flex gap-4">
          <img src={user?.avatar || "https://picsum.photos/seed/nexus/200/200"} className="w-10 h-10 rounded-full object-cover border border-nexus" alt="" />
          <div className="flex-1 flex gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 bg-nexus-surface border border-nexus rounded-full px-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
              onKeyDown={(e) => e.key === 'Enter' && handlePostComment()}
            />
            <button 
              onClick={handlePostComment}
              disabled={!newComment.trim()}
              className="bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white p-2 rounded-full transition-all"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsPage() {
  const { translations, theme, setTheme, language, setLanguage, setUser } = useApp();
  const navigate = useNavigate();

  return (
    <div className="flex-1">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center gap-6">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-all"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="text-xl font-bold tracking-tight">{translations.settings}</h1>
      </header>
      
      <div className="divide-y divide-nexus">
        <div className="p-4 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><Moon className="w-5 h-5" /> {translations.theme}</h2>
          <div className="flex gap-2">
            <button 
              onClick={() => setTheme('dark')}
              className={cn("flex-1 p-4 rounded-xl border transition-all flex items-center justify-center gap-2", theme === 'dark' ? "border-emerald-500 bg-emerald-500/10 text-emerald-500" : "border-nexus hover:bg-white/5")}
            >
              <Moon className="w-4 h-4" /> {translations.dark} {theme === 'dark' && <Check className="w-4 h-4" />}
            </button>
            <button 
              onClick={() => setTheme('light')}
              className={cn("flex-1 p-4 rounded-xl border transition-all flex items-center justify-center gap-2", theme === 'light' ? "border-emerald-500 bg-emerald-500/10 text-emerald-500" : "border-nexus hover:bg-white/5")}
            >
              <Sun className="w-4 h-4" /> {translations.light} {theme === 'light' && <Check className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2"><Globe className="w-5 h-5" /> {translations.language}</h2>
          <div className="grid grid-cols-1 gap-2">
            {[
              { id: 'en', label: 'English' },
              { id: 'fr', label: 'Français' },
              { id: 'ar', label: 'العربية' }
            ].map(lang => (
              <button 
                key={lang.id}
                onClick={() => setLanguage(lang.id as any)}
                className={cn("w-full p-4 rounded-xl border transition-all flex items-center justify-between", language === lang.id ? "border-emerald-500 bg-emerald-500/10 text-emerald-500" : "border-nexus hover:bg-white/5")}
              >
                <span>{lang.label}</span>
                {language === lang.id && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4">
          <button 
            onClick={() => { setUser(null); navigate('/login'); }}
            className="w-full p-4 rounded-xl border border-rose-500/50 text-rose-500 hover:bg-rose-500/10 transition-all flex items-center justify-center gap-2 font-bold"
          >
            <LogOut className="w-5 h-5" /> {translations.logout}
          </button>
        </div>
      </div>
    </div>
  );
}

function LoginPage() {
  const { setUser, translations } = useApp();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError('');
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      
      // Fetch user data from Realtime Database
      const dbRef = ref(db);
      const snapshot = await get(child(dbRef, `users/${firebaseUser.uid}`));
      
      if (snapshot.exists()) {
        setUser(snapshot.val());
      } else {
        // Fallback if user exists in Auth but not DB (shouldn't happen normally)
        const userData: User = {
          id: firebaseUser.uid,
          username: firebaseUser.displayName || 'User',
          display_name: firebaseUser.displayName || 'User',
          avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.uid}/200/200`,
          banner: `https://picsum.photos/seed/${firebaseUser.uid}-banner/800/200`,
          bio: "Exploring the digital frontier of the Nexus.",
          region: "Nexus City",
          created_at: new Date().toISOString()
        };
        setUser(userData);
      }
      navigate('/');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/20 mx-auto mb-4">
            <Sparkles className="text-white w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Taba3ni</h1>
          <p className="text-white/40 mt-2">{translations.login}</p>
        </div>
        <div className="space-y-4">
          {error && <div className="p-3 bg-rose-500/10 border border-rose-500/50 text-rose-500 rounded-xl text-sm">{error}</div>}
          <input 
            type="email" 
            placeholder="Email" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full bg-nexus-surface border border-nexus rounded-xl p-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
          <input 
            type="password" 
            placeholder="Password" 
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-nexus-surface border border-nexus rounded-xl p-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
          <button 
            onClick={handleLogin}
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold p-4 rounded-xl transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : translations.login}
          </button>
          <div className="text-center text-sm text-white/40">
            Don't have an account? <Link to="/signup" className="text-emerald-500 hover:underline">Sign Up</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignUpPage() {
  const { setUser, translations } = useApp();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: '',
    display_name: '',
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignUp = async () => {
    if (!formData.username.trim() || !formData.email.trim() || !formData.password.trim()) return;
    setLoading(true);
    setError('');
    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
      const firebaseUser = userCredential.user;

      // Update profile
      await updateProfile(firebaseUser, {
        displayName: formData.display_name || formData.username,
        photoURL: `https://picsum.photos/seed/${firebaseUser.uid}/200/200`
      });

      // Create user object
      const newUser: User = {
        id: firebaseUser.uid,
        username: formData.username,
        display_name: formData.display_name || formData.username,
        email: formData.email,
        avatar: firebaseUser.photoURL || '',
        banner: `https://picsum.photos/seed/${firebaseUser.uid}-banner/800/200`,
        bio: "New explorer in the Nexus.",
        region: "Nexus City",
        created_at: new Date().toISOString()
      };

      // Save to Realtime Database
      await set(ref(db, 'users/' + firebaseUser.uid), newUser);

      setUser(newUser);
      navigate('/');
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to create account');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-500/20 mx-auto mb-4">
            <Sparkles className="text-white w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Nexus</h1>
          <p className="text-white/40 mt-2">Join the digital frontier</p>
        </div>
        <div className="space-y-4">
          {error && <div className="p-3 bg-rose-500/10 border border-rose-500/50 text-rose-500 rounded-xl text-sm">{error}</div>}
          
          <input 
            type="text" 
            placeholder={translations.username}
            value={formData.username}
            onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
            className="w-full bg-nexus-surface border border-nexus rounded-xl p-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
          <input 
            type="text" 
            placeholder={translations.displayName}
            value={formData.display_name}
            onChange={(e) => setFormData(prev => ({ ...prev, display_name: e.target.value }))}
            className="w-full bg-nexus-surface border border-nexus rounded-xl p-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
          <input 
            type="email" 
            placeholder={translations.email}
            value={formData.email}
            onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
            className="w-full bg-nexus-surface border border-nexus rounded-xl p-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
          <input 
            type="password" 
            placeholder={translations.password}
            value={formData.password}
            onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
            className="w-full bg-nexus-surface border border-nexus rounded-xl p-4 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
          <button 
            onClick={handleSignUp}
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold p-4 rounded-xl transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : translations.signup}
          </button>
          <div className="text-center text-sm text-white/40">
            Already have an account? <Link to="/login" className="text-emerald-500 hover:underline">Login</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function SharePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { translations } = useApp();

  return (
    <div className="flex-1 p-8 text-center space-y-6">
      <h1 className="text-2xl font-bold">{translations.share} Post #{id}</h1>
      <div className="grid grid-cols-2 gap-4 max-w-sm mx-auto">
        <button className="p-4 bg-nexus-surface rounded-xl border border-nexus hover:bg-white/5 transition-all flex flex-col items-center gap-2">
          <Send className="w-8 h-8 text-emerald-500" />
          <span>Direct Message</span>
        </button>
        <button className="p-4 bg-nexus-surface rounded-xl border border-nexus hover:bg-white/5 transition-all flex flex-col items-center gap-2">
          <LinkIcon className="w-8 h-8 text-blue-500" />
          <span>Copy Link</span>
        </button>
      </div>
      <button onClick={() => navigate(-1)} className="text-white/40 hover:underline">Go back</button>
    </div>
  );
}

function ReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { translations } = useApp();

  return (
    <div className="flex-1 p-8 text-center space-y-6">
      <h1 className="text-2xl font-bold text-orange-400">{translations.report} Post #{id}</h1>
      <p className="text-white/40">Why are you reporting this post?</p>
      <div className="space-y-2 max-w-sm mx-auto">
        {['Spam', 'Harassment', 'Hate Speech', 'Inappropriate Content'].map(reason => (
          <button key={reason} onClick={() => { alert('Report submitted'); navigate(-1); }} className="w-full p-4 bg-nexus-surface rounded-xl border border-nexus hover:bg-rose-500/10 hover:border-rose-500/50 transition-all text-left">
            {reason}
          </button>
        ))}
      </div>
      <button onClick={() => navigate(-1)} className="text-white/40 hover:underline">Cancel</button>
    </div>
  );
}

function TrendingItem({ category, title, posts }: { category: string, title: string, posts: string }) {
  return (
    <div className="hover:bg-white/5 p-3 -mx-3 rounded-xl cursor-pointer transition-all group">
      <div className="flex justify-between items-start">
        <div className="text-xs text-white/40 font-medium">{category}</div>
        <MoreHorizontal className="w-4 h-4 text-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      <div className="font-bold text-[15px] mt-0.5 mb-0.5">{title}</div>
      <div className="text-xs text-white/40">{posts} posts</div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Router>
        <AppContent />
      </Router>
    </AppProvider>
  );
}

function ExplorePage({ posts }: { posts: Post[] }) {
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  
  const filteredPosts = posts.filter(post => 
    post.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
    post.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex-1">
      <header className="sticky top-0 z-10 bg-nexus-bg/80 backdrop-blur-md border-b border-nexus p-4 flex items-center gap-4">
        <div className="md:hidden w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/20 flex-shrink-0">
          <Sparkles className="text-white w-5 h-5" />
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <input 
            type="text" 
            placeholder="Search Nexus" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-nexus-surface border border-nexus rounded-full pl-10 pr-4 py-2 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
          />
        </div>
      </header>
      <div className="grid grid-cols-3 gap-1 p-1">
        {filteredPosts.map(post => (
          <div key={post.id} onClick={() => navigate(`/post/${post.id}`)} className="aspect-square bg-nexus-surface relative group cursor-pointer overflow-hidden">
            {post.media_url ? (
              post.media_type === 'IMAGE' ? (
                <img src={post.media_url} className="w-full h-full object-cover" alt="" />
              ) : (
                <video src={post.media_url} className="w-full h-full object-cover" />
              )
            ) : (
              <div className="w-full h-full p-2 text-xs flex items-center justify-center text-center text-white/60">
                {post.content.slice(0, 50)}...
              </div>
            )}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 font-bold">
              <div className="flex items-center gap-1"><Heart className="w-5 h-5 fill-white" /> {post.likes_count}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AppContent() {
  const { translations, user, theme, language, setUser } = useApp();
  const [posts, setPosts] = useState<Post[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const postsRef = ref(db, 'posts');
    const unsubscribe = onValue(postsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const postsList = Object.entries(data).map(([key, value]: [string, any]) => ({
          ...value,
          id: key
        })) as Post[];
        setPosts(postsList.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      } else {
        setPosts([]);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLike = async (id: string) => {
    if (!user) return;
    const postRef = ref(db, `posts/${id}`);
    const likeRef = ref(db, `likes/${id}/${user.id}`);
    
    const snapshot = await get(likeRef);
    if (snapshot.exists()) {
      // Unlike
      await remove(likeRef);
      await runTransaction(child(postRef, 'likes_count'), (currentLikes) => (currentLikes || 0) - 1);
    } else {
      // Like
      await set(likeRef, true);
      await runTransaction(child(postRef, 'likes_count'), (currentLikes) => (currentLikes || 0) + 1);
    }
  };

  const handleDelete = async (id: string) => {
    console.log('Attempting to delete post:', id);
    // if (!confirm('Are you sure you want to delete this post?')) return;
    
    try {
      const postRef = ref(db, `posts/${id}`);
      const snapshot = await get(postRef);
      
      if (snapshot.exists()) {
        console.log('Post found, moving to hidden_posts...');
        const postData = snapshot.val();
        // Move to hidden_posts
        await set(ref(db, `hidden_posts/${id}`), postData);
        console.log('Moved to hidden_posts');
        
        // Delete from posts
        await remove(postRef);
        console.log('Deleted from posts');
      } else {
        console.log('Post not found in database');
      }
    } catch (error) {
      console.error('Failed to delete:', error);
    }
  };

  const markNotificationsRead = async () => {
    // Implement notification read logic if needed
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  if (!user && location.pathname !== '/login' && location.pathname !== '/signup') {
    return <Navigate to="/login" />;
  }

  return (
    <div className={cn(
      "min-h-screen font-sans selection:bg-emerald-500/30",
      theme === 'dark' ? "bg-[#0A0A0A] text-white" : "bg-gray-50 text-gray-900"
    )}>
      <div className="max-w-7xl mx-auto flex">
        <aside className="w-20 xl:w-64 h-screen sticky top-0 flex flex-col border-r border-nexus p-4 hidden md:flex">
          <div className="mb-8 px-2 flex items-center gap-3">
            <Link to="/" className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Sparkles className="text-white w-6 h-6" />
            </Link>
            <span className="hidden xl:inline text-xl font-bold tracking-tight">Taba3ni</span>
          </div>
          <nav className="space-y-2 flex-1">
            <SidebarItem icon={<HomeIcon className="w-7 h-7" />} label={translations.home} to="/" active={location.pathname === '/'} />
            <SidebarItem icon={<Search className="w-7 h-7" />} label={translations.explore} to="/explore" active={location.pathname === '/explore'} />
            <SidebarItem icon={<Bell className="w-7 h-7" />} label={translations.notifications} to="/notifications" active={location.pathname === '/notifications'} badge={unreadCount} />
            <SidebarItem icon={<Mail className="w-7 h-7" />} label={translations.messages} to="/messages" active={location.pathname === '/messages'} />
            <SidebarItem icon={<UserIcon className="w-7 h-7" />} label={translations.profile} to={`/profile/${user?.id || 1}`} active={location.pathname.startsWith('/profile')} />
            <SidebarItem icon={<SettingsIcon className="w-7 h-7" />} label={translations.settings} to="/settings" active={location.pathname === '/settings'} />
            <SidebarItem icon={<Plus className="w-7 h-7" />} label={translations.createPost} to="/create" active={location.pathname === '/create'} />
          </nav>
          <div className="mt-auto p-2">
            <button 
              onClick={() => { setUser(null); navigate('/login'); }}
              className="w-full p-3 rounded-full hover:bg-rose-500/10 text-rose-500 transition-all flex items-center gap-4 group"
            >
              <LogOut className="w-6 h-6" />
              <span className="hidden xl:inline font-bold">{translations.logout}</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 border-r border-nexus min-h-screen pb-20 md:pb-0">
          <Routes>
            <Route path="/" element={<FeedPage posts={posts} onLike={handleLike} onDelete={handleDelete} />} />
            <Route path="/explore" element={<ExplorePage posts={posts} />} />
            <Route path="/notifications" element={<NotificationsPage notifications={notifications} onMarkRead={markNotificationsRead} />} />
            <Route path="/profile/:id" element={<ProfilePage onLike={handleLike} onDelete={handleDelete} />} />
            <Route path="/profile/edit" element={<EditProfilePage />} />
            <Route path="/create" element={<CreatePostPage />} />
            <Route path="/post/:id" element={<PostPreviewPage onLike={handleLike} onDelete={handleDelete} />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/share/:id" element={<SharePage />} />
            <Route path="/report/:id" element={<ReportPage />} />
            <Route path="*" element={<div className="p-8 text-center">Page under construction</div>} />
          </Routes>
        </main>

        <aside className="hidden lg:block w-80 p-4 space-y-4">
          <div className="bg-nexus-surface rounded-2xl p-4 border border-nexus sticky top-4">
            <h2 className="text-xl font-bold mb-4">{translations.whatsHappening}</h2>
            <div className="space-y-4">
              <TrendingItem category="Technology · Trending" title="#NexusAI" posts="12.4K" />
              <TrendingItem category="Design · Trending" title="Minimalism" posts="8.2K" />
              <TrendingItem category="Future · Trending" title="Web3" posts="5.1K" />
            </div>
          </div>
        </aside>

        {/* Mobile Bottom Nav */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-nexus-bg/95 backdrop-blur-md border-t border-nexus flex justify-around p-3 z-50">
          <Link to="/" className={cn("p-2 rounded-full", location.pathname === '/' ? "text-emerald-500" : "text-white/60")}><HomeIcon className="w-6 h-6" /></Link>
          <Link to="/explore" className={cn("p-2 rounded-full", location.pathname === '/explore' ? "text-emerald-500" : "text-white/60")}><Search className="w-6 h-6" /></Link>
          <Link to="/create" className={cn("p-2 rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/20")}><Plus className="w-6 h-6" /></Link>
          <Link to="/notifications" className={cn("p-2 rounded-full", location.pathname === '/notifications' ? "text-emerald-500" : "text-white/60")}><Bell className="w-6 h-6" /></Link>
          <Link to={`/profile/${user?.id}`} className={cn("p-2 rounded-full", location.pathname.startsWith('/profile') ? "text-emerald-500" : "text-white/60")}><UserIcon className="w-6 h-6" /></Link>
        </nav>
      </div>
    </div>
  );
}
