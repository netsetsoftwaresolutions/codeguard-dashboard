'use client';

import type { FindingCategory, ScanView, SourceProvider } from '../contracts';
import { TERMINAL_SCAN_STATUSES } from '../contracts';
import { formatRelativeTime, RiskBadge, ScanStatusBadge, SeverityCountsRow } from './primitives';
import { Bug, Cloud, FolderGit2, ShieldCheck, TriangleAlert, Globe, HardDrive, Upload, GitBranch } from 'lucide-react';
import Link from 'next/link';
import { PROVIDER_LABELS, SCAN_TYPE_LABELS, shortSha } from '@/lib/format';
import { focusRing, Table, tbodyClass, Td, Th } from './ui';

export function isTerminal(status: ScanView['status']): boolean {
  return TERMINAL_SCAN_STATUSES.includes(status);
}

export function ProviderIcon({ provider, size = 16 }: { provider: SourceProvider; size?: number }) {
  const props = { size, 'aria-hidden': true as const, className: 'shrink-0 text-slate-500 dark:text-slate-400' };
  switch (provider) {
    case 'UPLOAD':
      return <Upload {...props} />;
    case 'GITHUB':
    case 'GITLAB':
    case 'BITBUCKET':
      return <FolderGit2 {...props} />;
    case 'DROPBOX':
      return <Cloud {...props} />;
    case 'GOOGLE_DRIVE':
      return <HardDrive {...props} />;
    default:
      return <Globe {...props} />;
  }
}

export function ScanSourceCell({ scan, showProject }: { scan: ScanView; showProject?: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-0.5">
        <ProviderIcon provider={scan.provider} />
      </span>
      <div className="min-w-0">
        <Link href={`/scans/${scan.id}`} className="block truncate font-medium text-slate-900 hover:text-brand-600 hover:underline dark:text-white dark:hover:text-brand-400">
          {scan.sourceLabel || PROVIDER_LABELS[scan.provider]}
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
          {showProject && scan.projectName && <span>{scan.projectName}</span>}
          <span>{SCAN_TYPE_LABELS[scan.type]}</span>
          {scan.ref && (
            <span className="inline-flex items-center gap-1">
              <GitBranch size={11} aria-hidden="true" />
              {scan.ref}
            </span>
          )}
          {scan.commitSha && <span className="font-mono">{shortSha(scan.commitSha)}</span>}
        </p>
      </div>
    </div>
  );
}

export function ScanRiskCell({ scan }: { scan: ScanView }) {
  if (!isTerminal(scan.status)) return <span className="text-xs text-slate-500 dark:text-slate-400">{scan.progress}%</span>;
  if (!scan.summary) return <span className="text-xs text-slate-400">—</span>;
  return <RiskBadge level={scan.summary.risk.level} score={scan.summary.risk.score} />;
}

export const MALWARE_CATEGORIES: FindingCategory[] = ['BACKDOOR', 'MALICIOUS_PACKAGE', 'OBFUSCATION', 'REMOTE_CODE_EXECUTION', 'CREDENTIAL_THEFT', 'DATA_EXFILTRATION'];

export function malwareCount(scan: ScanView): number {
  return MALWARE_CATEGORIES.reduce((sum, c) => sum + (scan.summary?.categoryCounts[c] ?? 0), 0);
}

export function ScanMalwareCell({ scan }: { scan: ScanView }) {
  if (!isTerminal(scan.status) || !scan.summary) return <span className="text-xs text-slate-400">—</span>;
  const n = malwareCount(scan);
  const badge = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold';
  if (n > 0) {
    // shortcut: the findings filter takes one category, so the link opens the largest malware category.
    const top = [...MALWARE_CATEGORIES].sort((a, b) => (scan.summary!.categoryCounts[b] ?? 0) - (scan.summary!.categoryCounts[a] ?? 0))[0];
    return (
      <Link href={`/scans/${scan.id}?tab=findings&category=${top}`} className={`${badge} bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-300`}>
        <Bug size={13} aria-hidden="true" />
        Malware · {n}
      </Link>
    );
  }
  // A cut-short scan cannot say "no malware", so it is shown as partial.
  if (scan.summary.coverage?.truncated) {
    return (
      <Link href={`/scans/${scan.id}`} className={`${badge} bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300`} title="Not every file was scanned">
        <TriangleAlert size={13} aria-hidden="true" />
        Partial scan
      </Link>
    );
  }
  return (
    <span className={`${badge} bg-green-500/10 text-green-700 dark:text-green-300`}>
      <ShieldCheck size={13} aria-hidden="true" />
      No malware
    </span>
  );
}

/** Generic scan table used by the dashboard, project history and scan lists. */
export function ScanTable({
  scans,
  showProject,
  caption,
  selectable,
  selected,
  onToggle,
}: {
  scans: ScanView[];
  showProject?: boolean;
  caption: string;
  selectable?: boolean;
  selected?: string[];
  onToggle?: (id: string) => void;
}) {
  return (
    <Table caption={caption}>
      <thead>
        <tr>
          {selectable && <Th><span className="sr-only">Select for comparison</span></Th>}
          <Th>Source</Th>
          <Th>Status</Th>
          <Th>Risk</Th>
          <Th>Malware</Th>
          <Th>Findings</Th>
          <Th align="right">Started</Th>
        </tr>
      </thead>
      <tbody className={tbodyClass}>
        {scans.map((s) => (
          <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-ink-700/40">
            {selectable && (
              <Td>
                <input
                  type="checkbox"
                  className={`h-4 w-4 cursor-pointer rounded accent-brand-600 disabled:cursor-not-allowed dark:[color-scheme:dark] ${focusRing}`}
                  checked={selected?.includes(s.id) ?? false}
                  onChange={() => onToggle?.(s.id)}
                  disabled={!isTerminal(s.status) || (!selected?.includes(s.id) && (selected?.length ?? 0) >= 2)}
                  aria-label={`Select scan ${s.sourceLabel} from ${s.createdAt} for comparison`}
                />
              </Td>
            )}
            <Td className="max-w-xs">
              <ScanSourceCell scan={s} showProject={showProject} />
            </Td>
            <Td>
              <ScanStatusBadge status={s.status} />
            </Td>
            <Td>
              <ScanRiskCell scan={s} />
            </Td>
            <Td>
              <ScanMalwareCell scan={s} />
            </Td>
            <Td>{s.summary ? <SeverityCountsRow counts={s.summary.severityCounts} compact /> : <span className="text-xs text-slate-400">—</span>}</Td>
            <Td align="right" className="whitespace-nowrap text-xs">
              <time dateTime={s.createdAt} title={new Date(s.createdAt).toLocaleString()}>
                {formatRelativeTime(s.createdAt)}
              </time>
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
