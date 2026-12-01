import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../../app/navigation/types';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { Button } from '../../../components/common/Button';
import { ReportExporter } from '../../../services/export/reportExporter';
import { AnalysisRepository } from '../../../database/AnalysisRepository';
import { buildSolutionStepsForCandidate } from '../../../services/diagnostics/solutionBuilder';
import { Spacing, BorderRadius } from '../../../theme';
import { extractErrorHeadline, formatLocation } from '../../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'AnalysisResult'>;

export const AnalysisResultsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { result } = route.params;

  const [isFavorite, setIsFavorite] = useState(result.isFavorite || false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [copiedPatch, setCopiedPatch] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  const [showResilience, setShowResilience] = useState(false);
  const [showStackTrace, setShowStackTrace] = useState(false);
  const [showOtherCauses, setShowOtherCauses] = useState(false);

  const topCandidate = result.candidates[0];
  const otherCandidates = result.candidates.slice(1);
  const headline = result.headline || extractErrorHeadline(result.parsedInfo, topCandidate?.title);
  const locationStr = formatLocation(result.parsedInfo.rootFile, result.parsedInfo.rootLine);
  const topRemedy = topCandidate?.suggestedRemedies?.[0];
  const matchPct = Math.round((topCandidate?.score || 0.85) * 100);

  const solutionSteps = topCandidate
    ? buildSolutionStepsForCandidate(topCandidate, result.parsedInfo, result.category)
    : [];

  const doneCount = Object.values(completedSteps).filter(Boolean).length;

  const toggleStep = (stepNumber: number) => {
    setCompletedSteps((prev) => ({ ...prev, [stepNumber]: !prev[stepNumber] }));
  };

  const handleToggleFavorite = async () => {
    const nextState = !isFavorite;
    setIsFavorite(nextState);
    try {
      await AnalysisRepository.getInstance().toggleFavorite(result.id, nextState);
    } catch (err) {
      console.warn('Failed to update favorite status:', err);
    }
  };

  const handleCopyReport = async () => {
    try {
      await ReportExporter.copyToClipboard(result);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      Alert.alert('Copy Failed', 'Unable to copy report to clipboard.');
    }
  };

  const handleCopyPatch = async (snippet: string) => {
    try {
      await Clipboard.setStringAsync(snippet);
      setCopiedPatch(true);
      setTimeout(() => setCopiedPatch(false), 2000);
    } catch {
      Alert.alert('Copy Failed', 'Could not copy code fix.');
    }
  };

  const handleShareReport = async () => {
    try {
      await ReportExporter.shareReport(result);
    } catch (err: any) {
      Alert.alert('Share Failed', err.message || 'Unable to share report.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Problem & Root Cause Summary Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
          ]}
        >
          <View style={styles.topBadgeRow}>
            <View style={styles.badgePair}>
              <View style={[styles.categoryPill, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.primary }]}>
                <Text style={[styles.categoryPillText, { color: colors.primary }]}>
                  {result.category}
                </Text>
              </View>
              <Text style={[styles.confidenceText, { color: colors.tertiary }]}>
                {matchPct}% match
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleToggleFavorite}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={isFavorite ? 'star' : 'star-outline'}
                size={20}
                color={isFavorite ? colors.warning : colors.textMuted}
              />
            </TouchableOpacity>
          </View>

          <Text style={[styles.errorHeadline, { color: colors.text }]}>
            {headline}
          </Text>

          {locationStr ? (
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={14} color={colors.primary} />
              <Text style={[styles.locationText, { color: colors.textSecondary }]} numberOfLines={1}>
                {locationStr}
              </Text>
            </View>
          ) : null}

          {topCandidate && (
            <View style={[styles.rootCauseBox, { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder }]}>
              <Text style={[styles.subLabel, { color: colors.textMuted }]}>WHY THIS HAPPENED</Text>
              <Text style={[styles.rootCauseTitle, { color: colors.text }]}>
                {topCandidate.title}
              </Text>
              <Text style={[styles.rootCauseExplain, { color: colors.textSecondary }]}>
                {topCandidate.explanation}
              </Text>
            </View>
          )}
        </View>

        {/* 2. Step-by-Step Solution (Primary Focus) */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Step-by-Step Solution
          </Text>
          <Text style={[styles.stepProgress, { color: colors.tertiary }]}>
            {doneCount} / {solutionSteps.length} done
          </Text>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
          ]}
        >
          {solutionSteps.map((step, idx) => {
            const isDone = Boolean(completedSteps[step.stepNumber]);
            const isLast = idx === solutionSteps.length - 1;

            return (
              <TouchableOpacity
                key={step.stepNumber}
                activeOpacity={0.8}
                onPress={() => toggleStep(step.stepNumber)}
                style={[
                  styles.stepRow,
                  !isLast && { borderBottomWidth: 1, borderBottomColor: colors.surfaceBorder },
                ]}
              >
                <View
                  style={[
                    styles.stepCircle,
                    {
                      backgroundColor: isDone ? colors.tertiary : colors.primary,
                    },
                  ]}
                >
                  {isDone ? (
                    <Ionicons name="checkmark" size={14} color="#141413" />
                  ) : (
                    <Text style={styles.stepNumText}>{step.stepNumber}</Text>
                  )}
                </View>

                <View style={styles.stepContent}>
                  <Text
                    style={[
                      styles.stepTitle,
                      { color: colors.text },
                      isDone && { textDecorationLine: 'line-through', color: colors.textMuted },
                    ]}
                  >
                    {step.title}
                  </Text>
                  <Text style={[styles.stepAction, { color: colors.textSecondary }]}>
                    {step.action}
                  </Text>

                  {step.codeOrCommand ? (
                    <View
                      style={[
                        styles.inlineCodeBox,
                        { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder },
                      ]}
                    >
                      <Text style={[styles.inlineCodeText, { color: colors.codeText }]}>
                        {step.codeOrCommand}
                      </Text>
                    </View>
                  ) : null}

                  {step.expectedOutcome ? (
                    <View style={styles.outcomeRow}>
                      <Ionicons name="checkmark-circle-outline" size={14} color={colors.tertiary} />
                      <Text style={[styles.outcomeText, { color: colors.tertiary }]}>
                        Expected: {step.expectedOutcome}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* 3. Copyable Code Fix Block */}
        {topRemedy && topRemedy.codeSnippet && (
          <View
            style={[
              styles.patchCard,
              { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
            ]}
          >
            <View style={[styles.patchHeader, { borderBottomColor: colors.surfaceBorder }]}>
              <Text style={[styles.patchTitle, { color: colors.text }]}>
                Code Fix
              </Text>
              <TouchableOpacity
                onPress={() => handleCopyPatch(topRemedy.codeSnippet || '')}
                style={[styles.copyFixBtn, { backgroundColor: colors.surfaceContainerHigh }]}
              >
                <Ionicons
                  name={copiedPatch ? 'checkmark' : 'copy-outline'}
                  size={13}
                  color={colors.primary}
                />
                <Text style={[styles.copyFixText, { color: colors.primary }]}>
                  {copiedPatch ? 'Copied' : 'Copy Code'}
                </Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.patchWell, { backgroundColor: colors.surfaceContainerLowest }]}>
              <Text style={[styles.patchCode, { color: colors.codeText }]}>
                {topRemedy.codeSnippet}
              </Text>
            </View>
          </View>
        )}

        {/* 4. Collapsible: What if this cannot be solved in code? */}
        {topCandidate?.unresolvableStrategy && (
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowResilience(!showResilience)}
              style={styles.accordionHeader}
            >
              <View style={styles.accordionTitleRow}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.warning} />
                <Text style={[styles.accordionTitle, { color: colors.text }]}>
                  If External / Cannot Fix in Code
                </Text>
              </View>
              <Ionicons
                name={showResilience ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            {showResilience && (
              <View style={[styles.accordionBody, { borderTopColor: colors.surfaceBorder }]}>
                <Text style={[styles.accordionOverview, { color: colors.textSecondary }]}>
                  {topCandidate.unresolvableStrategy.overview}
                </Text>
                {topCandidate.unresolvableStrategy.actions.map((act, aIdx) => (
                  <View
                    key={aIdx}
                    style={[
                      styles.resilienceItem,
                      { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder },
                    ]}
                  >
                    <Text style={[styles.resilienceHeading, { color: colors.text }]}>
                      {act.heading}
                    </Text>
                    <Text style={[styles.resilienceDesc, { color: colors.textSecondary }]}>
                      {act.description}
                    </Text>
                    {act.codeSnippet ? (
                      <Text style={[styles.resilienceCode, { color: colors.codeText }]}>
                        {act.codeSnippet}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* 5. Collapsible: Stack Trace Details */}
        {result.parsedInfo.stackFrames.length > 0 && (
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowStackTrace(!showStackTrace)}
              style={styles.accordionHeader}
            >
              <View style={styles.accordionTitleRow}>
                <Ionicons name="code-slash-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.accordionTitle, { color: colors.text }]}>
                  Stack Trace ({result.parsedInfo.stackFrames.length} frames)
                </Text>
              </View>
              <Ionicons
                name={showStackTrace ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            {showStackTrace && (
              <View style={[styles.accordionBody, { borderTopColor: colors.surfaceBorder }]}>
                {result.parsedInfo.stackFrames.slice(0, 6).map((frame, idx) => (
                  <View key={idx} style={styles.frameRow}>
                    <Text style={[styles.frameNum, { color: idx === 0 ? colors.critical : colors.textMuted }]}>
                      {frame.lineNumber || '-'}
                    </Text>
                    <Text style={[styles.frameText, { color: idx === 0 ? colors.text : colors.textSecondary }]} numberOfLines={2}>
                      {frame.functionName ? `${frame.functionName} • ` : ''}
                      {formatLocation(frame.filePath || frame.fileName, frame.lineNumber, frame.columnNumber)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* 6. Collapsible: Other Possible Causes */}
        {otherCandidates.length > 0 && (
          <View
            style={[
              styles.accordionCard,
              { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowOtherCauses(!showOtherCauses)}
              style={styles.accordionHeader}
            >
              <View style={styles.accordionTitleRow}>
                <Ionicons name="layers-outline" size={16} color={colors.textSecondary} />
                <Text style={[styles.accordionTitle, { color: colors.text }]}>
                  Other Possible Causes ({otherCandidates.length})
                </Text>
              </View>
              <Ionicons
                name={showOtherCauses ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            {showOtherCauses && (
              <View style={[styles.accordionBody, { borderTopColor: colors.surfaceBorder }]}>
                {otherCandidates.map((cand) => (
                  <View key={cand.id} style={styles.altCauseRow}>
                    <Text style={[styles.altCauseTitle, { color: colors.text }]}>
                      {cand.title} ({Math.round((cand.score || 0.3) * 100)}%)
                    </Text>
                    <Text style={[styles.altCauseDesc, { color: colors.textSecondary }]}>
                      {cand.explanation}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <Button
            title={copySuccess ? 'Copied' : 'Copy Report'}
            variant="secondary"
            icon={<Ionicons name="clipboard-outline" size={15} color={colors.text} />}
            onPress={handleCopyReport}
            style={styles.actionBtn}
          />
          <Button
            title="Share"
            variant="secondary"
            icon={<Ionicons name="share-social-outline" size={15} color={colors.text} />}
            onPress={handleShareReport}
            style={styles.actionBtn}
          />
        </View>

        <Button
          title="Analyze Another Error"
          icon={<Ionicons name="arrow-back" size={15} color="#141413" />}
          onPress={() => navigation.navigate('ErrorInput')}
          style={styles.anotherBtn}
        />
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
  card: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  topBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  badgePair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  categoryPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  confidenceText: {
    fontSize: 12,
    fontWeight: '700',
  },
  errorHeadline: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
    marginBottom: 6,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing.sm,
  },
  locationText: {
    fontSize: 12,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    flex: 1,
  },
  rootCauseBox: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.sm,
    marginTop: 4,
  },
  subLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  rootCauseTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  rootCauseExplain: {
    fontSize: 13,
    lineHeight: 19,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  stepProgress: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#141413',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 3,
  },
  stepAction: {
    fontSize: 13,
    lineHeight: 19,
  },
  inlineCodeBox: {
    marginTop: 8,
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  inlineCodeText: {
    fontSize: 11,
    lineHeight: 17,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  outcomeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 8,
  },
  outcomeText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
    lineHeight: 17,
  },
  patchCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  patchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
  patchTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  copyFixBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: BorderRadius.sm,
  },
  copyFixText: {
    fontSize: 12,
    fontWeight: '700',
  },
  patchWell: {
    padding: Spacing.md,
  },
  patchCode: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  accordionCard: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
  },
  accordionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  accordionTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  accordionBody: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    gap: 8,
  },
  accordionOverview: {
    fontSize: 12,
    lineHeight: 18,
  },
  resilienceItem: {
    padding: Spacing.sm,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  resilienceHeading: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 3,
  },
  resilienceDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  resilienceCode: {
    marginTop: 6,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  frameRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  frameNum: {
    width: 34,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  frameText: {
    flex: 1,
    fontSize: 12,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  altCauseRow: {
    marginBottom: 6,
  },
  altCauseTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  altCauseDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  anotherBtn: {
    marginTop: Spacing.xs,
  },
});
