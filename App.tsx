import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, AppState } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Shield, Users, Lock } from 'lucide-react-native';
import { COLORS } from './src/theme/colors';
import { VaultConfig, VaultEntry } from './src/types/vault';
import {
  loadVaultConfig,
  loadVaultEntries,
  saveVaultConfig,
  saveVaultEntries,
} from './src/storage/vaultStorage';
import SetupScreen from './src/screens/SetupScreen';
import LockScreen from './src/screens/LockScreen';
import VaultScreen from './src/screens/VaultScreen';
import SharingScreen from './src/screens/SharingScreen';

export default function App() {
  const [config, setConfig] = useState<VaultConfig | null>(null);
  const [derivedKey, setDerivedKey] = useState<string | null>(null);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'vault' | 'sharing'>('vault');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadVaultConfig().then((cfg) => {
      setConfig(cfg);
      setLoading(false);
    });
  }, []);

  // Auto-lock when app goes to background
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && derivedKey) {
        setDerivedKey(null);
        setEntries([]);
      }
    });
    return () => sub.remove();
  }, [derivedKey]);

  const handleUnlock = async (key: string) => {
    const loaded = await loadVaultEntries(key);
    setEntries(loaded);
    setDerivedKey(key);
  };

  const handleSaveEntries = async (updated: VaultEntry[]) => {
    if (!derivedKey) return;
    setEntries(updated);
    await saveVaultEntries(updated, derivedKey);
  };

  const handleImportEntries = async (imported: VaultEntry[]) => {
    const merged = [...imported, ...entries];
    await handleSaveEntries(merged);
  };

  const handleUpdateConfig = async (updated: VaultConfig) => {
    setConfig(updated);
    await saveVaultConfig(updated);
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: COLORS.textSecondary }}>Loading VaultKey...</Text>
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        {!config || !config.isInitialized ? (
          <SetupScreen
            onComplete={(newConfig, key) => {
              setConfig(newConfig);
              setDerivedKey(key);
              setEntries([]);
            }}
          />
        ) : !derivedKey ? (
          <LockScreen config={config} onUnlock={handleUnlock} />
        ) : (
          <>
            {/* Top Bar */}
            <View style={styles.topBar}>
              <Text style={styles.brand}>VaultKey</Text>
              <TouchableOpacity
                style={styles.lockBtn}
                onPress={() => {
                  setDerivedKey(null);
                  setEntries([]);
                }}
              >
                <Lock size={15} color={COLORS.primary} />
                <Text style={styles.lockBtnText}>Lock</Text>
              </TouchableOpacity>
            </View>

            {/* Active Screen */}
            <View style={{ flex: 1 }}>
              {activeTab === 'vault' ? (
                <VaultScreen entries={entries} onSaveEntries={handleSaveEntries} />
              ) : (
                <SharingScreen
                  config={config}
                  entries={entries}
                  onUpdateConfig={handleUpdateConfig}
                  onImportEntries={handleImportEntries}
                />
              )}
            </View>

            {/* Bottom Tab Bar */}
            <View style={styles.tabBar}>
              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setActiveTab('vault')}
              >
                <Shield
                  size={20}
                  color={activeTab === 'vault' ? COLORS.primary : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'vault' && styles.tabLabelActive,
                  ]}
                >
                  Vault
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.tabItem}
                onPress={() => setActiveTab('sharing')}
              >
                <Users
                  size={20}
                  color={activeTab === 'sharing' ? COLORS.primary : COLORS.textMuted}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'sharing' && styles.tabLabelActive,
                  ]}
                >
                  Sharing & 2FA
                </Text>
              </TouchableOpacity>
            </View>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  brand: { color: COLORS.text, fontSize: 20, fontWeight: '800', letterSpacing: 0.5 },
  lockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryDim,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  lockBtnText: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingVertical: 10,
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 4 },
  tabLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  tabLabelActive: { color: COLORS.primary },
});
