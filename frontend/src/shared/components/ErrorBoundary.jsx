import { Component } from 'react';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';

/** Catches a crash while drawing a screen and shows a calm message with
 * Reload / Home, instead of a blank white app. Give it a `resetKey` (the
 * page address) so moving to another page clears the error. */
export class ErrorBoundary extends Component {
    state = { error: null };

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, info) {
        // eslint-disable-next-line no-console
        console.error('Screen crashed:', error, info?.componentStack);
    }

    componentDidUpdate(prev) {
        if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
    }

    render() {
        if (!this.state.error) return this.props.children;
        return (
            <div role="alert" className="min-h-[60dvh] flex items-center justify-center px-6 py-10">
                <div className="text-center max-w-sm">
                    <span className="w-14 h-14 rounded-full bg-warning-soft text-warning flex items-center justify-center mx-auto mb-4"><AlertTriangle size={26} /></span>
                    <p className="text-lg font-semibold">Something went wrong on this screen</p>
                    <p className="text-sm text-muted-foreground mt-1">Your saved data is safe. Reload the app, or go back to Home.</p>
                    <div className="flex gap-2 justify-center mt-5">
                        <Button onClick={() => window.location.reload()}><RotateCw aria-hidden="true" /> Reload</Button>
                        <Button variant="outline" onClick={() => { window.location.href = '/'; }}><Home aria-hidden="true" /> Home</Button>
                    </div>
                </div>
            </div>
        );
    }
}
