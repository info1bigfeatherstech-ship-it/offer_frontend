import { Component } from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { Button } from "../ui/button";
class ErrorBoundary extends Component {
  state = {
    hasError: false,
    error: null,
    errorInfo: null
  };
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error caught by ErrorBoundary:", error, errorInfo);
    this.setState({ errorInfo });
  }
  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };
  handleReload = () => {
    window.location.reload();
  };
  handleGoHome = () => {
    window.location.href = "/dropshipper/products";
  };
  render() {
    if (this.state.hasError) {
      return <div className="min-h-screen w-full flex items-center justify-center bg-slate-50#0B0F19] p-4 font-sans">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xl text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-600 shadow-sm">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {this.props.fallbackTitle || "Something went wrong"}
            </h2>

            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              An unexpected error occurred while loading this view. You can reload the page or return to the product catalog.
            </p>

            {this.state.error && <div className="mb-6 text-left bg-slate-50 p-3.5 rounded-xl border border-slate-200 overflow-hidden">
                <p className="text-xs font-mono font-medium text-rose-600 break-words">
                  {this.state.error.message || "Unknown runtime error"}
                </p>
              </div>}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
        variant="outline"
        onClick={this.handleReload}
        className="w-full sm:w-auto rounded-xl flex items-center justify-center gap-2"
      >
                <RotateCcw className="w-4 h-4" />
                <span>Reload Page</span>
              </Button>

              <Button
        onClick={this.handleGoHome}
        className="w-full sm:w-auto rounded-xl flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white shadow-soft"
      >
                <Home className="w-4 h-4" />
                <span>Product Catalog</span>
              </Button>
            </div>
          </div>
        </div>;
    }
    return this.props.children;
  }
}
export {
  ErrorBoundary
};
