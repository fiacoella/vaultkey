import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  Search,
  Plus,
  Copy,
  Eye,
  EyeOff,
  Star,
  Trash2,
  Wand2,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { EntryCategory, VaultEntry } from '../types/vault';
import { calculatePasswordStrength, generatePassword, generateRandomHex } from '../crypto/cryptoUtils';

interface VaultScreenProps {
  entries: VaultEntry[];
  onSaveEntries: (updated: VaultEntry[]) => Promise<void>;
}

const CATEGORIES: Array<{ key: 'all' | 'favorites' | EntryCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'login', label: 'Logins' },
  { key: 'card', label: 'Cards' },
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'note', label: 'Notes' },
];

export default function VaultScreen({ entries, onSaveEntries }: VaultScreenProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorites' | EntryCategory>('all');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [modalVisible, setModalVisible] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<EntryCategory>('login');

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (filter === 'favorites' && !e.favorite) return false;
      if (filter !== 'all' && filter !== 'favorites' && e.category !== filter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        e.title.toLowerCase().includes(q) ||
        e.username.toLowerCase().includes(q) ||
        (e.url && e.url.toLowerCase().includes(q))
      );
    });
  }, [entries, filter, search]);

  const weakCount = useMemo(
    () => entries.filter((e) => calculatePasswordStrength(e.password).score < 40).length,
    [entries]
  );

  const handleCopy = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('Copied', `${label} copied to clipboard.`);
  };

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleFavorite = async (id: string) => {
    const updated = entries.map((e) => (e.id === id ? { ...e, favorite: !e.favorite } : e));
    await onSaveEntries(updated);
  };

  const handleDelete = (id: string, entryTitle: string) => {
    Alert.alert('Delete Entry', `Remove "${entryTitle}" from your vault?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await onSaveEntries(entries.filter((e) => e.id !== id));
        },
      },
    ]);
  };

  const openAddModal = () => {
    setEditingId(null);
    setTitle('');
    setUsername('');
    setPassword('');
    setUrl('');
    setNotes('');
    setCategory('login');
    setModalVisible(true);
  };

  const handleGenerateInline = async () => {
    const pwd = await generatePassword({
      length: 18,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    });
    setPassword(pwd);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleSaveEntry = async () => {
    if (!title.trim() || !password.trim()) {
      Alert.alert('Missing Info', 'Title and password are required.');
      return;
    }
    const now = Date.now();
    if (editingId) {
      const updated = entries.map((e) =>
        e.id === editingId
          ? { ...e, title: title.trim(), username: username.trim(), password, url: url.trim(), notes: notes.trim(), category, updatedAt: now }
          : e
      );
      await onSaveEntries(updated);
    } else {
      const id = await generateRandomHex(8);
      const newEntry: VaultEntry = {
        id,
        title: title.trim(),
        username: username.trim(),
        password,
        url: url.trim(),
        notes: notes.trim(),
        category,
        favorite: false,
        createdAt: now,
        updatedAt: now,
      };
      await onSaveEntries([newEntry, ...entries]);
    }
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setModalVisible(false);
  };

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchBox}>
        <Search size={18} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search vault..."
          placeholderTextColor={COLORS.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Health Banner */}
      <View style={[styles.healthBanner, weakCount > 0 ? styles.healthWarn : styles.healthOk]}>
        {weakCount > 0 ? (
          <AlertTriangle size={18} color={COLORS.warning} />
        ) : (
          <ShieldCheck size={18} color={COLORS.success} />
        )}
        <Text style={styles.healthText}>
          {weakCount > 0
            ? `${weakCount} weak password${weakCount > 1 ? 's' : ''} detected — consider updating.`
            : `All ${entries.length} vault entries are strong & encrypted.`}
        </Text>
      </View>

      {/* Category Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pillsRow}>
        {CATEGORIES.map((c) => (
          <TouchableOpacity
            key={c.key}
            style={[styles.pill, filter === c.key && styles.pillActive]}
            onPress={() => setFilter(c.key)}
          >
            <Text style={[styles.pillText, filter === c.key && styles.pillTextActive]}>
              {c.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Entries List */}
      <FlatList
        data={filteredEntries}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 100 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No entries yet</Text>
            <Text style={styles.emptySub}>Tap + to add your first encrypted password.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const isRevealed = !!revealedIds[item.id];
          const strength = calculatePasswordStrength(item.password);
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardUser}>{item.username || 'No username'}</Text>
                </View>
                <TouchableOpacity onPress={() => toggleFavorite(item.id)} style={styles.iconBtn}>
                  <Star
                    size={18}
                    color={item.favorite ? COLORS.warning : COLORS.textMuted}
                    fill={item.favorite ? COLORS.warning : 'transparent'}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(item.id, item.title)} style={styles.iconBtn}>
                  <Trash2 size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <View style={styles.pwdRow}>
                <Text style={styles.pwdText}>
                  {isRevealed ? item.password : '••••••••••••'}
                </Text>
                <View style={[styles.badge, { backgroundColor: `${strength.color}22` }]}>
                  <Text style={[styles.badgeText, { color: strength.color }]}>{strength.label}</Text>
                </View>
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => handleCopy(item.username, 'Username')}
                >
                  <Copy size={14} color={COLORS.primary} />
                  <Text style={styles.actionText}>User</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.actionBtn}
                  onPress={() => handleCopy(item.password, 'Password')}
                >
                  <Copy size={14} color={COLORS.primary} />
                  <Text style={styles.actionText}>Password</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtn} onPress={() => toggleReveal(item.id)}>
                  {isRevealed ? (
                    <EyeOff size={14} color={COLORS.textSecondary} />
                  ) : (
                    <Eye size={14} color={COLORS.textSecondary} />
                  )}
                  <Text style={styles.actionText}>{isRevealed ? 'Hide' : 'Show'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Floating Add Button */}
      <TouchableOpacity style={styles.fab} onPress={openAddModal}>
        <Plus size={26} color={COLORS.bg} />
      </TouchableOpacity>

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Vault Entry</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView>
              <Text style={styles.label}>Title</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Gmail, Bank, Wi-Fi"
                placeholderTextColor={COLORS.textMuted}
                value={title}
                onChangeText={setTitle}
              />

              <Text style={styles.label}>Username / Email</Text>
              <TextInput
                style={styles.input}
                placeholder="user@example.com"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                value={username}
                onChangeText={setUsername}
              />

              <Text style={styles.label}>Password</Text>
              <View style={styles.pwdInputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Enter or generate password"
                  placeholderTextColor={COLORS.textMuted}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity style={styles.genBtn} onPress={handleGenerateInline}>
                  <Wand2 size={18} color={COLORS.bg} />
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Website URL (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="https://..."
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                value={url}
                onChangeText={setUrl}
              />

              <Text style={styles.label}>Category</Text>
              <View style={styles.catRow}>
                {(['login', 'card', 'wifi', 'note'] as EntryCategory[]).map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.catChip, category === cat && styles.catChipActive]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text style={[styles.catChipText, category === cat && styles.catChipTextActive]}>
                      {cat.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveEntry}>
                <Text style={styles.saveBtnText}>Save Encrypted Entry</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg, paddingHorizontal: 16, paddingTop: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  searchInput: { flex: 1, color: COLORS.text, fontSize: 15 },
  healthBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginTop: 12,
    gap: 10,
  },
  healthOk: { backgroundColor: COLORS.successDim },
  healthWarn: { backgroundColor: 'rgba(245, 158, 11, 0.15)' },
  healthText: { color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 },
  pillsRow: { maxHeight: 44, marginVertical: 12 },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    marginRight: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillActive: { backgroundColor: COLORS.primaryDim, borderColor: COLORS.primary },
  pillText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  pillTextActive: { color: COLORS.primary },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  cardUser: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  iconBtn: { padding: 6 },
  pwdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    backgroundColor: COLORS.surfaceElevated,
    padding: 10,
    borderRadius: 10,
  },
  pwdText: { color: COLORS.text, fontFamily: 'monospace', fontSize: 14 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  actionText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  emptyBox: { alignItems: 'center', marginTop: 60 },
  emptyTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  emptySub: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { color: COLORS.text, fontSize: 19, fontWeight: '700' },
  label: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    padding: 13,
    color: COLORS.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  pwdInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  genBtn: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
  },
  catChipActive: { backgroundColor: COLORS.primaryDim, borderWidth: 1, borderColor: COLORS.primary },
  catChipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' },
  catChipTextActive: { color: COLORS.primary },
  saveBtn: {
    marginTop: 22,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveBtnText: { color: COLORS.bg, fontSize: 16, fontWeight: '700' },
});
