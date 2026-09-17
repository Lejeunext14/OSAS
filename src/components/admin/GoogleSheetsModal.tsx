import React, { useState, useCallback } from 'react';
import { Button, Spinner } from 'flowbite-react';
import { Table, X, AlertCircle, ExternalLink } from 'lucide-react';
import CustomModal from '../shared/CustomModal';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string;
const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
].join(' ');

// Google API globals loaded via index.html script tags
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: { access_token?: string; error?: string }) => void;
            error_callback?: (error: { message?: string; type?: string }) => void;
          }) => { requestAccessToken: (overrideConfig?: { prompt?: string }) => void };
        };
      };
      picker?: unknown;
    };
    gapi?: {
      load: (lib: string, cb: () => void) => void;
      client?: unknown;
    };
  }
}

interface Props {
  open: boolean;
  onClose: () => void;
  /** Called with rawRows once the user picks a sheet — hand off to existing validate pipeline */
  onRowsFetched: (rows: Record<string, string>[], fileName: string) => void;
}

type Step = 'idle' | 'auth' | 'picking' | 'fetching' | 'error';

const GoogleSheetsModal: React.FC<Props> = ({ open, onClose, onRowsFetched }) => {
  const [step, setStep] = useState<Step>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const reset = () => {
    setStep('idle');
    setErrorMsg('');
  };

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [onClose]);

  const processValues = useCallback((values: string[][], fileName: string) => {
    if (values.length < 2) {
      setErrorMsg('The selected sheet appears to be empty or has only a header row.');
      setStep('error');
      return;
    }

    const [headerRow, ...dataRows] = values;
    const headers = headerRow.map((h) => String(h).trim());

    const rows: Record<string, string>[] = dataRows.map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = String(row[i] ?? '').trim();
      });
      return obj;
    });

    onRowsFetched(rows, `${fileName}.gsheet`);
    handleClose();
  }, [onRowsFetched, handleClose]);

  const openPicker = useCallback((token: string) => {
    if (!window.gapi) {
      setErrorMsg('Google Picker API not loaded. Check your internet connection and refresh.');
      setStep('error');
      return;
    }

    setStep('picking');

    window.gapi.load('picker', () => {
      // @ts-expect-error google picker api is injected dynamically via script
      const picker = new window.google.picker.PickerBuilder()
        // @ts-expect-error google picker docs view typings not loaded
        .addView(new window.google.picker.DocsView(window.google.picker.ViewId.SPREADSHEETS))
        .setOAuthToken(token)
        .setCallback(async (data: { action: string; docs?: Array<{ id: string; name: string }> }) => {
          // @ts-expect-error google picker Action enum not in global scope
          if (data.action === window.google.picker.Action.CANCEL) {
            setStep('idle');
            return;
          }
          // @ts-expect-error google picker Action enum not in global scope
          if (data.action !== window.google.picker.Action.PICKED) return;

          const doc = data.docs?.[0];
          if (!doc) return;

          const { id: spreadsheetId, name } = doc;
          setStep('fetching');

          try {
            // Fetch first sheet via Sheets API v4
            const res = await fetch(
              `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1`,
              { headers: { Authorization: `Bearer ${token}` } }
            );

            if (!res.ok) {
              // Try fetching the first sheet by reading the metadata first
              const metaRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              if (!metaRes.ok) throw new Error('Could not read spreadsheet. Make sure you have view access.');
              const meta = await metaRes.json() as { sheets?: Array<{ properties: { title: string } }> };
              const firstSheet = meta.sheets?.[0]?.properties?.title;
              if (!firstSheet) throw new Error('Spreadsheet has no sheets.');

              const retryRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(firstSheet)}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              if (!retryRes.ok) throw new Error('Could not read sheet data.');
              const retryData = await retryRes.json() as { values?: string[][] };
              processValues(retryData.values ?? [], name);
            } else {
              const data2 = await res.json() as { values?: string[][] };
              processValues(data2.values ?? [], name);
            }
          } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch sheet data.');
            setStep('error');
          }
        })
        .build();

      picker.setVisible(true);
    });
  }, [processValues]);

  const handleConnect = () => {
    console.log('[GoogleSheets] Connect clicked. CLIENT_ID:', CLIENT_ID ? 'configured' : 'MISSING');
    if (!CLIENT_ID) {
      setErrorMsg('VITE_GOOGLE_CLIENT_ID is not configured. Add it to your .env and restart the dev server.');
      setStep('error');
      return;
    }

    console.log('[GoogleSheets] Checking window.google:', !!window.google, 'oauth2:', !!window.google?.accounts?.oauth2);
    if (!window.google?.accounts?.oauth2) {
      setErrorMsg('Google Identity Services not loaded. Check your internet connection and refresh.');
      setStep('error');
      return;
    }

    setStep('auth');

    try {
      const client = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: (response) => {
          console.log('[GoogleSheets] Token callback received:', response);
          if (response.error || !response.access_token) {
            console.error('[GoogleSheets] OAuth error:', response.error);
            setErrorMsg(response.error ?? 'Google sign-in was cancelled or failed.');
            setStep('error');
            return;
          }
          console.log('[GoogleSheets] Access token obtained, opening picker...');
          openPicker(response.access_token);
        },
        error_callback: (nonOAuthErr) => {
          console.error('[GoogleSheets] nonOAuthErr:', nonOAuthErr);
          const isPopupBlocked = nonOAuthErr?.type === 'popup_failed_to_open' || nonOAuthErr?.message?.toLowerCase().includes('popup');
          setErrorMsg(
            isPopupBlocked
              ? 'Your browser blocked the Google sign-in popup. Please allow popups for this site (click the popup blocker icon in your browser address bar) and try again.'
              : (nonOAuthErr?.message || 'Google Auth popup failed to open.')
          );
          setStep('error');
        },
      });

      console.log('[GoogleSheets] Requesting access token popup...');
      client.requestAccessToken({ prompt: '' });
    } catch (err) {
      console.error('[GoogleSheets] Exception calling initTokenClient / requestAccessToken:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to launch Google auth.');
      setStep('error');
    }
  };

  const stepLabel: Record<Step, string> = {
    idle: 'Connect your Google account to pick a spreadsheet.',
    auth: 'Waiting for Google sign-in...',
    picking: 'Select a Google Sheet from your Drive.',
    fetching: 'Fetching sheet data...',
    error: '',
  };

  return (
    <CustomModal
      show={open}
      onClose={handleClose}
      title="Import from Google Sheets"
      subtitle="Select a Google Sheet from your Drive"
      icon={Table}
      maxWidth="max-w-xl"
    >
      <div className="space-y-6">

        {/* Status / error */}
        {step === 'error' ? (
          <div className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p className="text-sm font-bold">{errorMsg}</p>
          </div>
        ) : (
          <p className="text-sm font-bold text-gray-500 dark:text-gray-400 text-left">
            {stepLabel[step]}
          </p>
        )}

        {/* Expected format hint */}
        <div className="rounded-2xl bg-gray-50 dark:bg-gray-800 p-4 text-left space-y-2">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
            Expected Sheet Columns
          </p>
          <p className="text-xs font-mono text-gray-600 dark:text-gray-300">
            School ID, Last Name, First Name, Middle Name, Course, Year Level, Email, Contact Number
          </p>
          <a
            href="https://docs.google.com/spreadsheets/d/1example"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            View template <ExternalLink size={12} />
          </a>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
          <Button
            color="light"
            onClick={handleClose}
            className="rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 border-none shadow-sm"
          >
            <X size={16} className="mr-2" />
            Cancel
          </Button>

          {step === 'error' ? (
            <button
              type="button"
              onClick={() => { reset(); }}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl font-black uppercase tracking-widest text-xs bg-primary-900 text-white hover:bg-black transition-all shadow-md active:scale-95"
            >
              Try Again
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={step !== 'idle'}
              className="inline-flex items-center justify-center px-6 py-2.5 rounded-xl font-black uppercase tracking-widest text-xs bg-primary-900 text-white hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md active:scale-95"
            >
              {(step === 'auth' || step === 'fetching') && (
                <Spinner size="sm" className="mr-2" />
              )}
              {step === 'idle' && 'Connect Google Account'}
              {step === 'auth' && 'Signing in...'}
              {step === 'picking' && 'Select a Sheet'}
              {step === 'fetching' && 'Fetching Data...'}
            </button>
          )}
        </div>
      </div>
    </CustomModal>
  );
};

export default GoogleSheetsModal;
