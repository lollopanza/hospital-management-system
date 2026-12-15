import { useCallback } from 'react';

export const useNotification = () => {
  const notifySuccess = useCallback((message: string) => {
    if (window && window.alert) {
      window.alert(message);
    } else {
      console.info(`SUCCESS: ${message}`);
    }
  }, []);

  const notifyError = useCallback((message: string) => {
    if (window && window.alert) {
      window.alert(message);
    } else {
      console.error(`ERROR: ${message}`);
    }
  }, []);

  return {
    notifySuccess,
    notifyError
  };
};
