import React from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Bell, X, CheckCircle2, Monitor, FileText, Sparkles } from 'lucide-react-native';
import { ThemePalette } from '../theme/tokens';
import { timeAgo } from '../utils/format';

export interface InAppNotification {
  id: string;
  icon: 'monitor' | 'file' | 'check' | 'sparkle';
  title: string;
  body: string;
  createdAt: number;
  unread: boolean;
}

export const INITIAL_NOTIFICATIONS: InAppNotification[] = [
  {
    id: 'n1',
    icon: 'monitor',
    title: 'Live POS Sync Active',
    body: 'All active cinema screens are synchronized with Vista POS.',
    createdAt: Date.now() - 12 * 60 * 1000,
    unread: true,
  },
  {
    id: 'n2',
    icon: 'file',
    title: 'Daily Revenue Ledger Ready',
    body: 'Open Finance to view today’s Box Office, F&B, and ATP breakdown.',
    createdAt: Date.now() - 2 * 3600 * 1000,
    unread: true,
  },
  {
    id: 'n3',
    icon: 'check',
    title: 'Ticket #CPX-8821 Resolved',
    body: 'Cloud POS daily sales reconciliation confirmed by NOC.',
    createdAt: Date.now() - 26 * 3600 * 1000,
    unread: false,
  },
];

export function NotificationsModal({
  visible,
  theme,
  items,
  onClose,
  onMarkAllRead,
}: {
  visible: boolean;
  theme: ThemePalette;
  items: InAppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
}) {
  const renderIcon = (kind: InAppNotification['icon']) => {
    if (kind === 'monitor') return <Monitor size={18} color={theme.goldt} />;
    if (kind === 'file') return <FileText size={18} color={theme.info} />;
    if (kind === 'sparkle') return <Sparkles size={18} color={theme.warn} />;
    return <CheckCircle2 size={18} color={theme.good} />;
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line2 }]}>
          <View style={[styles.header, { borderBottomColor: theme.line }]}>
            <View style={styles.titleRow}>
              <Bell size={18} color={theme.goldt} />
              <Text style={[styles.title, { color: theme.ink }]}>Notifications</Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity onPress={onMarkAllRead} style={styles.markBtn}>
                <Text style={{ color: theme.goldt, fontSize: 12.5, fontWeight: '600' }}>Mark all read</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: theme.card2, borderColor: theme.line }]}
              >
                <X size={16} color={theme.ink} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.list}>
            {items.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.item,
                  {
                    backgroundColor: item.unread ? theme.card2 : 'transparent',
                    borderBottomColor: theme.line,
                  },
                ]}
              >
                <View style={[styles.iconBox, { backgroundColor: theme.bg2 }]}>
                  {renderIcon(item.icon)}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.itemTop}>
                    <Text style={[styles.itemTitle, { color: theme.ink }]}>{item.title}</Text>
                    {item.unread && <View style={[styles.dot, { backgroundColor: theme.gold }]} />}
                  </View>
                  <Text style={[styles.itemBody, { color: theme.ink2 }]}>{item.body}</Text>
                  <Text style={[styles.itemTime, { color: theme.mute }]}>{timeAgo(item.createdAt)}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    maxHeight: '80%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 18,
    borderBottomWidth: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    padding: 14,
    gap: 8,
  },
  item: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderBottomWidth: 1,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  itemBody: {
    fontSize: 12.5,
    marginTop: 3,
    lineHeight: 18,
  },
  itemTime: {
    fontSize: 11,
    marginTop: 5,
  },
});
