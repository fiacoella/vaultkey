export type EntryCategory = 'login' | 'card' | 'note' | 'wifi';

export interface VaultEntry {
  id: string;
  title: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  category: EntryCategory;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  sharedWith?: string[]; // Member IDs who have access
}

export type MemberRole = 'owner' | 'editor' | 'viewer';

export interface SharedMember {
  id: string;
  name: string;
  email: string;
  role: MemberRole;
  addedAt: number;
}

export interface VaultConfig {
  isInitialized: boolean;
  masterHash: string;
  salt: string;
  totpSecret: string;
  totpEnabled: boolean;
  biometricEnabled: boolean;
  autoLockSeconds: number;
  ownerName: string;
  ownerEmail: string;
  allowedMembers: SharedMember[];
}

export interface PasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}
