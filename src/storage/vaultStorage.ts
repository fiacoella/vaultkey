import * as SecureStore from 'expo-secure-store';
import { VaultConfig, VaultEntry } from '../types/vault';
import { decryptData, encryptData } from '../crypto/cryptoUtils';

const CONFIG_KEY = 'vaultkey_config_v1';
const VAULT_DATA_KEY = 'vaultkey_data_v1';

export async function loadVaultConfig(): Promise<VaultConfig | null> {
  const raw = await SecureStore.getItemAsync(CONFIG_KEY);
  if (!raw) return null;
  return JSON.parse(raw) as VaultConfig;
}

export async function saveVaultConfig(config: VaultConfig): Promise<void> {
  await SecureStore.setItemAsync(CONFIG_KEY, JSON.stringify(config));
}

export async function loadVaultEntries(derivedKey: string): Promise<VaultEntry[]> {
  const encrypted = await SecureStore.getItemAsync(VAULT_DATA_KEY);
  if (!encrypted) return [];
  const json = await decryptData(encrypted, derivedKey);
  return JSON.parse(json) as VaultEntry[];
}

export async function saveVaultEntries(entries: VaultEntry[], derivedKey: string): Promise<void> {
  const encrypted = await encryptData(JSON.stringify(entries), derivedKey);
  await SecureStore.setItemAsync(VAULT_DATA_KEY, encrypted);
}

/**
 * Exports a single entry or the entire vault encrypted with a one-time share passphrase
 * so only people you share it with can decrypt and import it.
 */
export async function exportEncryptedShareBundle(
  entries: VaultEntry[],
  shareKey: string
): Promise<string> {
  return encryptData(JSON.stringify({ version: 1, entries }), shareKey);
}

export async function importEncryptedShareBundle(
  bundle: string,
  shareKey: string
): Promise<VaultEntry[]> {
  const json = await decryptData(bundle, shareKey);
  const parsed = JSON.parse(json) as { version: number; entries: VaultEntry[] };
  return parsed.entries || [];
}
