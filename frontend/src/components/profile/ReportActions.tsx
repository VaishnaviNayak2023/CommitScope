import { useState } from 'react';
import { Camera, Download, FileText, Loader2, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/common/button';
import { CopyButton } from '@/components/common/copy-button';
import { reportDownloadUrl } from '@/services/github';
import { createSnapshot } from '@/services/snapshots';
import { getApiErrorMessage } from '@/services/api';

export function ReportActions({ username }: { username: string }) {
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  const onPrint = () => {
    try {
      window.print();
    } catch {
      toast.error('Printing is not available in this browser.');
    }
  };

  const onCreateSnapshot = async () => {
    setCreatingSnapshot(true);
    try {
      const snapshot = await createSnapshot(username);
      const url = `${window.location.origin}/snapshots/${snapshot.snapshotId}`;
      try {
        await navigator.clipboard.writeText(url);
        toast.success('Immutable snapshot created and link copied to clipboard.');
      } catch {
        toast.success(`Immutable snapshot created: ${url}`);
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setCreatingSnapshot(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyButton
        text={`${window.location.origin}/u/${username}`}
        label="Share"
        successMessage="Analysis link copied to clipboard."
        title="Copy a shareable analysis link"
      />
      <Button
        variant="outline"
        size="sm"
        onClick={() => void onCreateSnapshot()}
        disabled={creatingSnapshot}
        title="Create a shareable, immutable snapshot of this analysis"
      >
        {creatingSnapshot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
        Snapshot
      </Button>
      <Button variant="outline" size="sm" onClick={onPrint} title="Print this report">
        <Printer className="h-4 w-4" />
        Print
      </Button>
      <a
        href={reportDownloadUrl(username, 'pdf')}
        className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-3 text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-primary/5"
        title="Download a generated PDF report"
      >
        <FileText className="h-4 w-4" />
        PDF
      </a>
      <a
        href={reportDownloadUrl(username, 'csv')}
        className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-3 text-xs font-semibold transition-colors hover:border-primary/40 hover:bg-primary/5"
        title="Download repository data as CSV"
      >
        <Download className="h-4 w-4" />
        CSV
      </a>
    </div>
  );
}
