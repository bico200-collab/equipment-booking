import './globals.css';
import { SITE_TITLE } from '@/lib/config';

export const metadata = { title: SITE_TITLE, description: 'SEM, XRD 사용 신청', robots: { index: false, follow: false } };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function Layout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
