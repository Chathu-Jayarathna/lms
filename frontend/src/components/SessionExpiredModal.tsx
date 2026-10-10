import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { LogIn, ShieldAlert } from 'lucide-react';

export const SessionExpiredModal: React.FC = () => {
  const { isSessionExpired, dismissSessionExpired } = useAuth();
  const navigate = useNavigate();

  if (!isSessionExpired) return null;

  const handleReLogin = () => {
    dismissSessionExpired();
    navigate('/login');
  };

  return (
    <Modal
      isOpen={isSessionExpired}
      onClose={handleReLogin}
      title="Session Expired"
      size="sm"
    >
      <div className="flex flex-col items-center text-center py-2">
        <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <p className="text-sm text-slate-700 font-medium mb-1">
          Your active authentication session has expired.
        </p>
        <p className="text-xs text-slate-500 mb-6">
          To protect your employability records and data integrity, please sign in again to resume your learning session.
        </p>
        <Button
          variant="primary"
          fullWidth
          icon={<LogIn className="w-4 h-4" />}
          onClick={handleReLogin}
        >
          Sign In Again
        </Button>
      </div>
    </Modal>
  );
};
