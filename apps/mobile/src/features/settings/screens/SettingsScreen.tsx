import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { Button } from '../../../components/common/Button';
import { AnalysisRepository } from '../../../database/AnalysisRepository';
import { ENGINE_VERSION } from '../../../services/diagnostics/diagnosticEngine';
import { DIAGNOSTIC_RULES, KNOWLEDGE_BASE_VERSION } from '../../../services/knowledge/knowledgeBase';
import { Spacing, Typography, BorderRadius } from '../../../theme';

export const SettingsScreen: React.FC = () => {
  const { colors, themeMode, setThemeMode } = useTheme();

  // Local state for interactive Braun-Linear hardware settings
  const [engineMode, setEngineMode] = useState<'hybrid' | 'rules' | 'ml'>('hybrid');
  const [threshold, setThreshold] = useState(75);
  const [maskTokens, setMaskTokens] = useState(true);
  const [maskEnv, setMaskEnv] = useState(true);
  const [maskPaths, setMaskPaths] = useState(true);

  const handleClearHistory = () => {
    Alert.alert(
      'Purge SQLite History',
      'Permanently delete all saved analyses and traces from your local device database?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'PURGE ALL',
          style: 'destructive',
          onPress: async () => {
            await AnalysisRepository.getInstance().clearAll();
            Alert.alert('Purged', 'Local SQLite history database has been purged.');
          },
        },
      ]
    );
  };

  const handleExportLogs = async () => {
    try {
      const records = await AnalysisRepository.getInstance().list();
      Alert.alert(
        'Export Logs',
        `Ready to export ${records.length} analysis records in structured JSON format.`
      );
    } catch {
      Alert.alert('Export Failed', 'Unable to retrieve SQLite records.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Telemetry Header */}
        <View style={styles.topTelemetryHeader}>
          <View style={styles.brandRow}>
            <View style={[styles.brandSquare, { backgroundColor: colors.primary }]} />
            <Text style={[styles.brandTitle, { color: colors.text }]}>DEVTRACE</Text>
            <Text style={[styles.brandDivider, { color: colors.surfaceBorder }]}>/</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>ENGINE SETTINGS</Text>
          </View>
        </View>

        {/* SECTION 1: REDACTION RULES */}
        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
              REDACTION RULES
            </Text>
            <Text style={[styles.sectionTag, { color: colors.primary }]}>
              SYS_AUTO_MASK
            </Text>
          </View>

          <View style={[styles.hardwareTray, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            {/* Toggle 1: API Keys & Tokens */}
            <View style={[styles.toggleRow, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}>
              <View style={styles.toggleTextGroup}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>API Keys & Tokens</Text>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>Bearer, OAuth, JWT, sk_live</Text>
              </View>
              <Switch
                value={maskTokens}
                onValueChange={setMaskTokens}
                trackColor={{ false: colors.surfaceContainerHigh, true: colors.primary }}
                thumbColor={maskTokens ? '#141413' : colors.textSecondary}
              />
            </View>

            {/* Toggle 2: Environment Variables */}
            <View style={[styles.toggleRow, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}>
              <View style={styles.toggleTextGroup}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>Environment Variables</Text>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>AWS_*, DATABASE_URL, *_SECRET</Text>
              </View>
              <Switch
                value={maskEnv}
                onValueChange={setMaskEnv}
                trackColor={{ false: colors.surfaceContainerHigh, true: colors.primary }}
                thumbColor={maskEnv ? '#141413' : colors.textSecondary}
              />
            </View>

            {/* Toggle 3: IP & Machine File Paths */}
            <View style={[styles.toggleRow, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}>
              <View style={styles.toggleTextGroup}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>IP & User Machine Paths</Text>
                <Text style={[styles.toggleDesc, { color: colors.textSecondary }]}>IPv4/v6, /Users/* home prefixes</Text>
              </View>
              <Switch
                value={maskPaths}
                onValueChange={setMaskPaths}
                trackColor={{ false: colors.surfaceContainerHigh, true: colors.primary }}
                thumbColor={maskPaths ? '#141413' : colors.textSecondary}
              />
            </View>
          </View>
        </View>

        {/* SECTION 2: ENGINE CONFIGURATION */}
        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
              ENGINE CONFIGURATION
            </Text>
            <Text style={[styles.sectionTag, { color: colors.tertiary }]}>
              MOD_HEURISTIC
            </Text>
          </View>

          <View style={[styles.hardwareTray, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            {/* Segmented Control */}
            <View style={[styles.segmentedTrack, { backgroundColor: colors.surfaceContainerLowest }]}>
              {(['hybrid', 'rules', 'ml'] as const).map((mode) => {
                const isSelected = engineMode === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    activeOpacity={0.7}
                    onPress={() => setEngineMode(mode)}
                    style={[
                      styles.segmentBtn,
                      isSelected && {
                        backgroundColor: colors.surfaceContainerHigh,
                        borderColor: colors.surfaceBorder,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: isSelected ? colors.primary : colors.textSecondary },
                      ]}
                    >
                      {mode.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Confidence Slider / Gauge */}
            <View style={styles.potentiometerBox}>
              <View style={styles.potentiometerHeader}>
                <Text style={[styles.potentiometerTitle, { color: colors.text }]}>
                  Confidence Calibration Threshold
                </Text>
                <Text style={[styles.potentiometerVal, { color: colors.primary }]}>
                  {threshold}%
                </Text>
              </View>

              <View style={[styles.gaugeTrack, { backgroundColor: colors.surfaceContainerLowest }]}>
                <View
                  style={[
                    styles.gaugeFill,
                    {
                      width: `${threshold}%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>

              {/* Tick Notches (Dieter Rams look) */}
              <View style={styles.notchRow}>
                {[50, 60, 70, 75, 80, 90, 95].map((val) => (
                  <TouchableOpacity
                    key={val}
                    onPress={() => setThreshold(val)}
                    style={styles.notchTouch}
                  >
                    <View
                      style={[
                        styles.notchLine,
                        {
                          backgroundColor: threshold >= val ? colors.primary : colors.surfaceBorder,
                          height: val === 75 ? 8 : 5,
                        },
                      ]}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Version Telemetry */}
            <View style={[styles.versionStrip, { borderTopColor: colors.surfaceBorder }]}>
              <Text style={[styles.versionLabel, { color: colors.textMuted }]}>
                KNOWLEDGE BASE: v{KNOWLEDGE_BASE_VERSION} ({DIAGNOSTIC_RULES.length} BUG FAMILIES)
              </Text>
              <Text style={[styles.versionLabel, { color: colors.tertiary }]}>
                ML: ON-DEVICE TF-IDF NB
              </Text>
            </View>
          </View>
        </View>

        {/* SECTION 3: STORAGE (SQLite) */}
        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
              STORAGE (SQLITE)
            </Text>
            <Text style={[styles.sectionTag, { color: colors.textSecondary }]}>
              WAL_MODE
            </Text>
          </View>

          <View style={[styles.hardwareTray, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            <View style={styles.storageMeter}>
              <View style={styles.storageHeader}>
                <Text style={[styles.storageLabel, { color: colors.textSecondary }]}>
                  ALLOCATED_SPACE
                </Text>
                <Text style={[styles.storageValue, { color: colors.text }]}>
                  14.2 MB / 128 MB
                </Text>
              </View>
              <View style={[styles.storageTrack, { backgroundColor: colors.surfaceContainerLowest }]}>
                <View style={[styles.storageFill, { width: '11%', backgroundColor: colors.secondary }]} />
              </View>
            </View>

            {/* Export Action */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleExportLogs}
              style={[styles.actionRowBtn, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}
            >
              <View style={styles.actionRowLeft}>
                <Ionicons name="download-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.actionRowText, { color: colors.text }]}>Export Logs</Text>
              </View>
              <Text style={[styles.actionFormat, { color: colors.textSecondary, backgroundColor: colors.surfaceContainer }]}>
                .JSON
              </Text>
            </TouchableOpacity>

            {/* Purge Action */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleClearHistory}
              style={[styles.actionRowBtn, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}
            >
              <View style={styles.actionRowLeft}>
                <Ionicons name="trash-outline" size={16} color={colors.critical} />
                <Text style={[styles.actionRowText, { color: colors.critical }]}>Purge History</Text>
              </View>
              <Text style={[styles.actionFormat, { color: colors.critical, backgroundColor: colors.surfaceContainer }]}>
                PURGE
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* SECTION 4: APPEARANCE */}
        <View style={styles.sectionGroup}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
              APPEARANCE
            </Text>
            <Text style={[styles.sectionTag, { color: colors.textSecondary }]}>
              THEME_SPEC
            </Text>
          </View>

          <View style={[styles.hardwareTray, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            <View style={[styles.segmentedTrack, { backgroundColor: colors.surfaceContainerLowest }]}>
              {[
                { id: 'dark', label: 'WARM CHARCOAL' },
                { id: 'light', label: 'PRECISION LIGHT' },
                { id: 'system', label: 'SYSTEM' },
              ].map((t) => {
                const isSelected = themeMode === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    activeOpacity={0.7}
                    onPress={() => setThemeMode(t.id as any)}
                    style={[
                      styles.segmentBtn,
                      isSelected && {
                        backgroundColor: colors.surfaceContainerHigh,
                        borderColor: colors.surfaceBorder,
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
  topTelemetryHeader: {
    marginBottom: Spacing.md,
    paddingTop: Spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandSquare: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  brandTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  brandDivider: {
    fontSize: 13,
    fontWeight: '300',
  },
  brandSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  sectionGroup: {
    marginBottom: Spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  sectionTag: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  hardwareTray: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.sm,
    gap: Spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  toggleTextGroup: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  toggleTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  toggleDesc: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  segmentedTrack: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: BorderRadius.sm,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  potentiometerBox: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.xs,
  },
  potentiometerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  potentiometerTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  potentiometerVal: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  gaugeTrack: {
    height: 7,
    borderRadius: 3,
    overflow: 'hidden',
  },
  gaugeFill: {
    height: '100%',
    borderRadius: 3,
  },
  notchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: 6,
  },
  notchTouch: {
    padding: 4,
    alignItems: 'center',
  },
  notchLine: {
    width: 2,
    borderRadius: 1,
  },
  versionStrip: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  versionLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.4,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  storageMeter: {
    padding: Spacing.xs,
    marginBottom: 4,
  },
  storageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  storageLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  storageValue: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  storageTrack: {
    height: 5,
    borderRadius: 2,
    overflow: 'hidden',
  },
  storageFill: {
    height: '100%',
    borderRadius: 2,
  },
  actionRowBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  actionRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionRowText: {
    fontSize: 13,
    fontWeight: '600',
  },
  actionFormat: {
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 3,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});
