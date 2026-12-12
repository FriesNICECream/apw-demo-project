import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "敬请期待",
  robots: { index: false, follow: false },
};

function Contours() {
  return (
    <svg aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 size-full"
      viewBox="0 0 1440 900" preserveAspectRatio="none" fill="none">
      <defs>
        <linearGradient id="fade">
          <stop stopColor="#8590a4" stopOpacity=".26" />
          <stop offset=".43" stopColor="#8590a4" stopOpacity="0" />
          <stop offset=".57" stopColor="#8590a4" stopOpacity="0" />
          <stop offset="1" stopColor="#8590a4" stopOpacity=".26" />
        </linearGradient>
      </defs>
      {Array.from({ length: 32 }, (_, i) => (
        <path key={i} stroke="url(#fade)" vectorEffect="non-scaling-stroke" strokeWidth=".8"
          d={`M-50 ${340+i*14} C270 ${160+i*10} 280 ${710+i*6} 720 540 S1190 ${100+i*15} 1490 ${300+i*6}`} />
      ))}
    </svg>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="grid min-h-dvh place-items-center px-5 py-10 antialiased">
        <Contours />
        {children}
      </body>
    </html>
  );
}
