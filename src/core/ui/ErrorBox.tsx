import { CircleAlert } from 'lucide-react';
import { toErrorText } from '../utils/error';
import { Alert, AlertDescription } from './alert';

export function ErrorBox({ error, className }: { error: unknown; className?: string }) {
  if (!error) return null;
  return (
    <Alert variant="destructive" className={className}>
      <CircleAlert aria-hidden />
      <AlertDescription className="w-full">
        <pre className="min-w-0 w-full font-mono text-xs leading-relaxed break-all whitespace-pre-wrap">
          {toErrorText(error)}
        </pre>
      </AlertDescription>
    </Alert>
  );
}
