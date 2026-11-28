import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../app/navigation/types';
import { useTheme } from '../../app/providers/ThemeProvider';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Badge } from '../../components/common/Badge';
import { AnalysisResult } from '../../domain/types';
import { AnalysisRepository } from '../../database/AnalysisRepository';
import { DocumentReaderService } from '../../services/file-import/documentReader';
import { Spacing, Typography, BorderRadius } from '../../theme';
import {
  extractErrorHeadline,
  formatLocation,
  formatTimeAgo,
} from '../../utils/formatters';

const SAMPLES = [
  {
    label: 'JS TypeError',
    lang: 'javascript' as const,
    text: `TypeError: Cannot read properties of undefined (reading 'map')
    at UserList (src/components/UserList.tsx:42:15)
    at renderWithHooks (node_modules/react-dom/cjs/react-dom.development.js:14985:18)`,
  },
  {
    label: 'Python NoneType',
    lang: 'python' as const,
    text: `Traceback (most recent call last):
  File "/app/services/auth_service.py", line 64, in verify_token
    payload = jwt_decode(token)
AttributeError: 'NoneType' object has no attribute 'get_formatted_name'`,
  },
  {
    label: 'Network Refused',
    lang: 'network' as const,
    text: `FetchError: request to http://localhost:8080/api/v1/auth failed, reason: connect ECONNREFUSED 127.0.0.1:8080
    at ClientRequest.<anonymous> (node_modules/node-fetch/lib/index.js:1491:11)`,
  },
  {
    label: 'Promise Rejection',
    lang: 'javascript' as const,
    text: `UnhandledPromiseRejection: This error originated either by throwing inside of an async function without a catch block
    at fetchUserProfile (src/api/client.ts:89:11)`,
  },
  {
    label: 'CORS Blocked',
    lang: 'network' as const,
    text: `Access to fetch at 'https://api.service.internal/v1/data' from origin 'http://localhost:3000' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present.`,
  },
  {
    label: 'JSON Syntax',
    lang: 'javascript' as const,
    text: `SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid JSON
    at JSON.parse (<anonymous>)`,
  },
];

