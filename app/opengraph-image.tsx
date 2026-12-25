import { ImageResponse } from "next/og";

export const alt = "Templateer — resume, invoice & project document templates";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 90px",
          background: "#f5f7fb",
          color: "#0e1630",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <svg width="120" height="120" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="15" fill="#3d4fd6" />
            <path d="M19 12h19l9 9v29a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="#fff" />
            <path d="M38 12l9 9h-6a3 3 0 0 1-3-3z" fill="#cfd5fb" />
            <rect x="22" y="28" width="20" height="4" rx="2" fill="#c02a83" />
            <rect x="22" y="36" width="20" height="4" rx="2" fill="#1f63e5" />
            <rect x="22" y="44" width="12" height="4" rx="2" fill="#0f9f78" />
          </svg>
          <div style={{ fontSize: 96, fontWeight: 700, marginLeft: 32 }}>Templateer</div>
        </div>
        <div style={{ fontSize: 44, marginTop: 40, color: "#586079", lineHeight: 1.3 }}>
          Resumes, invoices and project documents — filled in or drafted by Sophie, your AI assistant, then downloaded as Word and Excel files.
        </div>
      </div>
    ),
    size,
  );
}
