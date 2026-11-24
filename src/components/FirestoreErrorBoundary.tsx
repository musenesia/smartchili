import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class FirestoreErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected application error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("SmartChilli ErrorBoundary caught error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedSummary = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          parsedSummary = `${parsed.operationType || "operation"} on ${
            parsed.path || "resource"
          }: ${parsed.error}`;
        }
      } catch {
        // Use raw message if not JSON
      }

      return (
        <div className="mx-auto my-12 max-w-xl rounded-xl border border-red-200 bg-red-50 p-6 text-red-950 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-100">
          <h2 className="font-display text-lg font-bold">
            Permintaan Ditolak / Terjadi Kesalahan Akses
          </h2>
          <p className="mt-2 text-xs leading-relaxed opacity-90">
            {parsedSummary}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, errorMessage: "" })}
            className="mt-4 inline-flex min-h-[38px] items-center rounded-lg bg-red-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-800 dark:bg-[#A71919] dark:hover:bg-[#8A1818]"
          >
            Muat Ulang Tampilan
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
