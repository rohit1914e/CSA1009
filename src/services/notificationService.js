import { supabase } from '../utils/supabase';

export const notificationService = {
  async getNotifications(userId) {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
        
      if (error) {
        // Graceful fallback if table not yet created by user
        if (error.code === '42P01') return [];
        throw error;
      }
      return data || [];
    } catch (err) {
      console.warn('Notifications not available:', err.message);
      return [];
    }
  },

  async markAsRead(notificationId) {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);
      if (error) throw error;
    } catch (err) {
      console.warn('Failed to mark notification as read:', err.message);
    }
  },

  async markAllAsRead(userId) {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .eq('is_read', false);
      if (error) throw error;
    } catch (err) {
      console.warn('Failed to mark all as read:', err.message);
    }
  },
  
  // This is typically called by backend triggers, but can be used for UI-driven notifications
  async createNotification(userId, message, type = 'INFO', link = null) {
    try {
      const { error } = await supabase
        .from('notifications')
        .insert([{ user_id: userId, message, type, link }]);
        
      // Ignore if table doesn't exist
      if (error && error.code !== '42P01') throw error;
    } catch (err) {
      console.warn('Failed to create notification:', err.message);
    }
  }
};
