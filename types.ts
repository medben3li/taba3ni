export interface User {
  id: string;
  username: string;
  display_name: string;
  email?: string;
  avatar: string;
  banner: string;
  bio: string;
  region: string;
  created_at: string;
}

export interface PostComment {
  id: string;
  user_id: string;
  username: string;
  avatar: string;
  content: string;
  created_at: string;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  media_url?: string;
  media_type?: 'IMAGE' | 'VIDEO' | 'FILE';
  created_at: string;
  likes_count: number;
  username: string;
  avatar: string;
  comments_count?: number;
}

export interface Notification {
  id: string;
  user_id: string;
  from_user_id: string;
  from_username: string;
  from_avatar: string;
  type: 'LIKE' | 'COMMENT' | 'FOLLOW';
  post_id?: string;
  is_read: number;
  created_at: string;
}

export type ServerEvent = 
  | { type: 'POST_CREATED'; payload: Post }
  | { type: 'POST_LIKED'; payload: { id: string; likes_count: number } }
  | { type: 'NOTIFICATION_CREATED'; payload: Notification }
  | { type: 'POST_DELETED'; payload: { id: string } };
