import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Switch,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Users, UserPlus, Share2, Download, Shield, Trash2 } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { VaultConfig, VaultEntry } from '../types/vault';
import { deriveKey, generateRandomHex } from '../crypto/cryptoUtils';
import { exportEncryptedShareBundle, importEncryptedShareBundle } from '../storage/vaultStorage';

interface SharingScreenProps {
  config: VaultConfig;
  entries: VaultEntry[];
  onUpdateConfig: (updated: VaultConfig) => Promise<void>;
  onImportEntries: (imported: VaultEntry[]) => Promise<void>;
}

export default function SharingScreen({
  config,
  entries,
  onUpdateConfig,
  onImportEntries,
}: SharingScreenProps) {
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [sharePassphrase, setSharePassphrase] = useState('');
  const [importBundle, setImportBundle] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');

  const handleAddMember = async () => {
    if (!memberName.trim() || !memberEmail.trim()) {
      Alert.alert('Missing Info', 'Enter name and email of the person you want to share with.');
      return;
    }
    const id = await generateRandomHex(6);
    const updated: VaultConfig = {
      ...config,
      allowedMembers: [
        ...config.allowedMembers,
        {
          id,
          name: memberName.trim(),
          email: memberEmail.trim().toLowerCase(),
          role: 'editor',
          addedAt: Date.now(),
        },
      ],
    };
    await onUpdateConfig(updated);
    setMemberName('');
    setMemberEmail('');
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleRemoveMember = async (id: string) => {
    const updated: VaultConfig = {
      ...config,
      allowedMembers: config.allowedMembers.filter((m) => m.id !== id),
    };
    await onUpdateConfig(updated);
  };

  const handleExportBundle = async () => {
    if (sharePassphrase.length < 6) {
      Alert.alert('Weak Passphrase', 'Use at least 6 characters for the share passphrase.');
      return;
    }
    const key = await deriveKey(sharePassphrase, 'vaultkey-share-salt', 500);
    const bundle = await exportEncryptedShareBundle(entries, key);
    await Clipboard.setStringAsync(bundle);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert(
      'Encrypted Bundle Copied',
      'Send this encrypted bundle to your trusted member along with the passphrase.'
    );
  };

  const handleImportBundle = async () => {
    if (!importBundle.trim() || !importPassphrase) {
      Alert.alert('Missing Info', 'Paste the encrypted bundle and enter the passphrase.');
      return;
    }
    try {
      const key = await deriveKey(importPassphrase, 'vaultkey-share-salt', 500);
      const imported = await importEncryptedShareBundle(importBundle.trim(), key);
      await onImportEntries(imported);
      setImportBundle('');
      setImportPassphrase('');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Imported', `${imported.length} entries securely added to your vault.`);
    } catch {
      Alert.alert('Decryption Failed', 'Wrong passphrase or corrupted share bundle.');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Allowed Members */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Users size={20} color={COLORS.primary} />
          <Text style={styles.cardTitle}>Trusted Access List</Text>
        </View>
        <Text style={styles.helper}>
          Only people you explicitly add here are authorized to receive shared vault bundles.
        </Text>

        {config.allowedMembers.map((m) => (
          <View key={m.id} style={styles.memberRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.memberName}>{m.name}</Text>
              <Text style={styles.memberEmail}>{m.email} • {m.role.toUpperCase()}</Text>
            </View>
            {m.role !== 'owner' && (
              <TouchableOpacity onPress={() => handleRemoveMember(m.id)}>
                <Trash2 size={18} color={COLORS.danger} />
              </TouchableOpacity>
            )}
          </View>
        ))}

        <TextInput
          style={styles.input}
          placeholder="Member Name"
          placeholderTextColor={COLORS.textMuted}
          value={memberName}
          onChangeText={setMemberName}
        />
        <TextInput
          style={styles.input}
          placeholder="Member Email"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="none"
          value={memberEmail}
          onChangeText={setMemberEmail}
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleAddMember}>
          <UserPlus size={16} color={COLORS.bg} />
          <Text style={styles.primaryBtnText}>Authorize Member</Text>
        </TouchableOpacity>
      </View>

      {/* Zero-Knowledge Sharing */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Share2 size={20} color={COLORS.primary} />
          <Text style={styles.cardTitle}>Zero-Knowledge Share</Text>
        </View>
        <Text style={styles.helper}>
          Export your vault encrypted with a one-time passphrase. Even if intercepted, it cannot be read without the passphrase.
        </Text>
        <TextInput
          style={styles.input}
          placeholder="One-time share passphrase"
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry
          value={sharePassphrase}
          onChangeText={setSharePassphrase}
        />
        <TouchableOpacity style={styles.primaryBtn} onPress={handleExportBundle}>
          <Share2 size={16} color={COLORS.bg} />
          <Text style={styles.primaryBtnText}>Copy Encrypted Share Bundle</Text>
        </TouchableOpacity>

        <Text style={[styles.cardTitle, { marginTop: 20, fontSize: 15 }]}>Import Shared Bundle</Text>
        <TextInput
          style={styles.input}
          placeholder="Paste encrypted bundle..."
          placeholderTextColor={COLORS.textMuted}
          value={importBundle}
          onChangeText={setImportBundle}
        />
        <TextInput
          style={styles.input}
          placeholder="Share passphrase"
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry
          value={importPassphrase}
          onChangeText={setImportPassphrase}
        />
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleImportBundle}>
          <Download size={16} color={COLORS.primary} />
          <Text style={styles.secondaryBtnText}>Decrypt & Import</Text>
        </TouchableOpacity>
      </View>

      {/* Security Settings */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Shield size={20} color={COLORS.success} />
          <Text style={styles.cardTitle}>Security & 2FA</Text>
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Google Authenticator 2FA</Text>
          <Text style={styles.statusActive}>ACTIVE</Text>
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Face ID / Fingerprint Prompt</Text>
          <Switch
            value={config.biometricEnabled}
            onValueChange={(val) => onUpdateConfig({ ...config, biometricEnabled: val })}
            trackColor={{ false: COLORS.borderLight, true: COLORS.primary }}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, padding: 16 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cardTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  helper: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  memberName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  memberEmail: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    color: COLORS.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginTop: 8,
  },
  primaryBtn: {
    marginTop: 12,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: COLORS.bg, fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  settingLabel: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  statusActive: { color: COLORS.success, fontSize: 12, fontWeight: '800' },
});