export const HomeScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [recentAnalyses, setRecentAnalyses] = useState<AnalysisResult[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const items = await AnalysisRepository.getInstance().list(undefined, 6);
      setRecentAnalyses(items);
    } catch (err) {
      console.warn('Failed to load recent history:', err);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadHistory();
    }, [loadHistory])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const handleImportLog = async () => {
    try {
      const file = await DocumentReaderService.pickAndReadLogFile();
      if (file) {
        navigation.navigate('ErrorInput', { initialText: file.content });
      }
    } catch (err: any) {
      alert(err.message || 'Failed to read log file');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Top Hardware Telemetry Header */}
        <View style={styles.topTelemetryHeader}>
          <View style={styles.brandRow}>
            <View style={[styles.brandSquare, { backgroundColor: colors.primary }]} />
            <Text style={[styles.brandTitle, { color: colors.text }]}>DEVTRACE</Text>
            <Text style={[styles.brandDivider, { color: colors.surfaceBorder }]}>/</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>TRACE INPUT</Text>
          </View>
          <TouchableOpacity
            style={[styles.settingsKeycap, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}
            onPress={() => navigation.navigate('MainTabs', { screen: 'SettingsTab' } as any)}
          >
            <Ionicons name="hardware-chip-outline" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Mechanical Status Strip */}
        <View style={styles.statusStrip}>
          <View style={styles.statusLeft}>
            <View style={[styles.pulseDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.statusText, { color: colors.textSecondary }]}>
              CORE_ENGINE // READY (HYBRID)
            </Text>
          </View>
          <View style={[styles.statusRight, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}>
            <Text style={[styles.metricLabel, { color: colors.textMuted }]}>MEM:</Text>
            <Text style={[styles.metricVal, { color: colors.text }]}>18.4MB</Text>
            <Text style={[styles.metricLabel, { color: colors.textMuted, marginLeft: 6 }]}>PORT:</Text>
            <Text style={[styles.metricPort, { color: colors.tertiary }]}>9100</Text>
          </View>
        </View>

        {/* Hero 3D Recessed Diagnostic Bay */}
        <View
          style={[
            styles.diagnosticBay,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: colors.surfaceBorder,
            },
          ]}
        >
          {/* Bay Header Telemetry */}
          <View style={styles.bayHeader}>
            <Text style={[styles.bayLabel, { color: colors.textSecondary }]}>
              INPUT_WELL // STACK_INSPECTOR
            </Text>
            <View style={styles.bayBars}>
              <View style={[styles.barItem, { backgroundColor: colors.surfaceBorder }]} />
              <View style={[styles.barItem, { backgroundColor: colors.surfaceBorder }]} />
              <View style={[styles.barItem, { backgroundColor: colors.primary }]} />
            </View>
          </View>

          {/* Stack Layer Visual Representation */}
          <View style={styles.stackCenterGraphic}>
            {/* Layer 01: Python Frame */}
            <View
              style={[
                styles.isoLayerBase,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <View style={styles.layerLeft}>
                <View style={[styles.miniDot, { backgroundColor: colors.tertiary }]} />
                <Text style={[styles.layerCode, { color: colors.textMuted }]}>PY_FRAME // 01</Text>
              </View>
              <Text style={[styles.layerSub, { color: colors.textMuted }]}>sys.fault</Text>
            </View>

            {/* Layer 02: TypeScript Call */}
            <View
              style={[
                styles.isoLayerMid,
                {
                  backgroundColor: colors.surfaceVariant,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <View style={styles.layerLeft}>
                <View style={[styles.miniDot, { backgroundColor: colors.primary }]} />
                <Text style={[styles.layerCode, { color: colors.textSecondary }]}>TS_CALL // 02</Text>
              </View>
              <Text style={[styles.layerSub, { color: colors.textSecondary }]}>async handler</Text>
            </View>

            {/* Layer 03: JavaScript Event (Active Highlight) */}
            <View
              style={[
                styles.isoLayerTop,
                {
                  backgroundColor: colors.surfaceContainerHigh,
                  borderColor: colors.primary,
                },
              ]}
            >
              <View style={styles.layerLeft}>
                <Ionicons name="terminal-outline" size={14} color={colors.primary} />
                <Text style={[styles.layerCodeBold, { color: colors.text }]}>JS_EVENT // 03</Text>
              </View>
              <View style={styles.layerBadgeRight}>
                <Text style={[styles.layerBadgeText, { color: colors.primary, backgroundColor: colors.surfaceContainerLowest }]}>
                  uncaught
                </Text>
              </View>
            </View>

            <Text style={[styles.dropPrompt, { color: colors.textMuted }]}>
              DROP RAW TRACE OR BUFFER STREAM
            </Text>
          </View>

          {/* Tactile Keycap Action Buttons */}
          <View style={styles.keycapActionRow}>
            <Button
              title="PASTE TRACE"
              icon={<Ionicons name="clipboard-outline" size={17} color="#141413" />}
              onPress={() => navigation.navigate('ErrorInput')}
              size="md"
              style={styles.keycapPrimary}
            />
            <Button
              title="IMPORT .LOG"
              variant="secondary"
              icon={<Ionicons name="cloud-upload-outline" size={17} color={colors.text} />}
              onPress={handleImportLog}
              size="md"
              style={styles.keycapSecondary}
            />
          </View>
        </View>

        {/* Quick Testing Samples */}
        <View style={styles.samplesHeader}>
          <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
            TEST SIGNATURES
          </Text>
          <Text style={[styles.sectionCount, { color: colors.textMuted }]}>
            6 PRESETS
          </Text>
        </View>

        <View style={styles.samplesGrid}>
          {SAMPLES.map((s, idx) => (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.7}
              onPress={() =>
                navigation.navigate('ErrorInput', {
                  initialText: s.text,
                  language: s.lang,
                })
              }
              style={[
                styles.sampleKeycap,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <View style={[styles.sampleKeyDot, { backgroundColor: idx % 2 === 0 ? colors.primary : colors.tertiary }]} />
              <Text style={[styles.sampleText, { color: colors.text }]}>
                {s.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Local SQLite History Section */}
        <View style={styles.historySectionHeader}>
          <View style={styles.historyHeaderLeft}>
            <Ionicons name="server-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
              LOCAL SQLITE HISTORY
            </Text>
          </View>
          <Text style={[styles.recordBadge, { backgroundColor: colors.surfaceContainer, color: colors.textMuted }]}>
            {recentAnalyses.length} RECORDS
          </Text>
        </View>

        {recentAnalyses.length === 0 ? (
          <View style={[styles.emptyBay, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            <Ionicons name="file-tray-outline" size={24} color={colors.textMuted} />
            <Text style={[styles.emptyBayText, { color: colors.textMuted }]}>
              NO TRACE CACHED IN SQLITE
            </Text>
          </View>
        ) : (
          recentAnalyses.map((item, idx) => {
            const headline = item.headline || extractErrorHeadline(item.parsedInfo, item.candidates[0]?.title);
            const locationStr = formatLocation(item.parsedInfo.rootFile, item.parsedInfo.rootLine);
            const shortId = `#${item.id.slice(-4).toUpperCase()}`;

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('AnalysisResult', { result: item })}
                style={[
                  styles.historyRecordRow,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.surfaceBorder,
                  },
                ]}
              >
                <View style={styles.recordLeftArea}>
                  <View
                    style={[
                      styles.recordStatusDot,
                      {
                        backgroundColor: idx === 0 ? colors.primary : colors.surfaceBorder,
                      },
                    ]}
                  />
                  <View style={styles.recordTextArea}>
                    <Text style={[styles.recordType, { color: colors.text }]} numberOfLines={1}>
                      {item.parsedInfo.exceptionType || 'FatalError'}
                    </Text>
                    <Text style={[styles.recordDot, { color: colors.textMuted }]}>•</Text>
                    <Text style={[styles.recordFile, { color: colors.textSecondary }]} numberOfLines={1}>
                      {locationStr || item.category}
                    </Text>
                    <Text style={[styles.recordDot, { color: colors.textMuted }]}>•</Text>
                    <Text style={[styles.recordTime, { color: colors.textMuted }]}>
                      {formatTimeAgo(item.createdAt)}
                    </Text>
                  </View>
                </View>

                <View style={styles.recordRightArea}>
                  <Text style={[styles.recordHash, { color: colors.textMuted }]}>
                    {shortId}
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                </View>
              </TouchableOpacity>
            );
          })
        )}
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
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
  settingsKeycap: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  statusRight: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  metricVal: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 3,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  metricPort: {
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 3,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  diagnosticBay: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  bayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  bayLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  bayBars: {
    flexDirection: 'row',
    gap: 4,
  },
  barItem: {
    width: 4,
    height: 12,
    borderRadius: 1,
  },
  stackCenterGraphic: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  isoLayerBase: {
    width: '85%',
    height: 38,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    marginBottom: -10,
    opacity: 0.7,
  },
  isoLayerMid: {
    width: '92%',
    height: 40,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    marginBottom: -10,
    opacity: 0.9,
  },
  isoLayerTop: {
    width: '98%',
    height: 44,
    borderRadius: BorderRadius.sm,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  layerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  layerCode: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  layerCodeBold: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  layerSub: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  layerBadgeRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  layerBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  dropPrompt: {
    fontSize: 11,
    letterSpacing: 0.8,
    marginTop: 4,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  keycapActionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  keycapPrimary: {
    flex: 1,
  },
  keycapSecondary: {
    flex: 1,
  },
  samplesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  sectionCount: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  samplesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  sampleKeycap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  sampleKeyDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  sampleText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  historySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  historyHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recordBadge: {
    fontSize: 10,
    fontWeight: '600',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.sm,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  emptyBay: {
    padding: Spacing.xl,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  emptyBayText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  historyRecordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.xs,
  },
  recordLeftArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  recordStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  recordTextArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  recordType: {
    fontSize: 13,
    fontWeight: '700',
  },
  recordDot: {
    fontSize: 12,
  },
  recordFile: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  recordTime: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  recordRightArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 6,
  },
  recordHash: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});
