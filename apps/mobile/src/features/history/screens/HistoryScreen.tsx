import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../../app/navigation/types';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { AnalysisResult, ProgrammingLanguage } from '../../../domain/types';
import { AnalysisRepository } from '../../../database/AnalysisRepository';
import { Spacing, BorderRadius } from '../../../theme';
import {
  extractErrorHeadline,
  formatLocation,
  formatTimeAgo,
} from '../../../utils/formatters';

export const HistoryScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'javascript' | 'python' | 'network' | 'favorites'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    try {
      const items = await AnalysisRepository.getInstance().list({
        searchQuery: searchQuery.trim() || undefined,
        language:
          selectedFilter === 'javascript' || selectedFilter === 'python' || selectedFilter === 'network'
            ? (selectedFilter as ProgrammingLanguage)
            : undefined,
        isFavorite: selectedFilter === 'favorites' ? true : undefined,
      });
      setHistory(items);
    } catch (err) {
      console.warn('Failed to fetch history:', err);
    }
  }, [searchQuery, selectedFilter]);

  useFocusEffect(
    useCallback(() => {
      fetchHistory();
    }, [fetchHistory])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchHistory();
    setRefreshing(false);
  };

  const handleToggleFavorite = async (id: string, currentStatus?: boolean) => {
    try {
      await AnalysisRepository.getInstance().toggleFavorite(id, !currentStatus);
      await fetchHistory();
    } catch (err) {
      console.warn('Failed to toggle favorite:', err);
    }
  };

  const handleDeleteItem = (id: string) => {
    Alert.alert(
      'PURGE FAULT RECORD',
      'Remove this diagnostic analysis trace from local SQLite storage?',
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'PURGE',
          style: 'destructive',
          onPress: async () => {
            await AnalysisRepository.getInstance().delete(id);
            await fetchHistory();
          },
        },
      ]
    );
  };

  const handleClearAll = () => {
    Alert.alert(
      'PURGE ALL TRACES',
      'This will permanently delete all persisted SQLite crash telemetry records from this device.',
      [
        { text: 'CANCEL', style: 'cancel' },
        {
          text: 'PURGE ALL',
          style: 'destructive',
          onPress: async () => {
            await AnalysisRepository.getInstance().clearAll();
            await fetchHistory();
          },
        },
      ]
    );
  };

  const getAccentColor = (category: string) => {
    if (
      category.includes('Runtime') ||
      category.includes('Type') ||
      category.includes('Memory') ||
      category.includes('Syntax')
    ) {
      return colors.critical;
    }
    if (
      category.includes('Network') ||
      category.includes('Gateway') ||
      category.includes('Auth') ||
      category.includes('CORS')
    ) {
      return colors.warning;
    }
    return colors.primary;
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {/* Hardware Status Strip */}
        <View style={styles.topTelemetryHeader}>
          <View style={styles.brandRow}>
            <View style={[styles.brandSquare, { backgroundColor: colors.primary }]} />
            <Text style={[styles.brandTitle, { color: colors.text }]}>DEVTRACE</Text>
            <Text style={[styles.brandDivider, { color: colors.textMuted }]}>//</Text>
            <Text style={[styles.brandSubtitle, { color: colors.textSecondary }]}>
              SQLITE_ARCHIVE
            </Text>
          </View>
          {history.length > 0 && (
            <TouchableOpacity
              onPress={handleClearAll}
              style={[
                styles.purgeBtn,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <Ionicons name="trash-outline" size={12} color={colors.critical} />
              <Text style={[styles.purgeBtnText, { color: colors.critical }]}>
                PURGE ALL
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Telemetry Status Strip */}
        <View style={styles.statusStrip}>
          <View style={styles.statusLeft}>
            <View style={[styles.pulseDot, { backgroundColor: colors.tertiary }]} />
            <Text style={[styles.statusMono, { color: colors.textSecondary }]}>
              RECORDS: {history.length}
            </Text>
            <Text style={[styles.statusDivider, { color: colors.textMuted }]}>|</Text>
            <Text style={[styles.statusMono, { color: colors.textMuted }]}>
              FILTER: {selectedFilter.toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.statusMono, { color: colors.tertiary }]}>
            OFFLINE
          </Text>
        </View>

        {/* Recessed Monospace Terminal Search Well */}
        <View
          style={[
            styles.terminalSearchWell,
            {
              backgroundColor: colors.surfaceContainerLowest,
              borderColor: searchQuery.length > 0 ? colors.primary : colors.surfaceBorder,
            },
          ]}
        >
          <Text style={[styles.terminalPrompt, { color: colors.primary }]}>&gt;_</Text>
          <TextInput
            placeholder="SEARCH TRACE, SYMBOL, OR STATUS..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={(val) => {
              setSearchQuery(val);
              fetchHistory();
            }}
            style={[styles.terminalInput, { color: colors.text }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={14} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Tactile Filter Keycaps */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
          style={styles.filterScrollView}
        >
          {[
            { id: 'all', label: 'ALL' },
            { id: 'javascript', label: 'JS/TS' },
            { id: 'python', label: 'PYTHON' },
            { id: 'network', label: 'NETWORK' },
            { id: 'favorites', label: 'STARRED' },
          ].map((f) => {
            const isSelected = selectedFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setSelectedFilter(f.id as any)}
                style={[
                  styles.filterKeycap,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surfaceContainer,
                    borderColor: isSelected ? colors.primary : colors.surfaceBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterKeycapText,
                    {
                      color: isSelected ? '#FFFFFF' : colors.textSecondary,
                      fontWeight: isSelected ? '700' : '600',
                    },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* History List or Monospace Empty State */}
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
        >
          {history.length === 0 ? (
            <View
              style={[
                styles.emptyContainer,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconWell,
                  {
                    backgroundColor: colors.surfaceContainerLowest,
                    borderColor: colors.surfaceBorder,
                  },
                ]}
              >
                <Ionicons name="terminal-outline" size={32} color={colors.textMuted} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                NO FAULT RECORDS STORED
              </Text>
              <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                {searchQuery
                  ? 'No persisted SQLite records match your search filter.'
                  : 'Diagnostic traces analyzed on this device will be indexed and stored here.'}
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('ErrorInput')}
                style={[styles.emptyActionBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="flash-outline" size={14} color="#FFFFFF" />
                <Text style={styles.emptyActionText}>INGEST NEW TRACE</Text>
              </TouchableOpacity>
            </View>
          ) : (
            history.map((item) => {
              const headline =
                item.headline ||
                extractErrorHeadline(item.parsedInfo, item.candidates[0]?.title);
              const locationStr = formatLocation(
                item.parsedInfo.rootFile,
                item.parsedInfo.rootLine
              );
              const topCandidate = item.candidates[0];
              const accentColor = getAccentColor(item.category);
              const shortId = item.id.substring(0, 6).toUpperCase();

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('AnalysisResult', { result: item })}
                  style={[
                    styles.historyCard,
                    {
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.surfaceBorder,
                    },
                  ]}
                >
                  {/* Left Accent Strip */}
                  <View style={[styles.cardAccentBar, { backgroundColor: accentColor }]} />

                  <View style={styles.cardMain}>
                    {/* Top Row: Badges, ID, Star & Purge */}
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.badgeCluster}>
                        <View
                          style={[
                            styles.microBadge,
                            {
                              backgroundColor: colors.surfaceContainerLowest,
                              borderColor: accentColor,
                            },
                          ]}
                        >
                          <Text style={[styles.microBadgeText, { color: accentColor }]}>
                            {item.category.toUpperCase()}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.microBadge,
                            {
                              backgroundColor: colors.surfaceContainerLowest,
                              borderColor: colors.surfaceBorder,
                            },
                          ]}
                        >
                          <Text style={[styles.microBadgeText, { color: colors.textSecondary }]}>
                            {item.language.toUpperCase()}
                          </Text>
                        </View>
                        <Text style={[styles.idChip, { color: colors.textMuted }]}>
                          #{shortId}
                        </Text>
                      </View>

                      <View style={styles.headerActions}>
                        <TouchableOpacity
                          onPress={() => handleToggleFavorite(item.id, item.isFavorite)}
                          style={styles.iconBtn}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons
                            name={item.isFavorite ? 'star' : 'star-outline'}
                            size={15}
                            color={item.isFavorite ? colors.warning : colors.textMuted}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteItem(item.id)}
                          style={styles.iconBtn}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Ionicons name="trash-outline" size={15} color={colors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    {/* Clean Error Headline */}
                    <Text style={[styles.headlineText, { color: colors.text }]} numberOfLines={2}>
                      {headline}
                    </Text>

                    {/* Clean Location Chip */}
                    {locationStr ? (
                      <View
                        style={[
                          styles.locationBox,
                          {
                            backgroundColor: colors.surfaceContainerLowest,
                            borderColor: colors.surfaceBorder,
                          },
                        ]}
                      >
                        <Text style={[styles.locationTag, { color: colors.primary }]}>
                          ERR_ORIGIN:
                        </Text>
                        <Text
                          style={[styles.locationValue, { color: colors.textSecondary }]}
                          numberOfLines={1}
                        >
                          {locationStr}
                        </Text>
                      </View>
                    ) : null}

                    {/* Top Root Cause Hypothesis */}
                    {topCandidate ? (
                      <Text
                        style={[styles.candidateTitle, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        CAUSE // {topCandidate.title}
                      </Text>
                    ) : null}

                    {/* Unresolvable Strategy Tag if present */}
                    {item.unresolvableStrategy && (
                      <View style={styles.resilienceTag}>
                        <Ionicons name="shield-checkmark-outline" size={11} color={colors.warning} />
                        <Text style={[styles.resilienceText, { color: colors.warning }]}>
                          RESILIENCE ADVICE ATTACHED
                        </Text>
                      </View>
                    )}

                    {/* Card Footer */}
                    <View
                      style={[
                        styles.cardFooter,
                        { borderTopColor: colors.surfaceBorder },
                      ]}
                    >
                      <Text style={[styles.footerDate, { color: colors.textMuted }]}>
                        {formatTimeAgo(item.createdAt)}
                      </Text>
                      <View style={styles.inspectRow}>
                        <Text style={[styles.inspectText, { color: colors.primary }]}>
                          INSPECT DIAGNOSIS
                        </Text>
                        <Ionicons name="arrow-forward" size={11} color={colors.primary} />
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    padding: Spacing.md,
  },
  topTelemetryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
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
  purgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  purgeBtnText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  statusStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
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
  statusMono: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  statusDivider: {
    fontSize: 10,
  },
  terminalSearchWell: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    borderWidth: 1,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  terminalPrompt: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    marginRight: 6,
  },
  terminalInput: {
    flex: 1,
    fontSize: 11,
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    paddingVertical: 0,
  },
  filterScrollView: {
    maxHeight: 38,
    marginBottom: Spacing.sm,
  },
  filterScroll: {
    gap: 6,
    alignItems: 'center',
  },
  filterKeycap: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    borderTopWidth: 1.5,
    borderBottomWidth: 2,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomColor: 'rgba(0, 0, 0, 0.4)',
  },
  filterKeycapText: {
    fontSize: 10,
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  listContainer: {
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  historyCard: {
    flexDirection: 'row',
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardAccentBar: {
    width: 4,
  },
  cardMain: {
    flex: 1,
    padding: Spacing.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  badgeCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
    flex: 1,
  },
  microBadge: {
    paddingVertical: 2,
    paddingHorizontal: 5,
    borderRadius: 2,
    borderWidth: 1,
  },
  microBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.5,
  },
  idChip: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconBtn: {
    padding: 3,
  },
  headlineText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    marginBottom: 6,
    lineHeight: 18,
  },
  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 2,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginBottom: 6,
    alignSelf: 'flex-start',
  },
  locationTag: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  locationValue: {
    fontSize: 10,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  candidateTitle: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    marginBottom: 4,
  },
  resilienceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  resilienceText: {
    fontSize: 9,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.5,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
  },
  footerDate: {
    fontSize: 10,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  inspectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inspectText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.5,
  },
  emptyContainer: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    marginTop: Spacing.xl,
  },
  emptyIconWell: {
    width: 60,
    height: 60,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: Spacing.lg,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.sm,
  },
  emptyActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});
