import { Component, type ReactNode } from 'react';
import { Button } from './ui';

/** An installed app has no reload button, so a crash needs its own way out. A running brew survives the reload. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto grid min-h-dvh max-w-[520px] content-center gap-3 px-4">
        <h1 className="display text-[35px]">Something broke</h1>
        <p className="mb-3 text-muted">Your log is saved, and a running timer keeps counting while you reload.</p>
        <Button onClick={() => location.reload()}>Reload PourLog</Button>
      </main>
    );
  }
}
