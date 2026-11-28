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
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../../../app/navigation/types';
import { useTheme } from '../../../app/providers/ThemeProvider';
import { Button } from '../../../components/common/Button';
import { ReportExporter } from '../../../services/export/reportExporter';
import { AnalysisRepository } from '../../../database/AnalysisRepository';
import { Spacing, Typography, BorderRadius } from '../../../theme';
import { extractErrorHeadline, formatLocation } from '../../../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'AnalysisResult'>;

export const AnalysisResultsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors } = useTheme();
  const { result } = route.params;

  const [isFavorite, setIsFavorite] = useState(result.isFavorite || false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [copiedPatch, setCopiedPatch] = useState(false);

  // Interactive remediation checklist verification state
  const initialChecks = result.candidates[0]?.suggestedChecks || [];
  const [verifiedChecks, setVerifiedChecks] = useState<Record<number, boolean>>({});

  const toggleCheck = (idx: number) => {
    setVerifiedChecks((prev) => ({ ...prev, [idx]: !prev[idx] }));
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
      await ReportExporter.copyToClipboard({
        ...result,
        summary: snippet,
      });
      setCopiedPatch(true);
      setTimeout(() => setCopiedPatch(false), 2000);
    } catch {
      Alert.alert('Copy Failed', 'Could not copy patch snippet.');
    }
  };

  const handleShareReport = async () => {
    try {
      await ReportExporter.shareReport(result);
    } catch (err: any) {
      Alert.alert('Share Failed', err.message || 'Unable to share report.');
    }
  };

  const topCandidate = result.candidates[0];
  const headline = result.headline || extractErrorHeadline(result.parsedInfo, topCandidate?.title);
  const locationStr = formatLocation(result.parsedInfo.rootFile, result.parsedInfo.rootLine);
  const verifiedCount = Object.values(verifiedChecks).filter(Boolean).length;
  const totalChecks = initialChecks.length;
  const topRemedy = topCandidate?.suggestedRemedies?.[0];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Breadcrumb & Diagnostic Telemetry Strip */}
        <View style={[styles.telemetryStrip, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
          <View style={styles.telemetryLeft}>
            <View style={[styles.faultDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.faultLabel, { color: colors.textSecondary }]}>FAULT_TRACE</Text>
            <Text style={[styles.telemetryBullet, { color: colors.textMuted }]}>•</Text>
            <Text style={[styles.faultLocation, { color: colors.text }]} numberOfLines={1}>
              {locationStr || result.language.toUpperCase()}
            </Text>
          </View>
          <View style={styles.telemetryRight}>
            <View style={[styles.panicBadge, { backgroundColor: colors.criticalBg, borderColor: colors.criticalBorder }]}>
              <Text style={[styles.panicText, { color: colors.critical }]}>FATAL_PANIC</Text>
            </View>
            <TouchableOpacity
              onPress={handleToggleFavorite}
              style={[styles.starKeycap, { backgroundColor: colors.surfaceContainerHigh, borderColor: colors.surfaceBorder }]}
            >
              <Ionicons
                name={isFavorite ? 'star' : 'star-outline'}
                size={14}
                color={isFavorite ? colors.warning : colors.textMuted}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Primary Fault Code Snippet Viewport */}
        <View style={[styles.codeViewport, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
          <View style={[styles.viewportHeader, { backgroundColor: colors.surfaceContainerHigh, borderBottomColor: colors.surfaceBorder }]}>
            <View style={styles.viewportHeaderLeft}>
              <Ionicons name="code-slash-outline" size={15} color={colors.primary} />
              <Text style={[styles.viewportFile, { color: colors.text }]}>
                {locationStr || 'execution_stack'}
              </Text>
            </View>
            <Text style={[styles.viewportLang, { backgroundColor: colors.surfaceContainerLowest, color: colors.textSecondary }]}>
              {result.language.toUpperCase()}
            </Text>
          </View>

          {/* Code Display Lines (Recessed Well) */}
          <View style={[styles.recessedWell, { backgroundColor: colors.surfaceContainerLowest }]}>
            {result.parsedInfo.stackFrames.length > 0 ? (
              result.parsedInfo.stackFrames.slice(0, 4).map((frame, idx) => {
                const isTarget = idx === 0;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.codeLineRow,
                      isTarget && {
                        backgroundColor: colors.criticalBg,
                        borderLeftWidth: 3,
                        borderLeftColor: colors.critical,
                      },
                    ]}
                  >
                    <Text style={[styles.lineNumber, { color: isTarget ? colors.critical : colors.codeLineNumber }]}>
                      {frame.lineNumber || idx + 40}
                    </Text>
                    <View style={styles.codeTextWrapper}>
                      <Text
                        style={[
                          styles.codeLineText,
                          { color: isTarget ? colors.critical : colors.codeText },
                        ]}
                        numberOfLines={1}
                      >
                        {frame.functionName ? `at ${frame.functionName} ` : ''}
                        <Text style={{ color: colors.primaryLight }}>({formatLocation(frame.filePath || frame.fileName, frame.lineNumber, frame.columnNumber)})</Text>
                      </Text>
                    </View>
                    {isTarget && (
                      <View style={[styles.errBadge, { backgroundColor: colors.criticalBg, borderColor: colors.criticalBorder }]}>
                        <Text style={[styles.errBadgeText, { color: colors.critical }]}>ERR_ORIGIN</Text>
                      </View>
                    )}
                  </View>
                );
              })
            ) : (
              <View style={styles.codeLineRow}>
                <Text style={[styles.lineNumber, { color: colors.codeLineNumber }]}>01</Text>
                <Text style={[styles.codeLineText, { color: colors.codeText }]}>
                  {headline}
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Ranked Diagnostic Probability Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            ROOT CAUSE ANALYSIS
          </Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
            CONFIDENCE EVAL
          </Text>
        </View>

        {result.candidates.map((cand, idx) => {
          const pct = Math.round((cand.score || (0.9 - idx * 0.2)) * 100);
          const isTop = idx === 0;
          return (
            <View
              key={cand.id}
              style={[
                styles.probabilityCard,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: isTop ? colors.primaryDark : colors.surfaceBorder,
                },
              ]}
            >
              <View style={styles.causeTopRow}>
                <View style={styles.causeLeftArea}>
                  <Text style={[styles.causeRank, { color: isTop ? colors.primary : colors.textMuted }]}>
                    #{String(idx + 1).padStart(2, '0')}
                  </Text>
                  <Text style={[styles.causeHeading, { color: colors.text }]} numberOfLines={2}>
                    {cand.title}
                  </Text>
                </View>
                <Text style={[styles.pctText, { color: isTop ? colors.primary : colors.textMuted }]}>
                  {pct}%
                </Text>
              </View>

              <Text style={[styles.causeExplanation, { color: colors.textSecondary }]}>
                {cand.explanation}
              </Text>

              {/* Progress Bar */}
              <View style={[styles.progressBarTrack, { backgroundColor: colors.surfaceContainerLowest }]}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${pct}%`,
                      backgroundColor: isTop ? colors.primary : colors.surfaceVariant,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}

        {/* Interactive Tactical Checklist */}
        {initialChecks.length > 0 && (
          <View style={styles.checklistSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
                REMEDIATION CHECKLIST
              </Text>
              <Text style={[styles.checkCounter, { backgroundColor: colors.surfaceContainerHigh, color: colors.primary }]}>
                {verifiedCount} / {totalChecks} VERIFIED
              </Text>
            </View>

            <View style={[styles.checklistCard, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
              {initialChecks.map((chk, idx) => {
                const isChecked = Boolean(verifiedChecks[idx]);
                return (
                  <TouchableOpacity
                    key={idx}
                    activeOpacity={0.7}
                    onPress={() => toggleCheck(idx)}
                    style={[
                      styles.checkRow,
                      idx < initialChecks.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.surfaceBorder },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: isChecked ? colors.primary : colors.surfaceContainerLowest,
                          borderColor: isChecked ? colors.primary : colors.surfaceBorder,
                        },
                      ]}
                    >
                      {isChecked && <Ionicons name="checkmark" size={12} color="#141413" />}
                    </View>
                    <View style={styles.checkTextGroup}>
                      <Text
                        style={[
                          styles.checkTitle,
                          { color: colors.text },
                          isChecked && { textDecorationLine: 'line-through', color: colors.textMuted },
                        ]}
                      >
                        {chk.title}
                      </Text>
                      {chk.instructions.slice(0, 1).map((inst, iIdx) => (
                        <Text key={iIdx} style={[styles.checkSub, { color: colors.textSecondary }]}>
                          • {inst}
                        </Text>
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Patch Execution Block */}
        {topRemedy && topRemedy.codeSnippet && (
          <View style={[styles.patchSection, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            <View style={[styles.patchHeader, { backgroundColor: colors.surfaceContainerHigh, borderBottomColor: colors.surfaceBorder }]}>
              <View style={styles.patchHeaderLeft}>
                <Ionicons name="build-outline" size={14} color={colors.tertiary} />
                <Text style={[styles.patchTitle, { color: colors.text }]}>
                  PATCH // {topRemedy.title.toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleCopyPatch(topRemedy.codeSnippet || '')}
                style={[styles.patchBtn, { backgroundColor: colors.surfaceContainerHigh }]}
              >
                <Ionicons
                  name={copiedPatch ? 'checkmark' : 'copy-outline'}
                  size={12}
                  color={colors.primary}
                />
                <Text style={[styles.patchBtnText, { color: colors.text }]}>
                  {copiedPatch ? 'COPIED' : 'APPLY PATCH'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.patchCodeWell, { backgroundColor: colors.surfaceContainerLowest }]}>
              <Text style={[styles.patchCodeText, { color: colors.codeText }]}>
                {topRemedy.codeSnippet}
              </Text>
            </View>
          </View>
        )}

        {/* What If This Cannot Be Solved in Code (Resilience Tray) */}
        {topCandidate?.unresolvableStrategy && (
          <View style={[styles.resilienceTray, { backgroundColor: colors.surfaceContainer, borderColor: colors.surfaceBorder }]}>
            <View style={styles.resilienceHeader}>
              <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
              <Text style={[styles.resilienceTitle, { color: colors.primary }]}>
                WHAT IF THIS CANNOT BE SOLVED IN CODE?
              </Text>
            </View>
            <Text style={[styles.resilienceOverview, { color: colors.textSecondary }]}>
              {topCandidate.unresolvableStrategy.overview}
            </Text>
            {topCandidate.unresolvableStrategy.actions.map((act, aIdx) => (
              <View
                key={aIdx}
                style={[
                  styles.resilienceActionItem,
                  { backgroundColor: colors.surfaceContainerLowest, borderColor: colors.surfaceBorder },
                ]}
              >
                <Text style={[styles.actionHeading, { color: colors.text }]}>
                  {act.heading}
                </Text>
                <Text style={[styles.actionDescription, { color: colors.textSecondary }]}>
                  {act.description}
                </Text>
                {act.codeSnippet ? (
                  <View style={[styles.resilienceCodeWell, { backgroundColor: colors.surfaceContainer }]}>
                    <Text style={[styles.resilienceCodeText, { color: colors.codeText }]}>
                      {act.codeSnippet}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <Button
            title={copySuccess ? 'REPORT COPIED' : 'COPY REPORT'}
            variant="secondary"
            icon={<Ionicons name="clipboard-outline" size={15} color={colors.text} />}
            onPress={handleCopyReport}
            style={styles.actionBtn}
          />
          <Button
            title="SHARE"
            variant="secondary"
            icon={<Ionicons name="share-social-outline" size={15} color={colors.text} />}
            onPress={handleShareReport}
            style={styles.actionBtn}
          />
        </View>

        <Button
          title="ANALYZE ANOTHER TRACE"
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
  telemetryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  telemetryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  faultDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  faultLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  telemetryBullet: {
    fontSize: 10,
  },
  faultLocation: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  telemetryRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  panicBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 3,
    borderWidth: 1,
  },
  panicText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  starKeycap: {
    width: 24,
    height: 24,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeViewport: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  viewportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
  viewportHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  viewportFile: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  viewportLang: {
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 3,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  recessedWell: {
    paddingVertical: Spacing.xs,
  },
  codeLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: Spacing.sm,
  },
  lineNumber: {
    width: 28,
    textAlign: 'right',
    paddingRight: Spacing.sm,
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  codeTextWrapper: {
    flex: 1,
  },
  codeLineText: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  errBadge: {
    paddingVertical: 1,
    paddingHorizontal: 4,
    borderRadius: 2,
    borderWidth: 1,
    marginLeft: 6,
  },
  errBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  sectionSubtitle: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  probabilityCard: {
    padding: Spacing.md,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.sm,
  },
  causeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  causeLeftArea: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    flex: 1,
  },
  causeRank: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  causeHeading: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  pctText: {
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  causeExplanation: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: Spacing.sm,
  },
  progressBarTrack: {
    height: 5,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  checklistSection: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  checkCounter: {
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 3,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  checklistCard: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    overflow: 'hidden',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 3,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  checkTextGroup: {
    flex: 1,
  },
  checkTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  checkSub: {
    fontSize: 12,
    lineHeight: 16,
  },
  patchSection: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  patchHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
  patchHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  patchTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  patchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 3,
  },
  patchBtnText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  patchCodeWell: {
    padding: Spacing.md,
  },
  patchCodeText: {
    fontSize: 11,
    lineHeight: 17,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  resilienceTray: {
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  resilienceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  resilienceTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  resilienceOverview: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: Spacing.sm,
  },
  resilienceActionItem: {
    padding: Spacing.sm + 2,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    marginBottom: Spacing.xs,
  },
  actionHeading: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 3,
  },
  actionDescription: {
    fontSize: 11,
    lineHeight: 16,
  },
  resilienceCodeWell: {
    marginTop: 6,
    padding: Spacing.xs,
    borderRadius: 3,
  },
  resilienceCodeText: {
    fontSize: 11,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  bottomActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
  anotherBtn: {
    marginTop: Spacing.xs,
  },
});
