import { DecisionLabel } from '../enums';

export interface AiAnalysisOutput {
  analysisId: string;
  symbol: string;
  agentName: string;
  inputSnapshotIds: string[];
  outputJson: Record<string, unknown>;
  confidenceScore: number;
  riskScore: number;
  decisionLabel: DecisionLabel;
  explanation: string;
  modelName: string;
  modelVersion: string;
  promptVersion: string;
  startedAt: string;
  completedAt: string;
  status: string;
  errors?: string;
  dataSource?: string;
  sourceUrl?: string;
  rawDataId?: string;
  cleanedDataId?: string;
}

export interface AgentCard {
  agentName: string;
  runningCount: number;
  successRate: number;
  lastOutput?: string;
  avgLatencyMs: number;
  errorRate: number;
  modelUsed: string;
  promptVersion: string;
  costUsd?: number;
}

export const AI_DISCLAIMER =
  'This is decision-support analysis only, not financial advice. All investments involve risk.';
