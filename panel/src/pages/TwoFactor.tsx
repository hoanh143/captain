import { useState, type FormEvent } from 'react';
import { Button, Input, LayerCard, Text } from '@cloudflare/kumo';
import { encode } from 'uqr';
import { api, useAction, type Account } from '../api';
import { CodeInput } from '../CodeInput';

/** Dark modules on white in both themes, as some apps cannot read an inverted code. */
function QrCode({ text }: { text: string }) {
  const { data, size } = encode(text, { border: 2 });
  const path = data.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="size-48 rounded-md bg-white" shapeRendering="crispEdges" role="img" aria-label="QR code for your authenticator app">
      <path d={path} fill="#000" />
    </svg>
  );
}

export function TwoFactor({ account, onAccount }: { account: Account; onAccount: (account: Account) => void }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [code, setCode] = useState('');
  const { run, busy } = useAction();
  const on = account.twoFactor;

  const clear = () => { setSetup(null); setCurrentPassword(''); setCode(''); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!on && !setup) {
      void run(async () => {
        setSetup(await api('/two-factor', 'POST', { currentPassword }));
        setCurrentPassword('');
      });
      return;
    }
    void run(async () => {
      onAccount(await api<Account>('/two-factor', on ? 'DELETE' : 'PUT', on ? { currentPassword, code } : { code }));
      clear();
    }, on ? 'Two-factor sign-in is off' : 'Two-factor sign-in is on');
  };

  return (
    <form onSubmit={submit} className="grid gap-6">
      <div className="grid gap-1.5">
        <h2 className="text-xl font-semibold">Two-factor sign-in</h2>
        <p className="max-w-[65ch] text-kumo-subtle">
          {on
            ? 'On. Signing in needs a code from your authenticator app. Turn it off here before you change phones.'
            : 'Off. Turn it on to ask for a code from an authenticator app after the password. This signs out every other browser.'}
        </p>
      </div>
      <LayerCard className="grid gap-6 bg-kumo-base px-5 py-5">
        {setup && (
          <div className="flex flex-wrap items-center gap-6">
            <QrCode text={setup.uri} />
            <div className="grid min-w-0 flex-1 basis-56 gap-2">
              <Text>Scan this with your authenticator app, or enter the key by hand:</Text>
              <code className="font-mono text-sm break-all select-all">{setup.secret.replace(/.{4}(?=.)/g, '$& ')}</code>
            </div>
          </div>
        )}
        {!setup && <Input type="password" label="Current password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />}
        {(on || setup) && <CodeInput value={code} onChange={setCode} />}
      </LayerCard>
      <div className="flex gap-3">
        <Button type="submit" variant={on ? 'secondary' : 'primary'} className="w-fit" loading={busy}>{on ? 'Turn off' : setup ? 'Turn on' : 'Set up'}</Button>
        {setup && <Button type="button" variant="ghost" onClick={clear}>Cancel</Button>}
      </div>
    </form>
  );
}
