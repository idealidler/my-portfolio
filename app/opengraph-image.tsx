import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          background:
            "radial-gradient(circle at 50% -10%, rgba(15, 76, 129, 0.08), transparent 65%), linear-gradient(180deg, #FAFCFF 0%, #F4F7FA 100%)",
          color: "#111827",
          display: "flex",
          flexDirection: "column",
          height: "100%",
          justifyContent: "space-between",
          padding: "56px",
          width: "100%",
        }}
      >
        <div
          style={{
            alignItems: "center",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <div style={{ alignItems: "center", display: "flex", gap: "18px" }}>
            <div
              style={{
                alignItems: "center",
                background: "#0F4C81",
                borderRadius: "14px",
                color: "#FFFFFF",
                display: "flex",
                fontSize: 28,
                fontWeight: 700,
                height: "64px",
                justifyContent: "center",
                width: "64px",
              }}
            >
              AJ
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ color: "#111827", fontSize: 26, fontWeight: 700 }}>Akshay Jain</div>
              <div style={{ color: "#4B5563", fontSize: 20 }}>
                Analytics Engineer &amp; Data Product Builder
              </div>
            </div>
          </div>
          <div
            style={{
              background: "#EFF4F9",
              border: "1px solid #DCE3EC",
              borderRadius: "8px",
              color: "#0F4C81",
              display: "flex",
              fontSize: 18,
              fontWeight: 600,
              padding: "10px 16px",
            }}
          >
            akshayjain.vip
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            maxWidth: "920px",
          }}
        >
          <div style={{ fontSize: 60, fontWeight: 700, letterSpacing: "-0.025em", lineHeight: 1.08 }}>
            Data products and BI systems built for clear business decisions.
          </div>
          <div style={{ color: "#374151", fontSize: 26, lineHeight: 1.4 }}>
            Enterprise Power BI platforms, dbt models, AkshayGPT, and recruiter-ready job-fit analysis.
          </div>
        </div>

        <div
          style={{
            borderTop: "1px solid #DCE3EC",
            color: "#4B5563",
            display: "flex",
            fontSize: 20,
            gap: "32px",
            paddingTop: "22px",
          }}
        >
          <span>1,000+ Power BI Users</span>
          <span>200+ Hrs Saved Yearly</span>
          <span>30% Engagement Lift</span>
        </div>
      </div>
    ),
    size,
  );
}
