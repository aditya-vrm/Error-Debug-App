import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Switch,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { AnalysisRepository } from '../../../database/AnalysisRepository';
import { DIAGNOSTIC_RULES, KNOWLEDGE_BASE_VERSION } from '../../../services/knowledge/knowledgeBase';
import { SettingsService, EngineMode } from '../../../services/settings/settingsService';
import { Spacing, BorderRadius } from '../../../theme';

export const SettingsScreen: React.FC = () => {
  const { colors, themeMode, setThemeMode } = useTheme();
  const initial = SettingsService.getSettings();

  const [engineMode, setEngineMode] = useState<EngineMode>(initial.engineMode);
  const [autoRedact, setAutoRedact] = useState<boolean>(initial.autoRedact);
  const [savedCount, setSavedCount] = useState<number>(0);

  const loadStats = useCallback(async () => {
    try {
      const records = await AnalysisRepository.getInstance().list(undefined, 200);
      setSavedCount(records.length);
    } catch {
      setSavedCount(0);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats])
  );

  const handleEngineModeChange = (mode: EngineMode) => {
    setEngineMode(mode);
    SettingsService.updateSettings({ engineMode: mode });
  };

  const handleAutoRedactToggle = (val: boolean) => {
    setAutoRedact(val);
    SettingsService.updateSettings({ autoRedact: val });
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Clear History',
      'Permanently delete all saved error analyses from this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await AnalysisRepository.getInstance().clearAll();
            setSavedCount(0);
            Alert.alert('Cleared', 'All saved analyses have been deleted.');
          },
        },
      ]
    );
  };

  const handleExportLogs = async () => {
    try {
      const records = await AnalysisRepository.getInstance().list(undefined, 200);
      if (records.length === 0) {
        Alert.alert('Nothing to Export', 'No saved analyses found on device.');
        return;
      }
      await Share.share({
        title: 'DevTrace Analysis Export',
        message: JSON.stringify(records, null, 2),
      });
    } catch {
      Alert.alert('Export Failed', 'Unable to export saved records.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.screenTitle, { color: colors.text }]}>Settings</Text>

        {/* Appearance */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Appearance</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
          <View style={[styles.segmentedTrack, { backgroundColor: colors.surfaceContainerLowest }]}>
            {[
              { id: 'dark', label: 'Dark' },
              { id: 'light', label: 'Light' },
              { id: 'system', label: 'System' },
            ].map((t) => {
              const isSelected = themeMode === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  activeOpacity={0.75}
                  onPress={() => setThemeMode(t.id as any)}
                  style={[
                    styles.segmentBtn,
                    isSelected && {
                      backgroundColor: colors.surfaceContainerHigh,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: isSelected ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Engine & Privacy */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Diagnostic Engine</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>Prediction Mode</Text>
          <View style={[styles.segmentedTrack, { backgroundColor: colors.surfaceContainerLowest, marginBottom: Spacing.md }]}>
            {[
              { id: 'hybrid' as const, label: 'Hybrid' },
              { id: 'rules' as const, label: 'Rules' },
              { id: 'ml' as const, label: 'ML Only' },
            ].map((m) => {
              const isSelected = engineMode === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  activeOpacity={0.75}
                  onPress={() => handleEngineModeChange(m.id)}
                  style={[
                    styles.segmentBtn,
                    isSelected && { backgroundColor: colors.surfaceContainerHigh },
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: isSelected ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={[styles.rowBetween, { borderTopColor: colors.surfaceBorder, borderTopWidth: 1, paddingTop: Spacing.sm }]}>
            <View style={styles.rowTextGroup}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Hide Secrets Automatically</Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                Mask API keys, passwords, and tokens before saving
              </Text>
            </View>
            <Switch
              value={autoRedact}
              onValueChange={handleAutoRedactToggle}
              trackColor={{ false: colors.surfaceContainerHigh, true: colors.primary }}
              thumbColor={autoRedact ? '#141413' : colors.textSecondary}
            />
          </View>
        </View>

        {/* Local Storage */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Local Storage</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
          <View style={styles.statsRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>Saved Analyses</Text>
            <Text style={[styles.statsCount, { color: colors.primary }]}>{savedCount} records</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleExportLogs}
            style={[styles.actionBtn, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}
          >
            <View style={styles.actionLeft}>
              <Ionicons name="share-outline" size={16} color={colors.text} />
              <Text style={[styles.actionText, { color: colors.text }]}>Export Saved History (JSON)</Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleClearHistory}
            style={[styles.actionBtn, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}
          >
            <View style={styles.actionLeft}>
              <Ionicons name="trash-outline" size={16} color={colors.critical} />
              <Text style={[styles.actionText, { color: colors.critical }]}>Clear All History</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* About */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>About Engine</Text>
        <View style={[styles.card, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.aboutText, { color: colors.textSecondary }]}>
            Knowledge Base v{KNOWLEDGE_BASE_VERSION} • {DIAGNOSTIC_RULES.length} Bug Categories
          </Text>
          <Text style={[styles.aboutSub, { color: colors.textMuted }]}>
            100% offline processing on device using deterministic rules and TF-IDF Naive Bayes ML. No data leaves your phone.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: Spacing.lg,
    paddingTop: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: BorderRadius.sm,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  rowTextGroup: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  statsCount: {
    fontSize: 13,
    fontWeight: '700',
  },
  actionBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginTop: Spacing.xs,
  },
  actionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
  },
  aboutText: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  aboutSub: {
    fontSize: 12,
    lineHeight: 18,
  },
});
