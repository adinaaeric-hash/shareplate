import './globals.css';
import AuthProvider from '@/components/AuthProvider';

export const metadata = {
  title: 'SharePlate - Smart Food Allocation',
  description: 'Connecting surplus food with the NGOs that need it.',
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }], apple: '/favicon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
