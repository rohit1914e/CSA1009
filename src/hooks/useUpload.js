import { useState, useRef } from 'react';
import { submissionService } from '../services/submissionService';

export function useUpload(submissionId, projectId, teamId, userId) {
  const [uploadState, setUploadState] = useState('idle'); // idle | uploading | success | error | cancelled
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [lastFile, setLastFile] = useState(null);
  
  const abortControllerRef = useRef(null);

  const validateFile = (file) => {
    if (!file.name.endsWith('.zip')) {
      throw new Error('Only .zip files are allowed.');
    }
    // Max 10MB
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new Error('File exceeds maximum size of 10MB.');
    }
  };

  const uploadFile = async (file, onSuccess) => {
    setLastFile(file);
    
    // Create new abort controller for this upload
    const controller = new AbortController();
    abortControllerRef.current = controller;
    
    try {
      setUploadState('uploading');
      setProgress(25);
      setError('');

      validateFile(file);
      
      if (controller.signal.aborted) throw new Error('Upload cancelled');
      setProgress(50);

      // We pass the signal to a future extended service if needed, 
      // but for now we manually check it after the async call
      const result = await submissionService.uploadFileVersion(submissionId, projectId, teamId, file, userId);

      if (controller.signal.aborted) {
        // Theoretically should also clean up the uploaded file here,
        // but for simulation, we'll just throw
        throw new Error('Upload cancelled');
      }
      
      setProgress(100);
      setUploadState('success');
      
      if (onSuccess) {
        onSuccess(result);
      }
      
      // Reset after a few seconds
      setTimeout(() => {
        if (!controller.signal.aborted) {
          setUploadState('idle');
          setProgress(0);
        }
      }, 3000);
      
      return result;
    } catch (err) {
      console.error('useUpload: Upload error:', err);
      if (err.message === 'Upload cancelled' || controller.signal.aborted) {
        setUploadState('cancelled');
        setError('Upload was cancelled.');
      } else {
        setUploadState('error');
        setError(err.message || 'An error occurred during upload.');
      }
      setProgress(0);
    } finally {
      abortControllerRef.current = null;
    }
  };

  const cancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const retryUpload = (onSuccess) => {
    if (lastFile) {
      uploadFile(lastFile, onSuccess);
    }
  };

  return {
    uploadState,
    progress,
    error,
    uploadFile,
    cancelUpload,
    retryUpload,
    hasLastFile: !!lastFile,
    reset: () => {
      setUploadState('idle');
      setProgress(0);
      setError('');
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    }
  };
}
