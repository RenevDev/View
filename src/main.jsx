import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./App.css";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("WachtWijs runtime error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      const errMsg = this.state.error
        ? `${this.state.error.name || "Error"}: ${this.state.error.message || String(this.state.error)}`
        : "Onbekende fout";
      const errStack =
        this.state.error?.stack ||
        this.state.errorInfo?.componentStack ||
        "";

      return (
        <div
          style={{
            padding: 28,
            color: "#ffffff",
            background: "#000000",
            height: "100vh",
            fontFamily: "system-ui, sans-serif",
            display: "flex",
            flexDirection: "column",
            gap: 14,
            overflow: "auto",
          }}
        >
          <h2 style={{ margin: 0 }}>Er ging iets mis bij het weergeven</h2>
          <div
            style={{
              background: "#181816",
              border: "1px solid rgba(255,255,255,0.2)",
              borderRadius: 12,
              padding: 16,
              fontFamily: "monospace",
              fontSize: 13,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              color: "#fca5a5",
            }}
          >
            <strong>{errMsg}</strong>
            {errStack ? `\n\n${errStack}` : ""}
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, error: null, errorInfo: null });
              }}
              style={{
                padding: "8px 18px",
                borderRadius: 16,
                border: "none",
                background: "#ffffff",
                color: "#000000",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Opnieuw proberen
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const container = document.getElementById("root");
if (window.__WACHTWIJS_ROOT__) {
  try {
    window.__WACHTWIJS_ROOT__.unmount();
  } catch {}
}
window.__WACHTWIJS_ROOT__ = ReactDOM.createRoot(container);
window.__WACHTWIJS_ROOT__.render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
