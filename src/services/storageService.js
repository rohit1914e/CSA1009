import { supabase } from '../utils/supabase';

const BUCKET_NAME = 'project-submissions';

export const storageService = {
  /**
   * Upload a file to Supabase Storage
   * @param {string} path - The exact path inside the bucket
   * @param {File} file - The file object
   * @returns {Object} { path, error }
   */
  async uploadFile(path, file) {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(path, file, { 
        cacheControl: '3600', 
        upsert: false // We use unique paths (timestamps) so no upsert needed
      });
      
    if (error) throw error;
    return data; // contains .path
  },

  /**
   * Delete a file from Supabase Storage (e.g. orphan cleanup)
   * @param {string} path - The storage path to delete
   */
  async deleteFile(path) {
    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([path]);
      
    if (error) throw error;
  },

  /**
   * Get a securely signed download URL
   * @param {string} path - The storage path
   * @param {number} expiresIn - Expiration in seconds
   * @returns {string} The signed URL
   */
  async getSignedUrl(path, expiresIn = 60) {
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(path, expiresIn);
      
    if (error) throw error;
    return data.signedUrl;
  },

  /**
   * Check if a file exists and get its metadata
   * @param {string} path - The storage path
   * @returns {Object|null} File metadata object if it exists, null otherwise
   */
  async getFileMetadata(path) {
    const parts = path.split('/');
    const fileName = parts.pop();
    const folderPath = parts.join('/');
    
    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .list(folderPath, {
        search: fileName
      });
      
    if (error) throw error;
    
    const file = data.find(f => f.name === fileName);
    return file || null;
  },

  /**
   * Check if a file exists
   * @param {string} path - The storage path
   * @returns {boolean} True if file exists
   */
  async fileExists(path) {
    const metadata = await this.getFileMetadata(path);
    return !!metadata;
  }
};
