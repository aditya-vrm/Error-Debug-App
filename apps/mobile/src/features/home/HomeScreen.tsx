import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../app/navigation/types';
import { useTheme } from '../../app/providers/ThemeProvider';
import { Button } from '../../components/common/Button';
import { AnalysisResult } from '../../domain/types';
import { AnalysisRepository } from '../../database/AnalysisRepository';
import { DocumentReaderService } from '../../services/file-import/documentReader';
import { Spacing, BorderRadius } from '../../theme';
import {
  extractErrorHeadline,
  formatLocation,
  formatTimeAgo,
} from '../../utils/formatters';

const QUICK_SAMPLES = [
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
    label: 'Connection Refused',
    lang: 'network' as const,
    text: `FetchError: request to http://localhost:8080/api/v1/auth failed, reason: connect ECONNREFUSED 127.0.0.1:8080
    at ClientRequest.<anonymous> (node_modules/node-fetch/lib/index.js:1491:11)`,
  },
  {
    label: 'Async Rejection',
    lang: 'javascript' as const,
    text: `UnhandledPromiseRejection: This error originated either by throwing inside of an async function without a catch block
    at fetchUserProfile (src/api/client.ts:89:11)`,
  },
  {
    label: 'CORS Error',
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
      const items = await AnalysisRepository.getInstance().list(undefined, 5);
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
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
      >
        {/* Clean App Header */}
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={[styles.brandMark, { backgroundColor: colors.primary }]} />
            <View>
              <Text style={[styles.appTitle, { color: colors.text }]}>DevTrace</Text>
              <Text style={[styles.appSubtitle, { color: colors.textSecondary }]}>
                Offline Root Cause & Solution Predictor
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.offlinePill,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.surfaceBorder,
              },
            ]}
          >
            <View style={[styles.offlineDot, { backgroundColor: colors.tertiary }]} />
            <Text style={[styles.offlineText, { color: colors.tertiary }]}>Offline</Text>
          </View>
        </View>

        {/* Primary Action Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.surfaceBorder,
            },
          ]}
        >
          <Text style={[styles.heroTitle, { color: colors.text }]}>
            Diagnose an Error
          </Text>
          <Text style={[styles.heroDesc, { color: colors.textSecondary }]}>
            Paste a stack trace or import a log file to identify the root cause and get a step-by-step fix.
          </Text>

          <View style={styles.actionRow}>
            <Button
              title="Paste Error"
              icon={<Ionicons name="clipboard-outline" size={17} color="#141413" />}
              onPress={() => navigation.navigate('ErrorInput')}
              size="md"
              style={styles.actionBtn}
            />
            <Button
              title="Import .log"
              variant="secondary"
              icon={<Ionicons name="document-text-outline" size={17} color={colors.text} />}
              onPress={handleImportLog}
              size="md"
              style={styles.actionBtn}
            />
          </View>
        </View>

        {/* Quick Examples */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Try Sample Errors
          </Text>
        </View>

        <View style={styles.samplesGrid}>
          {QUICK_SAMPLES.map((s, idx) => (
            <TouchableOpacity
              key={idx}
              activeOpacity={0.75}
              onPress={() =>
                navigation.navigate('ErrorInput', {
                  initialText: s.text,
                  language: s.lang,
                })
              }
              style={[
                styles.sampleChip,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <Text style={[styles.sampleText, { color: colors.text }]}>{s.label}</Text>
              <Ionicons name="arrow-forward" size={12} color={colors.primary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Recent Analyses */}
        <View style={[styles.sectionHeader, { marginTop: Spacing.lg }]}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Recent Analyses
          </Text>
          {recentAnalyses.length > 0 && (
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HistoryTab' } as any)}
            >
              <Text style={[styles.seeAllText, { color: colors.primary }]}>View All</Text>
            </TouchableOpacity>
          )}
        </View>

        {recentAnalyses.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.surfaceBorder,
              },
            ]}
          >
            <Ionicons name="checkmark-done-circle-outline" size={24} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              No saved analyses yet. Paste an error above to begin.
            </Text>
          </View>
        ) : (
          recentAnalyses.map((item) => {
            const headline =
              item.headline || extractErrorHeadline(item.parsedInfo, item.candidates[0]?.title);
            const locationStr = formatLocation(item.parsedInfo.rootFile, item.parsedInfo.rootLine);
            const firstFix =
              item.candidates[0]?.solutionSteps?.[0]?.title ||
              item.candidates[0]?.suggestedRemedies?.[0]?.title ||
              item.candidates[0]?.title;

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.75}
                onPress={() => navigation.navigate('AnalysisResult', { result: item })}
                style={[
                  styles.recentCard,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.surfaceBorder,
                  },
                ]}
              >
                <View style={styles.recentTop}>
                  <Text style={[styles.recentCategory, { color: colors.primary }]} numberOfLines={1}>
                    {item.category}
                  </Text>
                  <Text style={[styles.recentTime, { color: colors.textMuted }]}>
                    {formatTimeAgo(item.createdAt)}
                  </Text>
                </View>

                <Text style={[styles.recentHeadline, { color: colors.text }]} numberOfLines={1}>
                  {headline}
                </Text>

                <View style={styles.recentBottom}>
                  <Text style={[styles.recentMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                    {locationStr ? `${locationStr} • ` : ''}
                    Fix: {firstFix}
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    paddingTop: Spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 10,
    height: 28,
    borderRadius: 3,
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  appSubtitle: {
    fontSize: 12,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  offlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  offlineText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  heroDesc: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: Spacing.md,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  seeAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  samplesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  sampleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  recentCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  recentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  recentCategory: {
    fontSize: 11,
    fontWeight: '700',
  },
  recentTime: {
    fontSize: 11,
  },
  recentHeadline: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  recentBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  recentMeta: {
    fontSize: 12,
    flex: 1,
  },
});
