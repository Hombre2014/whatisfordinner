'use client';

import { useLocale, useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { normalizeBarcode } from '@/lib/barcode/barcode';
import { loadBarcodeReader } from '@/lib/barcode/detector';
import type {
  BarcodeLookupAction,
  BarcodeLookupResult,
} from '@/lib/barcode/lookup-result';

/** How long to wait between two looks at the camera picture. */
const SCAN_INTERVAL_MS = 250;

export type FoundBarcode = Exclude<BarcodeLookupResult, { status: 'invalid' }>;

/**
 * Takes a barcode from the camera or from the keyboard, looks it up and hands
 * the answer to `onResult`. The camera picture never leaves the device.
 */
export const BarcodeScanner = ({
  lookup,
  onResult,
  onCancel,
}: {
  lookup: BarcodeLookupAction;
  onResult: (result: FoundBarcode) => void;
  onCancel: () => void;
}) => {
  const t = useTranslations('Kitchen.barcode');
  const locale = useLocale();
  const ids = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  // A ref, not `busy`: the camera and the form must see it at once, or two
  // lookups could run and mix one product's fields with another's barcode.
  const inFlight = useRef(false);
  // False once the scanner is closed: a late answer must not reopen the form.
  const open = useRef(true);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<
    'invalid' | 'camera' | 'reader' | 'failed' | null
  >(null);

  const submit = useCallback(
    async (code: string) => {
      if (inFlight.current) return;
      setError(null);
      if (normalizeBarcode(code) === null) {
        setError('invalid');
        return;
      }
      inFlight.current = true;
      setCamera(false);
      setBusy(true);
      try {
        const result = await lookup(code, locale);
        if (!open.current) return;
        if (result.status === 'invalid') setError('invalid');
        else onResult(result);
      } catch {
        setError('failed');
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [lookup, locale, onResult]
  );

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  useEffect(() => {
    if (!camera) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const release = () => stream?.getTracks().forEach(track => track.stop());

    const start = async () => {
      let failure: 'camera' | 'reader' = 'camera';
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        const video = videoRef.current;
        // The scanner may have been closed while the user was being asked.
        if (stopped || !video) return release();
        video.srcObject = stream;
        await video.play();
        failure = 'reader';
        const read = await loadBarcodeReader();

        const look = async () => {
          // A frame that cannot be read is normal: try the next one.
          const code = await read(video).catch(() => null);
          if (stopped) return;
          if (code !== null && normalizeBarcode(code) !== null) {
            await submit(code);
            return;
          }
          timer = setTimeout(look, SCAN_INTERVAL_MS);
        };
        await look();
      } catch {
        release();
        if (stopped) return;
        setCamera(false);
        setError(failure);
      }
    };
    void start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      release();
    };
  }, [camera, submit]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = new FormData(event.currentTarget).get('code');
    void submit(typeof code === 'string' ? code : '');
  };

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="text-lg font-semibold">{t('heading')}</h2>

      {camera ? (
        <div className="space-y-2">
          <video
            ref={videoRef}
            muted
            playsInline
            aria-label={t('video')}
            className="w-full max-w-sm rounded-lg bg-muted"
          />
          <p className="text-sm text-muted-foreground">{t('aim')}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setCamera(false)}
          >
            {t('stopCamera')}
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          disabled={busy}
          onClick={() => {
            setError(null);
            setCamera(true);
          }}
        >
          {t('startCamera')}
        </Button>
      )}

      <form
        noValidate
        onSubmit={onSubmit}
        className="flex flex-wrap items-end gap-3"
      >
        <div className="grid min-w-56 flex-1 gap-1.5">
          <Label htmlFor={`${ids}-code`}>{t('code')}</Label>
          <Input
            id={`${ids}-code`}
            name="code"
            inputMode="numeric"
            autoComplete="off"
            maxLength={20}
            aria-invalid={error === 'invalid' ? true : undefined}
            aria-describedby={error ? `${ids}-error` : undefined}
          />
        </div>
        <Button type="submit" variant="outline" disabled={busy}>
          {t('lookUp')}
        </Button>
      </form>

      {busy && (
        <p role="status" className="text-sm">
          {t('looking')}
        </p>
      )}
      {error && (
        <p
          id={`${ids}-error`}
          role="alert"
          className="text-sm text-destructive"
        >
          {t(`errors.${error}`)}
        </p>
      )}
      <Button type="button" variant="ghost" onClick={onCancel}>
        {t('cancel')}
      </Button>
    </div>
  );
};
