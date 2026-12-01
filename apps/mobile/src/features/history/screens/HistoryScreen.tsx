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
      'Delete Record',
      'Remove this analysis from saved history?',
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
      'Permanently delete all saved analyses from this device?',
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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {/* Clean Header */}
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Saved History</Text>
          {history.length > 0 && (
            <TouchableOpacity onPress={handleClearAll} style={styles.clearBtn}>
              <Ionicons name="trash-outline" size={14} color={colors.critical} />
              <Text style={[styles.clearText, { color: colors.critical }]}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search Input */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.surfaceBorder,
            },
          ]}
        >
          <Ionicons name="search-outline" size={16} color={colors.textMuted} />
          <TextInput
            placeholder="Search error, category, or fix..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[styles.searchInput, { color: colors.text }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterContainer}
        >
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
                    backgroundColor: isSelected ? colors.primary : colors.surfaceContainer,
                    borderColor: isSelected ? colors.primary : colors.surfaceBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: isSelected ? '#141413' : colors.textSecondary },
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* History Cards */}
        <ScrollView
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
          }
        >
          {history.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.surfaceBorder,
                },
              ]}
            >
              <Ionicons name="time-outline" size={32} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No Analyses Yet</Text>
              <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                {searchQuery
                  ? 'No records match your search.'
                  : 'Errors you diagnose are saved here for quick reference.'}
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('ErrorInput')}
                style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={styles.emptyBtnText}>Analyze an Error</Text>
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
              const topFix =
                item.candidates[0]?.suggestedRemedies?.[0]?.title ||
                item.candidates[0]?.solutionSteps?.[0]?.title ||
                item.candidates[0]?.title;

              return (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('AnalysisResult', { result: item })}
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.surfaceBorder,
                    },
                  ]}
                >
                  <View style={styles.cardTop}>
                    <View style={styles.categoryTag}>
                      <Text style={[styles.categoryText, { color: colors.primary }]} numberOfLines={1}>
                        {item.category}
                      </Text>
                    </View>
                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        onPress={() => handleToggleFavorite(item.id, item.isFavorite)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name={item.isFavorite ? 'star' : 'star-outline'}
                          size={16}
                          color={item.isFavorite ? colors.warning : colors.textMuted}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDeleteItem(item.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={[styles.headline, { color: colors.text }]} numberOfLines={2}>
                    {headline}
                  </Text>

                  {locationStr ? (
                    <Text style={[styles.location, { color: colors.textMuted }]} numberOfLines={1}>
                      File: {locationStr}
                    </Text>
                  ) : null}

                  {topFix ? (
                    <Text style={[styles.fixPreview, { color: colors.tertiary }]} numberOfLines={1}>
                      Solution: {topFix}
                    </Text>
                  ) : null}

                  <View style={[styles.cardFooter, { borderTopColor: colors.surfaceBorder }]}>
                    <Text style={[styles.dateText, { color: colors.textMuted }]}>
                      {formatTimeAgo(item.createdAt)}
                    </Text>
                    <View style={styles.viewLink}>
                      <Text style={[styles.viewLinkText, { color: colors.primary }]}>
                        View Solution
                      </Text>
                      <Ionicons name="arrow-forward" size={12} color={colors.primary} />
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
    paddingTop: Spacing.xs,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '600',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.sm,
    marginBottom: Spacing.sm,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  filterContainer: {
    maxHeight: 38,
    marginBottom: Spacing.md,
  },
  filterRow: {
    gap: 8,
    alignItems: 'center',
  },
  filterPill: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContainer: {
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  categoryTag: {
    flex: 1,
    paddingRight: Spacing.sm,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headline: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
    marginBottom: 4,
  },
  location: {
    fontSize: 12,
    marginBottom: 4,
  },
  fixPreview: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
  },
  dateText: {
    fontSize: 11,
  },
  viewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    marginTop: Spacing.lg,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDesc: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  emptyBtn: {
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#141413',
  },
});
