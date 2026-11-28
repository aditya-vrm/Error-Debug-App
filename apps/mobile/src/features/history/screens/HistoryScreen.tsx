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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../../app/navigation/types';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { Card } from '../../../components/common/Card';
import { Badge } from '../../../components/common/Badge';
import { EmptyState } from '../../../components/common/EmptyState';
import { AnalysisResult, ProgrammingLanguage } from '../../../domain/types';
import { AnalysisRepository } from '../../../database/AnalysisRepository';
import { Spacing, Typography, BorderRadius } from '../../../theme';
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

  const handleDeleteItem = (id: string) => {
    Alert.alert(
      'Delete Analysis',
      'Are you sure you want to delete this analysis record from your device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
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
      'Clear All History',
      'This will permanently delete all saved analyses from SQLite on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            await AnalysisRepository.getInstance().clearAll();
            await fetchHistory();
          },
        },
      ]
    );
  };

  const getBadgeVariant = (category: string) => {
    if (
      category.includes('Runtime') ||
      category.includes('Type') ||
      category.includes('Memory') ||
      category.includes('Syntax')
    ) {
      return 'critical';
    }
    if (
      category.includes('Network') ||
      category.includes('Gateway') ||
      category.includes('Auth') ||
      category.includes('CORS')
    ) {
      return 'warning';
    }
    return 'primary';
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {/* Header Title & Clear Button */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Analysis History</Text>
          {history.length > 0 && (
            <TouchableOpacity onPress={handleClearAll} style={styles.clearBtn}>
              <Ionicons name="trash-outline" size={15} color={colors.critical} />
              <Text style={[styles.clearText, { color: colors.critical }]}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search Bar */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.surface,
              borderColor: colors.surfaceBorder,
            },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            placeholder="Search by category, summary, or error..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={(val) => {
              setSearchQuery(val);
              fetchHistory();
            }}
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Pills */}
        <View style={styles.filtersRow}>
          {[
            { id: 'all', label: 'All' },
            { id: 'javascript', label: 'JavaScript' },
            { id: 'python', label: 'Python' },
            { id: 'network', label: 'Network' },
            { id: 'favorites', label: 'Starred' },
          ].map((f) => {
            const isSelected = selectedFilter === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                onPress={() => setSelectedFilter(f.id as any)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: isSelected ? colors.primary : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.surfaceBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: isSelected ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* History List or Empty State */}
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {history.length === 0 ? (
            <EmptyState
              icon="time-outline"
              title="No Analyses Found"
              description="Analyze an error from the home screen to persist results locally on your device."
              actionTitle="Analyze New Error"
              onActionPress={() => navigation.navigate('ErrorInput')}
            />
          ) : (
            history.map((item) => {
              const headline = item.headline || extractErrorHeadline(item.parsedInfo, item.candidates[0]?.title);
              const locationStr = formatLocation(item.parsedInfo.rootFile, item.parsedInfo.rootLine);
              const topCandidate = item.candidates[0];

              return (
                <Card
                  key={item.id}
                  style={styles.card}
                  onPress={() => navigation.navigate('AnalysisResult', { result: item })}
                >
                  {/* Top: Category Badge, Lang Badge, Star & Delete */}
                  <View style={styles.cardHeader}>
                    <View style={styles.badgeGroup}>
                      <Badge
                        label={item.category}
                        variant={getBadgeVariant(item.category)}
                        size="sm"
                      />
                      <Badge label={item.language} variant="neutral" size="sm" />
                      {item.isFavorite && (
                        <Ionicons name="star" size={14} color={colors.warning} />
                      )}
                    </View>
                    <TouchableOpacity
                      onPress={() => handleDeleteItem(item.id)}
                      style={styles.deleteIcon}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {/* Prominent Error Headline */}
                  <Text style={[styles.errorHeadline, { color: colors.text }]} numberOfLines={2}>
                    {headline}
                  </Text>

                  {/* Clean Origin Location Chip */}
                  {locationStr ? (
                    <View style={styles.locationRow}>
                      <Ionicons name="location-outline" size={13} color={colors.primaryLight} />
                      <Text style={[styles.locationText, { color: colors.primaryLight }]} numberOfLines={1}>
                        {locationStr}
                      </Text>
                    </View>
                  ) : null}

                  {/* Root Cause Hypothesis */}
                  {topCandidate ? (
                    <Text style={[styles.causeSummary, { color: colors.textSecondary }]} numberOfLines={2}>
                      {topCandidate.title}
                    </Text>
                  ) : null}

                  {/* Card Footer */}
                  <View style={styles.cardFooter}>
                    <Text style={[styles.date, { color: colors.textMuted }]}>
                      {formatTimeAgo(item.createdAt)}
                    </Text>
                    <Text style={[styles.causesCount, { color: colors.primaryLight }]}>
                      {item.candidates.length} remedy candidate(s) →
                    </Text>
                  </View>
                </Card>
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
    padding: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingTop: Spacing.xs,
  },
  title: {
    ...Typography.titleMedium,
    fontWeight: '800',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.sm,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  clearText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    height: 44,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  searchInput: {
    flex: 1,
    marginLeft: Spacing.sm,
    fontSize: 14,
  },
  filtersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginBottom: Spacing.md,
  },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContainer: {
    paddingBottom: Spacing.xxxl,
  },
  card: {
    marginBottom: Spacing.md,
    padding: Spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  badgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  deleteIcon: {
    padding: 4,
  },
  errorHeadline: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  locationText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  causeSummary: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.xs,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.xs,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: 'rgba(150, 150, 150, 0.1)',
  },
  date: {
    fontSize: 12,
    fontWeight: '500',
  },
  causesCount: {
    fontSize: 12,
    fontWeight: '700',
  },
});
